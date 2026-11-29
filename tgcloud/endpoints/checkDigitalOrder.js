import { EndpointError } from 'sdk';
import {
  checkAccess,
  getProdSellerApiKey,
  getDigitalOrderByProviderId,
  updateDigitalOrder,
} from '../lib/store.js';
import { createProdSellerClient } from '../lib/prodseller.js';

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });

  const access = await checkAccess(user.id);
  if (!access.authorized) throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });

  const providerOrderId = String(input?.providerOrderId || '').trim();
  const order = await getDigitalOrderByProviderId(providerOrderId);
  if (!order || (order.userId !== user.id && !access.isOwner)) {
    throw new EndpointError('Order not found.', { code: 'NOT_FOUND' });
  }

  const apiKey = await getProdSellerApiKey();
  if (!apiKey) throw new EndpointError('Digital Accounts gateway not configured.', { code: 'NOT_CONFIGURED' });

  const res = await createProdSellerClient(apiKey).getOrder(providerOrderId);
  if (!res.ok) throw new EndpointError(res.error || 'Could not check order.', { code: 'PROVIDER_ERROR' });

  const keys = res.deliveredKeys.length ? res.deliveredKeys : order.deliveredKeys;
  const instructions = res.activationInstructions.length ? res.activationInstructions : order.activationInstructions;

  await updateDigitalOrder(providerOrderId, {
    status: res.status,
    deliveredKeys: keys,
    activationInstructions: instructions,
  });

  return {
    providerOrderId,
    status: res.status,
    deliveredKeys: keys,
    activationInstructions: instructions,
  };
}

