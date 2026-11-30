import { EndpointError } from 'sdk';
import {
  checkAccess,
  getApiConfig,
  getUserLang,
  getOrderByActivationId,
  updateOrderStatus,
  getWallet,
} from '../lib/store.js';
import { createProviderClient } from '../lib/provider.js';
import { refundActivationIfEligible } from '../lib/order_refunds.js';
import {
  sendHtml,
  formatOrderStatusText,
  buildActivationControlKeyboard,
} from '../lib/ui.js';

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
  if (!activationId || activationId.length > 64) {
    throw new EndpointError('activationId is required.', { code: 'BAD_INPUT' });
  }

  const order = await getOrderByActivationId(activationId);
  if (!order || (Number(order.userId) !== Number(user.id) && !access.isOwner)) {
    throw new EndpointError('Order not found.', { code: 'NOT_FOUND' });
  }

  const { apiKey, baseUrl } = await getApiConfig();
  if (!apiKey) {
    throw new EndpointError('Platform gateway is not configured yet.', { code: 'NO_GATEWAY' });
  }

  let res;
  try {
    res = await createProviderClient(apiKey, baseUrl).getStatus(activationId);
  } catch (err) {
    console.warn('getStatus network error', { activationId, error: err && err.message });
    throw new EndpointError('Could not reach the number provider. Please try again.', { code: 'NETWORK_ERROR' });
  }

  const isNewCode = Boolean(res.ok && res.state === 'OK' && res.code && res.code !== order.smsCode);

  if (res.ok) {
    await updateOrderStatus(activationId, res.state, res.code);
  }

  // Provider expired/cancelled the activation without delivering a code -> refund (idempotent).
  const refund = res.ok ? await refundActivationIfEligible(order, res.state) : { refundedCents: 0, refundedPoints: 0 };

  // Send a brand-new message directly in the Telegram Bot chat whenever a new SMS arrives
  if (isNewCode) {
    try {
      const targetChatId = order.chatId || order.userId;
      const userLang = await getUserLang(order.userId, user.language_code);
      const text = formatOrderStatusText(activationId, res, order, userLang);
      const kb = buildActivationControlKeyboard(
        activationId,
        order.serviceCode || '',
        order.countryId || '',
        userLang
      );
      await sendHtml(targetChatId, text, kb);
    } catch (err) {
      console.warn('Could not push new SMS message to bot chat:', err.message);
    }
  }

  const wallet = refund.refundedCents || refund.refundedPoints ? await getWallet(user.id) : null;
  return {
    ok: res.ok,
    state: res.state,
    code: res.code || null,
    isNewCode,
    error: res.ok ? null : res.error || 'Provider error',
    refundedCents: refund.refundedCents,
    refundedPoints: refund.refundedPoints,
    ...(wallet
      ? { balanceCents: Number(wallet.balanceCents || 0), pointsBalance: Number(wallet.pointsBalance || 0) }
      : {}),
  };
}
