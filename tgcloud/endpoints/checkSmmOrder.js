import { EndpointError } from 'sdk';
import {
  checkAccess,
  getProSmmApiKey,
  getSmmOrderByProviderId,
  updateSmmOrderStatus,
  markSmmOrderRefunded,
  creditWallet,
  creditPoints,
  getWallet,
} from '../lib/store.js';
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
  if (!providerOrderId) {
    throw new EndpointError('providerOrderId is required.', { code: 'BAD_INPUT' });
  }

  const orderRow = await getSmmOrderByProviderId(providerOrderId);
  if (!orderRow || (Number(orderRow.userId) !== Number(user.id) && !access.isOwner)) {
    throw new EndpointError('Order not found.', { code: 'NOT_FOUND' });
  }

  const apiKey = await getProSmmApiKey();
  if (!apiKey) {
    throw new EndpointError('ProSMM gateway is not configured yet.', { code: 'NO_GATEWAY' });
  }

  const res = await createProSmmClient(apiKey).getOrderStatus(providerOrderId);
  if (!res.ok) {
    throw new EndpointError(res.error || 'Could not check order status.', { code: 'GATEWAY_ERROR' });
  }

  await updateSmmOrderStatus(providerOrderId, {
    status: res.status,
    startCount: res.startCount,
    remains: res.remains,
  });

  let refundedCents = 0;
  let refundedPoints = 0;
  if (/^cancel/i.test(res.status)) {
    const didMark = await markSmmOrderRefunded(providerOrderId);
    if (didMark) {
      if (orderRow.paymentMethod === 'points' && orderRow.pointsSpent > 0) {
        await creditPoints({
          userId: orderRow.userId,
          amountPoints: orderRow.pointsSpent,
          type: 'refund',
          referenceId: `smm:${providerOrderId}`,
          note: `Cancelled SMM #${providerOrderId}`,
        });
        refundedPoints = orderRow.pointsSpent;
      } else if (orderRow.retailCents > 0) {
        await creditWallet({
          userId: orderRow.userId,
          amountCents: orderRow.retailCents,
          type: 'refund',
          referenceId: `smm:${providerOrderId}`,
          note: `Cancelled SMM #${providerOrderId}`,
        });
        refundedCents = orderRow.retailCents;
      }
    }
  }

  const wallet = await getWallet(user.id);
  return {
    providerOrderId,
    status: res.status,
    startCount: res.startCount,
    remains: res.remains,
    refundedCents,
    refundedPoints,
    balanceCents: Number(wallet?.balanceCents || 0),
    pointsBalance: Number(wallet?.pointsBalance || 0),
  };
}

