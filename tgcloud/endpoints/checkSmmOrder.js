import { EndpointError } from 'sdk';
import {
  checkAccess,
  getProSmmApiKey,
  getSmmOrderByProviderId,
  updateSmmOrderStatus,
  getWallet,
} from '../lib/store.js';
import { createProSmmClient } from '../lib/prosmm.js';
import { refundSmmIfEligible } from '../lib/order_refunds.js';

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
  if (!providerOrderId || providerOrderId.length > 64) {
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

  let res;
  try {
    res = await createProSmmClient(apiKey).getOrderStatus(providerOrderId);
  } catch (err) {
    console.warn('SMM status network error', { providerOrderId, error: err && err.message });
    throw new EndpointError('Could not reach the SMM provider. Please try again.', { code: 'NETWORK_ERROR' });
  }
  if (!res.ok) {
    throw new EndpointError(res.error || 'Could not check order status.', { code: 'GATEWAY_ERROR' });
  }

  await updateSmmOrderStatus(providerOrderId, {
    status: res.status,
    startCount: res.startCount,
    remains: res.remains,
  });

  // Cancelled -> full refund; Partial -> refund of the undelivered part (idempotent).
  const { refundedCents, refundedPoints } = await refundSmmIfEligible(orderRow, res.status, res.remains);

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
