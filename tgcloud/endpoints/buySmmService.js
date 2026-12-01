import { EndpointError } from 'sdk';
import {
  checkAccess,
  getProSmmApiKey,
  getSmmMarkupPercent,
  calculateSmmRequiredPoints,
  debitWalletAtomic,
  creditWallet,
  debitPointsAtomic,
  creditPoints,
  saveSmmOrder,
  withUserLock,
} from '../lib/store.js';
import {
  calculateSmmOrderPricing,
  createProSmmClient,
  getSmmServiceById,
} from '../lib/prosmm.js';
import { loadPurchasableSnapshot, snapshotMarkupPercent, snapshotSmmService } from '../lib/catalog_pull.js';

async function handlePurchase(input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) {
    throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  }

  const access = await checkAccess(user.id);
  if (!access.authorized) {
    throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });
  }

  const serviceId = Number(input?.serviceId);
  const link = String(input?.link || '').trim();
  const quantity = Math.round(Number(input?.quantity));
  const paymentMethod = input?.paymentMethod === 'points' ? 'points' : 'wallet';

  if (!Number.isFinite(serviceId) || serviceId <= 0 || link.length < 3 || !Number.isFinite(quantity) || quantity <= 0) {
    throw new EndpointError('Valid serviceId, link, and quantity are required.', { code: 'BAD_INPUT' });
  }

  const apiKey = await getProSmmApiKey();
  if (!apiKey) {
    throw new EndpointError('ProSMM gateway is not configured yet. Admin must run /setsmmkey.', {
      code: 'NO_GATEWAY',
    });
  }

  // Unified catalog (itemId) when the Mini App browsed the server snapshot; legacy id otherwise.
  const { snap, invalid } = await loadPurchasableSnapshot(input?.itemId, 'smm');
  if (invalid) throw new EndpointError('Selected SMM service was not found.', { code: 'NOT_FOUND' });
  const svc = snap ? snapshotSmmService(snap) : await getSmmServiceById(serviceId);
  if (!svc) {
    throw new EndpointError('Selected SMM service was not found.', { code: 'NOT_FOUND' });
  }

  if (quantity < svc.minQty || quantity > svc.maxQty) {
    throw new EndpointError(`Quantity must be between ${svc.minQty} and ${svc.maxQty}.`, {
      code: 'BAD_QUANTITY',
      minQty: svc.minQty,
      maxQty: svc.maxQty,
    });
  }

  const baseMarkup = await getSmmMarkupPercent();
  const markupPercent = snap ? snapshotMarkupPercent(snap, baseMarkup) : baseMarkup;
  const pricing = calculateSmmOrderPricing(svc.rateUsd, quantity, markupPercent);

  let requiredPoints = 0;
  let updatedWallet = null;

  if (paymentMethod === 'points') {
    requiredPoints = await calculateSmmRequiredPoints(pricing.retailCents);
    const debit = await debitPointsAtomic({
      userId: user.id,
      amountPoints: requiredPoints,
      type: 'purchase',
      note: `SMM #${svc.serviceId} x${quantity}`,
    });
    if (!debit.ok) {
      throw new EndpointError('Insufficient referral points. Invite friends to earn more points.', {
        code: 'INSUFFICIENT_POINTS',
        requiredPoints,
        pointsBalance: debit.wallet ? Number(debit.wallet.pointsBalance || 0) : 0,
      });
    }
    updatedWallet = debit.wallet;
  } else {
    const debit = await debitWalletAtomic({
      userId: user.id,
      amountCents: pricing.retailCents,
      type: 'purchase',
      note: `SMM #${svc.serviceId} x${quantity}`,
    });
    if (!debit.ok) {
      throw new EndpointError('Insufficient wallet balance. Please top up first.', {
        code: 'INSUFFICIENT_BALANCE',
        requiredCents: pricing.retailCents,
        balanceCents: debit.wallet ? debit.wallet.balanceCents : 0,
      });
    }
    updatedWallet = debit.wallet;
  }

  const refundOnFailure = async (reason) => {
    if (paymentMethod === 'points') {
      await creditPoints({
        userId: user.id,
        amountPoints: requiredPoints,
        type: 'refund',
        note: `SMM Auto-refund (${reason})`,
      });
    } else {
      await creditWallet({
        userId: user.id,
        amountCents: pricing.retailCents,
        type: 'refund',
        note: `SMM Auto-refund (${reason})`,
      });
    }
  };

  let res;
  try {
    res = await createProSmmClient(apiKey).addOrder({
      service: svc.serviceId,
      link,
      quantity,
    });
  } catch (err) {
    console.warn('SMM addOrder network error', { userId: user.id, serviceId: svc.serviceId, error: err && err.message });
    await refundOnFailure('network_error');
    throw new EndpointError('Network error placing SMM order. Refunded automatically.', {
      code: 'NETWORK_ERROR',
    });
  }

  if (!res.ok || !res.orderId) {
    await refundOnFailure('provider_error');
    throw new EndpointError(res.error || 'Could not place SMM order. Refunded automatically.', {
      code: 'GATEWAY_ERROR',
    });
  }

  // The provider accepted the order: from here on never refund.
  {
    try {
      await saveSmmOrder({
      providerOrderId: res.orderId,
      serviceId: svc.serviceId,
      serviceNameEn: svc.nameEn,
      serviceNameFa: svc.nameFa,
      categoryEn: svc.categoryEn,
      categoryFa: svc.categoryFa,
      link,
      quantity,
      userId: user.id,
      chatId: user.id,
      wholesaleCents: pricing.wholesaleCents,
      retailCents: paymentMethod === 'points' ? 0 : pricing.retailCents,
      commissionCents: paymentMethod === 'points' ? 0 : pricing.commissionCents,
      paymentMethod,
      pointsSpent: paymentMethod === 'points' ? requiredPoints : 0,
      refillAllowed: Boolean(svc.refill),
      cancelAllowed: Boolean(svc.cancel),
      });
    } catch (err) {
      console.error('CRITICAL: SMM order placed but not saved', {
        userId: user.id,
        providerOrderId: res.orderId,
        retailCents: pricing.retailCents,
        error: err && err.message,
      });
    }

    return {
      providerOrderId: res.orderId,
      serviceId: svc.serviceId,
      serviceNameEn: svc.nameEn,
      serviceNameFa: svc.nameFa,
      categoryEn: svc.categoryEn,
      categoryFa: svc.categoryFa,
      link,
      quantity,
      status: 'Pending',
      paymentMethod,
      retailCents: paymentMethod === 'points' ? 0 : pricing.retailCents,
      pointsSpent: paymentMethod === 'points' ? requiredPoints : 0,
      refillAllowed: Boolean(svc.refill),
      cancelAllowed: Boolean(svc.cancel),
      balanceCents: updatedWallet ? Number(updatedWallet.balanceCents || 0) : 0,
      pointsBalance: updatedWallet ? Number(updatedWallet.pointsBalance || 0) : 0,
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
