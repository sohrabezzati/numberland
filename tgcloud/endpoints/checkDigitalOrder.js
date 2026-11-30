import { EndpointError } from 'sdk';
import {
  checkAccess,
  getProdSellerApiKey,
  getDigitalOrderByProviderId,
  updateDigitalOrder,
  getWallet,
} from '../lib/store.js';
import { createProdSellerClient } from '../lib/prodseller.js';
import { refundDigitalIfEligible } from '../lib/order_refunds.js';

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });

  const access = await checkAccess(user.id);
  if (!access.authorized) throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });

  const providerOrderId = String(input?.providerOrderId || '').trim();
  if (!providerOrderId || providerOrderId.length > 128) {
    throw new EndpointError('providerOrderId is required.', { code: 'BAD_INPUT' });
  }
  const order = await getDigitalOrderByProviderId(providerOrderId);
  if (!order || (Number(order.userId) !== Number(user.id) && !access.isOwner)) {
    throw new EndpointError('Order not found.', { code: 'NOT_FOUND' });
  }

  const apiKey = await getProdSellerApiKey();
  if (!apiKey) throw new EndpointError('Digital Accounts gateway not configured.', { code: 'NOT_CONFIGURED' });

  let res;
  try {
    res = await createProdSellerClient(apiKey).getOrder(providerOrderId);
  } catch (err) {
    console.warn('Digital order status network error', { providerOrderId, error: err && err.message });
    throw new EndpointError('Could not reach the provider. Please try again.', { code: 'NETWORK_ERROR' });
  }
  if (!res.ok) throw new EndpointError(res.error || 'Could not check order.', { code: 'PROVIDER_ERROR' });

  const keys = res.deliveredKeys.length ? res.deliveredKeys : order.deliveredKeys;
  const instructions = res.activationInstructions.length ? res.activationInstructions : order.activationInstructions;

  await updateDigitalOrder(providerOrderId, {
    status: res.status,
    deliveredKeys: keys,
    activationInstructions: instructions,
  });

  // Provider failed/cancelled the order without delivering anything -> refund (idempotent).
  const { refundedCents, refundedPoints } = await refundDigitalIfEligible(order, res.status, keys);
  const wallet = refundedCents || refundedPoints ? await getWallet(user.id) : null;

  return {
    providerOrderId,
    status: res.status,
    deliveredKeys: keys,
    activationInstructions: instructions,
    refundedCents,
    refundedPoints,
    ...(wallet
      ? { balanceCents: Number(wallet.balanceCents || 0), pointsBalance: Number(wallet.pointsBalance || 0) }
      : {}),
  };
}
