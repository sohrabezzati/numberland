import { EndpointError } from 'sdk';
import { setSetting } from '../lib/store.js';

export default async function (_input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  await setSetting(`tg_notif_read_${user.id}`, String(Math.floor(Date.now() / 1000)));
  return { ok: true };
}

