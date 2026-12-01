import fs from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { serveStatic } from '@hono/node-server/serve-static';
import { type AdminEnv, csrfGuard, requireAdmin } from './auth.js';
import { authRoutes } from './routes/auth.js';
import { opsRoutes } from './routes/ops.js';
import { catalogAdminRoutes } from './routes/catalog.js';

/**
 * The admin application. Served by its own listener (ADMIN_PORT, bound to ADMIN_HOST,
 * default 127.0.0.1) behind the admin subdomain — never by the storefront server.
 */
export function createAdminApp() {
  const app = new Hono<AdminEnv>();
  const distDir = path.resolve('./dist-admin');

  app.use('*', async (c, next) => {
    await next();
    c.header('X-Frame-Options', 'DENY');
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'no-referrer');
    c.header('Cross-Origin-Opener-Policy', 'same-origin');
    c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    c.header(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    if (c.req.path.startsWith('/api/')) c.header('Cache-Control', 'no-store');
  });

  app.use('/api/*', csrfGuard);
  app.get('/api/health', (c) => c.json({ ok: true, app: 'admin' }));
  app.route('/api/auth', authRoutes);

  const api = new Hono<AdminEnv>();
  api.use('*', requireAdmin);
  api.route('/', opsRoutes);
  api.route('/', catalogAdminRoutes);
  app.route('/api', api);

  app.onError((err, c) => {
    console.error('[admin error]', err);
    return c.json({ error: 'Internal server error' }, 500);
  });

  app.use('/assets/*', serveStatic({ root: './dist-admin' }));
  app.use('/*', serveStatic({ root: './dist-admin' }));
  app.get('*', (c) => {
    if (c.req.path.startsWith('/api/')) return c.json({ error: 'Not found' }, 404);
    const indexHtml = path.join(distDir, 'index.html');
    c.header('Cache-Control', 'no-store');
    if (fs.existsSync(indexHtml)) return c.html(fs.readFileSync(indexHtml, 'utf8'));
    return c.text('Admin app not built yet. Run `npm run build:admin`.', 503);
  });
  return app;
}
