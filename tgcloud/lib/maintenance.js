import { getSetting } from './store/settings.js';

/**
 * Cutover switch: `npx tgcloud run lib/setup_server '{ maintenance: true }'`. While on, every
 * update gets a short "updating" reply and nothing else runs. Cached per isolate for 20 s.
 */
let cache = { on: false, at: 0 };

export async function isMaintenance() {
  if (Date.now() - cache.at < 20 * 1000) return cache.on;
  let on = false;
  try {
    on = (await getSetting('maintenance')) === '1';
  } catch {
    on = false;
  }
  cache = { on, at: Date.now() };
  return on;
}
