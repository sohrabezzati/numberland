import { EndpointError } from 'sdk';
import {
  checkAccess,
  getHesabPayApiKey,
  getAfnPerUsd,
  createDepositRequest,
} from '../lib/store.js';
import { createHesabPayClient } from '../lib/hesabpay.js';
import { MINI_APP_URL } from '../lib/ui.js';

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });

  const access = await checkAccess(user.id);
  if (!access.authorized) throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });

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
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  });

  const base = MINI_APP_URL.replace(/\/+$/, '');
  const res = await createHesabPayClient(apiKey).createSession({
    orderId: dep.id,
    amountAfn,
    title: `YekTap Wallet Top-Up #${dep.id} ($${(amountCents / 100).toFixed(2)})`,
    successUrl: `${base}/panel/wallet?hesab=success&orderId=${dep.id}`,
    failureUrl: `${base}/panel/wallet?hesab=failure&orderId=${dep.id}`,
  });

  if (!res.ok) throw new EndpointError(res.error || 'Could not create HesabPay session.', { code: 'PROVIDER_ERROR' });

  return {
    orderId: dep.id,
    sessionId: res.sessionId,
    checkoutUrl: res.url,
    amountCents,
    amountAfn,
    expiresAt: res.expiresAt,
  };
}

