import { EndpointError } from 'sdk';
import { checkAccess, getProSmmApiKey, getSmmOrderByProviderId } from '../lib/store.js';
import { createProSmmClient } from '../lib/prosmm.js';

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) {
    throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  }

  const access = await checkAccess(user.id);
  if (!access.authorized) {
    throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });
  }

  const providerOrderId = String(input?.providerOrderId || '').trim();
  const action = String(input?.action || '').trim().toLowerCase();
  if (!providerOrderId || (action !== 'refill' && action !== 'cancel')) {
    throw new EndpointError('providerOrderId and action (refill|cancel) are required.', {
      code: 'BAD_INPUT',
    });
  }

  const orderRow = await getSmmOrderByProviderId(providerOrderId);
  if (!orderRow || (Number(orderRow.userId) !== Number(user.id) && !access.isOwner)) {
    throw new EndpointError('Order not found.', { code: 'NOT_FOUND' });
  }

  const apiKey = await getProSmmApiKey();
  if (!apiKey) {
    throw new EndpointError('ProSMM gateway is not configured yet.', { code: 'NO_GATEWAY' });
  }

  const client = createProSmmClient(apiKey);
  if (action === 'refill') {
    const res = await client.createRefill(providerOrderId);
    if (!res.ok) throw new EndpointError(res.error || 'Refill failed.', { code: 'GATEWAY_ERROR' });
    return { ok: true, action: 'refill', refillId: res.refillId };
  }

  const res = await client.cancelOrder(providerOrderId);
  if (!res.ok) throw new EndpointError(res.error || 'Cancel failed.', { code: 'GATEWAY_ERROR' });
  return { ok: true, action: 'cancel' };
}

