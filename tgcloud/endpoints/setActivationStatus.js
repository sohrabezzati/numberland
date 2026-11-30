import { EndpointError } from 'sdk';
import {
  checkAccess,
  getApiConfig,
  getOrderByActivationId,
  updateOrderStatus,
  getWallet,
} from '../lib/store.js';
import { createProviderClient, ActivationSetStatus } from '../lib/provider.js';
import { refundActivationIfEligible } from '../lib/order_refunds.js';

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) {
    throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  }

  const access = await checkAccess(user.id);
  if (!access.authorized) {
    throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });
  }

  const activationId = String(input?.activationId || '').trim();
  const status = Number(input?.status);
  if (!activationId || ![3, 6, 8].includes(status)) {
    throw new EndpointError('Invalid activationId or status.', { code: 'BAD_INPUT' });
  }

  const order = await getOrderByActivationId(activationId);
  if (!order || (Number(order.userId) !== Number(user.id) && !access.isOwner)) {
    throw new EndpointError('Order not found.', { code: 'NOT_FOUND' });
  }

  // An activation that already delivered an SMS code is consumed: it cannot be cancelled for a refund.
  const codeReceived = Boolean(order.smsCode) || order.status === 'OK' || order.status === 'COMPLETE';
  if (status === ActivationSetStatus.CANCEL && codeReceived) {
    throw new EndpointError('SMS code already received — this activation can no longer be cancelled.', {
      code: 'CODE_RECEIVED',
    });
  }

  const { apiKey, baseUrl } = await getApiConfig();
  if (!apiKey) {
    throw new EndpointError('Platform gateway is not configured yet.', { code: 'NO_GATEWAY' });
  }

  let res;
  try {
    res = await createProviderClient(apiKey, baseUrl).setStatus(activationId, status);
  } catch (err) {
    console.warn('setStatus network error', { activationId, error: err && err.message });
    throw new EndpointError('Could not reach the number provider. Please try again.', { code: 'NETWORK_ERROR' });
  }

  if (!res.ok) {
    throw new EndpointError(res.error || 'Could not update activation status.', {
      code: 'GATEWAY_ERROR',
    });
  }

  const dbStatus =
    status === ActivationSetStatus.CANCEL
      ? 'CANCEL'
      : status === ActivationSetStatus.COMPLETE
        ? 'COMPLETE'
        : 'WAIT_RESEND';

  if (order) {
    await updateOrderStatus(activationId, dbStatus);
  }

  const { refundedCents, refundedPoints } =
    status === ActivationSetStatus.CANCEL
      ? await refundActivationIfEligible(order, 'CANCEL')
      : { refundedCents: 0, refundedPoints: 0 };

  const wallet = await getWallet(user.id);
  return {
    ok: true,
    status: dbStatus,
    refundedCents,
    refundedPoints,
    balanceCents: Number(wallet.balanceCents || 0),
    pointsBalance: Number(wallet.pointsBalance || 0),
  };
}
