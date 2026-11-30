import { EndpointError } from 'sdk';
import { checkAccess } from '../lib/store.js';
import { verifyHesabDeposit } from '../lib/hesabpay_verify.js';

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });

  const access = await checkAccess(user.id);
  if (!access.authorized) throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });

  const username = user.username ? `@${user.username}` : user.first_name || String(user.id);
  return await verifyHesabDeposit({
    userId: user.id,
    orderId: input?.orderId,
    transactionId: input?.transactionId,
    username,
  });
}
