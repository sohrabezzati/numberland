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
import { startScheduler } from './catalog/scheduler.js';
import { backfillLegacySmm } from './catalog/backfill.js';
import { startTranslationWorker } from './catalog/translationWorker.js';

const app = new Hono();

app.get('/api/health', (c) => {
  const cfg = getAllConfig();
  return c.json({ ok: true, afnPerUsd: cfg.afnPerUsd, smmMarkupPercent: cfg.smmMarkupPercent });
});

app.route('/api/auth', authRoutes);
app.route('/api', customerRoutes);
app.route('/api/catalog', catalogRoutes);
app.route('/api/numbers', numbersRoutes);
app.route('/api/smm', smmRoutes);
app.route('/api/digital', digitalRoutes);
app.route('/api/wallet', walletRoutes);

app.onError((err, c) => {
  console.error('[server error]', err);
  return c.json({ error: 'Internal server error' }, 500);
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

