import fs from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { db } from './db/index.js';
import { stopBackgroundWork } from './lib/lifecycle.js';
import { releaseAllLocks } from './lib/jobLock.js';
import { authRoutes } from './routes/auth.js';
import { customerRoutes } from './routes/customer.js';
import { numbersRoutes } from './routes/numbers.js';
import { smmRoutes } from './routes/smm.js';
import { digitalRoutes } from './routes/digital.js';
import { walletRoutes } from './routes/wallet.js';
import { createAdminApp } from './admin/app.js';
import { getAllConfig } from './lib/store.js';
import { catalogRoutes } from './routes/catalog.js';
import { botRoutes } from './routes/bot.js';
import { startScheduler } from './catalog/scheduler.js';
import { backfillLegacySmm } from './catalog/backfill.js';
import { startTranslationWorker } from './catalog/translationWorker.js';
import { startOutboxWorker } from './notify/outbox.js';
import { startSmsPoller } from './notify/poller.js';

const app = new Hono();

app.get('/api/health', (c) => {
  const cfg = getAllConfig();
  return c.json({ ok: true, afnPerUsd: cfg.afnPerUsd, smmMarkupPercent: cfg.smmMarkupPercent });
});

app.route('/api/auth', authRoutes);
app.route('/api', customerRoutes);
app.route('/api/catalog', catalogRoutes);
app.route('/api/bot', botRoutes);
app.route('/api/numbers', numbersRoutes);
app.route('/api/smm', smmRoutes);
app.route('/api/digital', digitalRoutes);
app.route('/api/wallet', walletRoutes);

app.onError((err, c) => {
  console.error('[server error]', err);
  return c.json({ error: 'Internal server error' }, 500);
});

// The storefront doubles as the Telegram Mini App: only Telegram Web may frame it (no X-Frame-Options).
app.use('*', async (c, next) => {
  await next();
  if (!c.req.path.startsWith('/api/')) {
    c.header('Content-Security-Policy', "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org");
  }
});

/**
 * Payment return page for Telegram users: HesabPay opens in the phone's browser (no session
 * there), so it returns here and we hand the transaction back to the Mini App via startapp.
 */
app.get('/tg-return', (c) => {
  const bot = (process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, '').replace(/[^A-Za-z0-9_]/g, '');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Gelim</title>
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f6f7fb;color:#13203a}
main{max-width:360px;padding:28px;text-align:center}a{display:inline-block;margin-top:18px;padding:12px 22px;border-radius:12px;background:#2aabee;color:#fff;text-decoration:none;font-weight:600}</style></head>
<body><main><h1 id="t">Payment received</h1><p id="p">Return to Telegram to finish. Your wallet updates automatically.</p><a id="go" href="#">Open Gelim in Telegram</a></main>
<script>(function(){var q=new URLSearchParams(location.search),bot=${JSON.stringify(bot)},ok=q.get('hesab')==='success',id=(q.get('orderId')||'').replace(/\D/g,''),tx='';
try{tx=String(JSON.parse(q.get('data')||'{}').transaction_id||'')}catch(e){}tx=tx.replace(/[^A-Za-z0-9_-]/g,'').slice(0,120);
if(!ok){document.getElementById('t').textContent='Payment not completed';document.getElementById('p').textContent='You can try again from your wallet in Telegram.';}
var sp=ok&&id?('hesab_'+id+(tx?'_'+tx:'')):'wallet',url=bot?'https://t.me/'+bot+'?startapp='+sp:'/panel/wallet';
var a=document.getElementById('go');a.href=url;if(bot)setTimeout(function(){location.href=url},600);})();</script></body></html>`;
  return c.html(html);
});

// Serve built Vite static files from dist/ with SPA fallback
const distDir = path.resolve('./dist');
app.use('/*', serveStatic({ root: './dist' }));
app.get('*', (c) => {
  if (c.req.path.startsWith('/api/')) return c.json({ error: 'Not found' }, 404);
  const indexHtml = path.join(distDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    return c.html(fs.readFileSync(indexHtml, 'utf8'));
  }
  return c.text('Frontend not built yet. Run `npm run build`.', 503);
});

const port = Number(process.env.PORT || 3000);
const hostname = process.env.HOST || '0.0.0.0';

// Catalog: move legacy SMM rows into the unified catalog once, then start the 5-minute sync scheduler.
try {
  backfillLegacySmm();
} catch (err) {
  console.error('[catalog] legacy backfill failed', err);
}
if (process.env.CATALOG_SCHEDULER !== '0') {
  startScheduler();
  startTranslationWorker();
}
// Telegram push + SMS-code poller (no-ops until TELEGRAM_BOT_TOKEN / provider key are set).
if (process.env.NOTIFY_WORKERS !== '0') {
  startOutboxWorker();
  startSmsPoller();
}

const servers: Array<{ close: (cb?: (err?: Error) => void) => void }> = [];
servers.push(
  serve({ fetch: app.fetch, port, hostname }, (info) => {
    console.log(`Gelim self-hosted server running at http://${hostname === '0.0.0.0' ? 'localhost' : hostname}:${info.port}`);
  }),
);

// Admin: a separate listener (own port, loopback by default) — the storefront has no admin routes.
if (process.env.ADMIN_PORT !== '0') {
  const adminPort = Number(process.env.ADMIN_PORT || 3001);
  const adminHost = process.env.ADMIN_HOST || '127.0.0.1';
  servers.push(
    serve({ fetch: createAdminApp().fetch, port: adminPort, hostname: adminHost }, (info) => {
      console.log(`Gelim admin running at http://${adminHost}:${info.port}`);
    }),
  );
}

// Graceful shutdown: stop schedulers, drain in-flight jobs (≤ 20 s), release leases, close listeners + DB.
async function shutdown(signal: string) {
  console.log(`[server] ${signal} received, shutting down…`);
  await stopBackgroundWork(20_000);
  releaseAllLocks();
  await Promise.all(servers.map((s) => new Promise<void>((r) => s.close(() => r()))));
  try {
    db.close();
  } catch {}
  process.exit(0);
}
let shuttingDown = false;
for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, () => {
    if (shuttingDown) process.exit(1); // second signal: force
    shuttingDown = true;
    void shutdown(sig);
  });
}

