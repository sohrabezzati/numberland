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
  withUserLock,
} from '../lib/store.js';
import { createProdSellerClient, calculateDigitalOrderPricing } from '../lib/prodseller.js';
import { loadPurchasableSnapshot } from '../lib/catalog_pull.js';
import { getSetting } from '../lib/store.js';

async function handlePurchase(input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });

  const access = await checkAccess(user.id);
  if (!access.authorized) throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });

  const { snap, invalid } = await loadPurchasableSnapshot(input?.itemId, 'digital');
  if (invalid) throw new EndpointError('Product not found.', { code: 'NOT_FOUND' });
  const productId = snap ? String(snap.vendor_item_id) : String(input?.productId || '').trim();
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

  let pricing = calculateDigitalOrderPricing(product.price, quantity, markupPercent);
  if (snap) {
    // Charge the price the customer saw, but only while the live cost is within tolerance.
    const snapWholesale = Number(snap.wholesale_micros || 0) / 1e6;
    const tolerance = Number((await getSetting('digital_price_tolerance_percent')) ?? 3) / 100;
    if (snapWholesale > 0 && product.price > snapWholesale * (1 + (Number.isFinite(tolerance) ? tolerance : 0.03))) {
      throw new EndpointError('The price of this product just changed. Please review the new price.', { code: 'PRICE_CHANGED' });
    }
    const retailCents = Math.max(1, Math.ceil((Number(snap.retail_micros) / 1e6) * quantity * 100));
    const wholesaleCents = Math.round(product.price * quantity * 100);
    pricing = { ...pricing, retailCents, wholesaleCents, commissionCents: Math.max(0, retailCents - wholesaleCents) };
  }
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

  let orderRes;
  try {
    const idempotencyKey = `tg_${user.id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    orderRes = await client.createOrder({
      productId: product.id,
      quantity,
      email: quantity === 1 ? rawEmails[0] : undefined,
      emails: quantity > 1 ? rawEmails : undefined,
      idempotencyKey,
    });
  } catch (err) {
    console.warn('Digital createOrder network error', { userId: user.id, productId: product.id, error: err && err.message });
    await refund('network_error');
    throw new EndpointError('Network error placing order. Refunded automatically.', { code: 'NETWORK_ERROR' });
  }

  if (!orderRes.ok) {
    await refund('provider_error');
    throw new EndpointError(orderRes.error || 'Provider rejected order. Refunded automatically.', { code: 'PROVIDER_ERROR' });
  }

  // The provider accepted the order: from here on never refund.
  {
    try {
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
    } catch (err) {
      console.error('CRITICAL: digital order placed but not saved', {
        userId: user.id,
        providerOrderId: orderRes.orderId,
        retailCents: pricing.retailCents,
        error: err && err.message,
      });
    }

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
  }
}


// One purchase at a time per user: a double-tap / retried request cannot place two orders.
export default async function (input, ctx) {
  const uid = ctx.initData?.user?.id;
  if (!uid) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  return await withUserLock(
    uid,
    'purchase',
    () => handlePurchase(input, ctx),
    () => {
      throw new EndpointError('Another purchase is already in progress. Please wait a moment.', { code: 'BUSY' });
    }
  );
}
