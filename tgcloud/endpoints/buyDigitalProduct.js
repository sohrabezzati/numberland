import { EndpointError } from 'sdk';
import {
  checkAccess,
  getProdSellerApiKey,
  getDigitalMarkupPercent,
  getPointsPerUsd,
  debitWalletAtomic,
  creditWallet,
  debitPointsAtomic,
  creditPoints,
  recordDigitalOrder,
} from '../lib/store.js';
import { createProdSellerClient, calculateDigitalOrderPricing } from '../lib/prodseller.js';

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });

  const access = await checkAccess(user.id);
  if (!access.authorized) throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });

  const productId = String(input?.productId || '').trim();
  const quantity = Math.max(1, Math.min(20, Math.round(Number(input?.quantity) || 1)));
  const paymentMethod = input?.paymentMethod === 'points' ? 'points' : 'wallet';
  const rawEmails = Array.isArray(input?.emails)
    ? input.emails.map((e) => String(e || '').trim()).filter(Boolean)
    : input?.email
      ? [String(input.email).trim()]
      : [];

  if (!productId) throw new EndpointError('productId is required.', { code: 'INVALID_INPUT' });

  const [apiKey, markupPercent, pointsPerUsd] = await Promise.all([
    getProdSellerApiKey(),
    getDigitalMarkupPercent(),
    getPointsPerUsd(),
  ]);
  if (!apiKey) throw new EndpointError('Digital Accounts gateway is not configured yet.', { code: 'NOT_CONFIGURED' });

  const client = createProdSellerClient(apiKey);
  const catalog = await client.listProducts(false);
  if (!catalog.ok) throw new EndpointError(catalog.error || 'Could not load catalog.', { code: 'PROVIDER_ERROR' });

  const product = catalog.products.find((p) => p.id === productId);
  if (!product) throw new EndpointError('Product not found.', { code: 'NOT_FOUND' });
  if (!product.inStock) throw new EndpointError('This product is currently out of stock.', { code: 'OUT_OF_STOCK' });

  if (product.requiresEmailActivation) {
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (rawEmails.length !== quantity || rawEmails.some((e) => !emailRe.test(e))) {
      throw new EndpointError('A valid email address is required for activation.', { code: 'INVALID_EMAIL' });
    }
  }

  const pricing = calculateDigitalOrderPricing(product.price, quantity, markupPercent);
  let requiredPoints = 0;
  let updatedWallet;

  if (paymentMethod === 'points') {
    requiredPoints = Math.max(1, Math.ceil((pricing.retailCents / 100) * pointsPerUsd));
    const debit = await debitPointsAtomic({
      userId: user.id,
      amountPoints: requiredPoints,
      type: 'purchase',
      note: `Digital: ${product.name} x${quantity}`,
    });
    if (!debit.ok) throw new EndpointError('Insufficient referral points.', { code: 'INSUFFICIENT_POINTS' });
    updatedWallet = debit.wallet;
  } else {
    const debit = await debitWalletAtomic({
      userId: user.id,
      amountCents: pricing.retailCents,
      type: 'purchase',
      note: `Digital: ${product.name} x${quantity}`,
    });
    if (!debit.ok) throw new EndpointError('Insufficient wallet balance.', { code: 'INSUFFICIENT_BALANCE' });
    updatedWallet = debit.wallet;
  }

  const refund = async (reason) => {
    if (paymentMethod === 'points') {
      await creditPoints({ userId: user.id, amountPoints: requiredPoints, type: 'refund', note: `Digital Auto-refund (${reason})` });
    } else {
      await creditWallet({ userId: user.id, amountCents: pricing.retailCents, type: 'refund', note: `Digital Auto-refund (${reason})` });
    }
  };

  try {
    const idempotencyKey = `tg_${user.id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const orderRes = await client.createOrder({
      productId: product.id,
      quantity,
      email: quantity === 1 ? rawEmails[0] : undefined,
      emails: quantity > 1 ? rawEmails : undefined,
      idempotencyKey,
    });

    if (!orderRes.ok) {
      await refund('provider_error');
      throw new EndpointError(orderRes.error || 'Provider rejected order. Refunded automatically.', { code: 'PROVIDER_ERROR' });
    }

    await recordDigitalOrder({
      providerOrderId: orderRes.orderId,
      productId: product.id,
      productName: product.name,
      productImage: product.imageUrl,
      quantity,
      userId: user.id,
      chatId: user.id,
      status: orderRes.status,
      deliveryType: product.deliveryType,
      requiresEmailActivation: product.requiresEmailActivation,
      activationEmails: rawEmails,
      deliveredKeys: orderRes.deliveredKeys,
      activationInstructions: orderRes.activationInstructions,
      wholesaleCents: pricing.wholesaleCents,
      retailCents: paymentMethod === 'points' ? 0 : pricing.retailCents,
      commissionCents: paymentMethod === 'points' ? 0 : pricing.commissionCents,
      paymentMethod,
      pointsSpent: paymentMethod === 'points' ? requiredPoints : 0,
    });

    return {
      providerOrderId: orderRes.orderId,
      productId: product.id,
      productName: product.name,
      productImage: product.imageUrl,
      quantity,
      status: orderRes.status,
      requiresEmailActivation: product.requiresEmailActivation,
      activationEmails: rawEmails,
      deliveredKeys: orderRes.deliveredKeys,
      activationInstructions: orderRes.activationInstructions,
      retailCents: paymentMethod === 'points' ? 0 : pricing.retailCents,
      paymentMethod,
      pointsSpent: paymentMethod === 'points' ? requiredPoints : 0,
      balanceCents: updatedWallet.balanceCents,
      pointsBalance: updatedWallet.pointsBalance,
    };
  } catch (err) {
    if (err instanceof EndpointError) throw err;
    await refund('network_error');
    throw new EndpointError('Network error placing order. Refunded automatically.', { code: 'NETWORK_ERROR' });
  }
}

