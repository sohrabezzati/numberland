import { EndpointError } from 'sdk';
import { checkAccess, withUserLock } from '../lib/store.js';
import { redeemPromo } from '../lib/promos.js';

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });

  const access = await checkAccess(user.id);
  if (!access.authorized) throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });

  const code = String(input?.code || '');
  return await withUserLock(
    user.id,
    'promo',
    async () => {
      const res = await redeemPromo(user.id, code);
      return {
        ok: true,
        code: res.code,
        rewardType: res.rewardType,
        rewardValue: res.rewardValue,
        balanceCents: Number(res.wallet?.balanceCents || 0),
        pointsBalance: Number(res.wallet?.pointsBalance || 0),
      };
    },
    () => {
      throw new EndpointError('Please wait a moment and try again.', { code: 'BUSY' });
    }
  );
}
