import { EndpointError } from 'sdk';
import {
  checkAccess,
  getHesabPayApiKey,
  getAfnPerUsd,
  createDepositRequest,
  countOpenDeposits,
  MAX_OPEN_DEPOSITS_PER_USER,
  resolveDepositRequest,
} from '../lib/store.js';
import { createHesabPayClient } from '../lib/hesabpay.js';
import { MINI_APP_URL } from '../lib/ui.js';

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });

  const access = await checkAccess(user.id);
  if (!access.authorized) throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });

  if (!access.isOwner && (await countOpenDeposits(user.id)) >= MAX_OPEN_DEPOSITS_PER_USER) {
    throw new EndpointError('You have too many unpaid payment orders. Pay one of them, or wait up to 15 minutes for unpaid orders to expire.', {
      code: 'TOO_MANY_OPEN_ORDERS',
    });
  }

  const amountCents = Math.round(Number(input?.amountCents || 0));
  if (!Number.isFinite(amountCents) || amountCents < 100 || amountCents > 1000000) {
    throw new EndpointError('Amount must be between $1.00 and $10,000.00.', { code: 'INVALID_AMOUNT' });
  }

  const [apiKey, afnPerUsd] = await Promise.all([getHesabPayApiKey(), getAfnPerUsd()]);
  if (!apiKey) throw new EndpointError('HesabPay is not configured by admin yet.', { code: 'NOT_CONFIGURED' });

  const amountAfn = Math.max(1, Math.round((amountCents / 100) * afnPerUsd * 100) / 100);
  const dep = await createDepositRequest({
    userId: user.id,
    chatId: user.id,
    amountCents,
    method: 'hesabpay',
    sessionMinutes: 15,
    quoteAmount: amountAfn,
  });
  if (!dep) throw new EndpointError('Could not create deposit order.', { code: 'DB_ERROR' });

  const base = MINI_APP_URL.replace(/\/+$/, '');
  const res = await createHesabPayClient(apiKey).createSession({
    orderId: dep.id,
    amountAfn,
    title: `YekTap Wallet Top-Up #${dep.id} ($${(amountCents / 100).toFixed(2)})`,
    successUrl: `${base}/panel/wallet?hesab=success&orderId=${dep.id}`,
    failureUrl: `${base}/panel/wallet?hesab=failure&orderId=${dep.id}`,
  });

  if (!res.ok) {
    console.warn('HesabPay create-session failed', { status: res.status, error: res.error, depositId: dep.id });
    // No checkout exists for this order, so it can never be paid: close it right away so a
    // failed attempt doesn't count against the user's open-order limit.
    await resolveDepositRequest(dep.id, 'rejected');
    throw new EndpointError('Could not create a HesabPay session. Please try again shortly.', { code: 'PROVIDER_ERROR' });
  }

  return {
    orderId: dep.id,
    sessionId: res.sessionId,
    checkoutUrl: res.url,
    amountCents,
    amountAfn,
    expiresAt: res.expiresAt,
  };
}

