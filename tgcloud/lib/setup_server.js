import { setSetting, getSetting } from './store/settings.js';

/**
 * One-time configuration of the main-server connection. Run from a terminal (never from chat):
 *   npx tgcloud run lib/setup_server '{ url: "https://gelim.example", token: "<BOT_API_TOKEN>" }'
 * Optional: maintenance: true|false  — every chat update gets an "updating" reply while true.
 * With no arguments it prints the current (masked) configuration.
 */
export default async function (input = {}) {
  if (input && typeof input === 'object') {
    if (input.url !== undefined) {
      const url = String(input.url).trim().replace(/\/+$/, '');
      if (!/^https:\/\//.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(url)) throw new Error('url must be https://');
      await setSetting('server_api_url', url);
    }
    if (input.token !== undefined) {
      const token = String(input.token).trim();
      if (token.length < 24) throw new Error('token looks too short');
      await setSetting('server_api_token', token);
    }
    if (input.maintenance !== undefined) await setSetting('maintenance', input.maintenance ? '1' : '0');
  }
  const token = String((await getSetting('server_api_token')) || '');
  return {
    url: (await getSetting('server_api_url')) || null,
    token: token ? `${token.slice(0, 4)}…${token.slice(-4)}` : null,
    maintenance: (await getSetting('maintenance')) === '1',
  };
}
