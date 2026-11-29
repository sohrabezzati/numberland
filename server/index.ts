import fs from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import './db/index.js';
import { authRoutes } from './routes/auth.js';
import { customerRoutes } from './routes/customer.js';
import { numbersRoutes } from './routes/numbers.js';
import { smmRoutes } from './routes/smm.js';
import { digitalRoutes } from './routes/digital.js';
import { walletRoutes } from './routes/wallet.js';
import { adminRoutes } from './routes/admin.js';
import { getAllConfig } from './lib/store.js';

const app = new Hono();

app.get('/api/health', (c) => {
  const cfg = getAllConfig();
  return c.json({ ok: true, afnPerUsd: cfg.afnPerUsd, smmMarkupPercent: cfg.smmMarkupPercent });
});

app.route('/api/auth', authRoutes);
app.route('/api', customerRoutes);
app.route('/api/numbers', numbersRoutes);
app.route('/api/smm', smmRoutes);
app.route('/api/digital', digitalRoutes);
app.route('/api/wallet', walletRoutes);
app.route('/api/admin', adminRoutes);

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

serve({ fetch: app.fetch, port, hostname }, (info) => {
  console.log(`YekTap self-hosted server running at http://${hostname === '0.0.0.0' ? 'localhost' : hostname}:${info.port}`);
});

