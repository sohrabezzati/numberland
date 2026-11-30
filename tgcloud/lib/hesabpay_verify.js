import { EndpointError } from 'sdk';
import {
  getHesabPayApiKey,
  getAfnPerUsd,
  getDepositRequest,
  findDepositByTxId,
  attachDepositTxId,
  claimPaymentReceipt,
  markPaymentReceiptCredited,
  releasePaymentReceipt,
  paymentReceiptKey,
  creditWallet,
  getWallet,
  getOwnerId,
  centsToUsdString,
} from './store.js';
import { createHesabPayClient } from './hesabpay.js';
import { escapeHtml, sendHtml, buildDepositApprovalKeyboard } from './ui.js';

// Only these gateway statuses auto-credit. Anything else (pending, unknown, empty) goes to admin review.
const SUCCESS_STATUSES = new Set(['success', 'successful', 'succeeded', 'completed', 'complete', 'paid', 'approved', 'done']);
const FAILED_STATUS_RE = /(fail|cancel|reject|declin|revers|refund|expire)/i;
// A transaction dated more than this before the order was created cannot belong to it
// (generous to tolerate gateway time-zone quirks).
const MAX_BACKDATE_MS = 24 * 60 * 60 * 1000;

/** @returns {Promise<never>} always throws */
async function sendToReview({ dep, transactionId, reason, username }) {
  const moved = await attachDepositTxId(dep.id, transactionId, `HesabPay: ${reason}`, 'review', false);
  if (!moved) {
    throw new EndpointError('This deposit order has already been processed.', { code: 'ALREADY_RESOLVED' });
  }
  const ownerId = await getOwnerId();
  if (ownerId) {
    try {
      await sendHtml(
        ownerId,
        [
          `🟡 <b>HesabPay Review Needed (#${dep.id})</b>`,
          '',
          `👤 <b>User:</b> ${escapeHtml(username || String(dep.userId))} (<code>${dep.userId}</code>)`,
          `💰 <b>Expected:</b> <code>${escapeHtml(centsToUsdString(dep.amountCents))}</code>${
            dep.quoteAmount ? ` (${escapeHtml(String(dep.quoteAmount))} AFN)` : ''
          }`,
          `🧾 <b>Transaction:</b> <code>${escapeHtml(transactionId)}</code>`,
          `ℹ️ <b>Note:</b> ${escapeHtml(reason)}`,
        ].join('\n'),
        buildDepositApprovalKeyboard(dep.id)
      );
    } catch (err) {
      console.warn('Could not notify owner of HesabPay review:', err && err.message);
    }
  }
  throw new EndpointError('Payment received and sent to support for review. Your wallet will be credited once confirmed.', {
    code: 'UNDER_REVIEW',
  });
}

/**
 * Verifies a HesabPay transaction for one of the caller's HesabPay deposit orders and credits
 * the wallet at most once. Throws EndpointError for every non-credit outcome.
 * Returns { status: 'approved', creditedCents, balanceCents }.
 */
export async function verifyHesabDeposit({ userId, orderId, transactionId, username = null }) {
  const id = Number(orderId || 0);
  const inputTx = String(transactionId || '').trim();
  if (!id || !inputTx || inputTx.length > 128) {
    throw new EndpointError('Order ID and Transaction ID are required.', { code: 'INVALID_INPUT' });
  }

  const dep = await getDepositRequest(id);
  if (!dep || Number(dep.userId) !== Number(userId) || dep.method !== 'hesabpay') {
    throw new EndpointError('Deposit order not found.', { code: 'NOT_FOUND' });
  }
  if (dep.status === 'approved') {
    const w = await getWallet(userId);
    return { status: 'approved', creditedCents: dep.amountCents, balanceCents: w.balanceCents };
  }
  if (dep.status !== 'pending' && dep.status !== 'review') {
    throw new EndpointError('This deposit order is no longer active.', { code: 'ALREADY_RESOLVED' });
  }

  const [apiKey, afnPerUsd] = await Promise.all([getHesabPayApiKey(), getAfnPerUsd()]);
  if (!apiKey) throw new EndpointError('HesabPay is not configured.', { code: 'NOT_CONFIGURED' });

  const detail = await createHesabPayClient(apiKey).getTransactionDetail(inputTx);
  if (!detail.ok) {
    throw new EndpointError('Transaction not found on HesabPay. Check the transaction ID and try again.', {
      code: 'VERIFY_FAILED',
    });
  }

  // Canonical id from the gateway — all dedupe uses this, never the raw user input.
  const canonicalTx = String(detail.transactionId || inputTx).trim();

  const legacyDup = await findDepositByTxId(canonicalTx);
  if (legacyDup && legacyDup.id !== dep.id) {
    throw new EndpointError('This HesabPay transaction ID was already used.', { code: 'DUPLICATE_TX' });
  }

  if (detail.status && FAILED_STATUS_RE.test(detail.status)) {
    throw new EndpointError(`HesabPay transaction status is "${detail.status}".`, { code: 'VERIFY_FAILED' });
  }

  const createdAtMs = dep.createdAt ? new Date(dep.createdAt).getTime() : 0;
  const txMs = detail.transactionDate ? Date.parse(detail.transactionDate) : NaN;
  if (Number.isFinite(txMs) && createdAtMs > 0 && txMs < createdAtMs - MAX_BACKDATE_MS) {
    throw new EndpointError('This HesabPay transaction is older than the deposit order.', { code: 'VERIFY_FAILED' });
  }

  const expectedAfn =
    Number.isFinite(Number(dep.quoteAmount)) && Number(dep.quoteAmount) > 0
      ? Number(dep.quoteAmount)
      : (dep.amountCents / 100) * afnPerUsd;
  const hasQuote = Number(dep.quoteAmount) > 0;

  if (!SUCCESS_STATUSES.has(String(detail.status || '').toLowerCase())) {
    return await sendToReview({
      dep,
      transactionId: canonicalTx,
      reason: `Unrecognized gateway status "${detail.status || 'empty'}"`,
      username,
    });
  }
  if (!(detail.amountAfn > 0)) {
    return await sendToReview({ dep, transactionId: canonicalTx, reason: 'Gateway did not report an amount', username });
  }
  // Exact quote (1 AFN rounding) for new orders; small tolerance for legacy orders priced at today's rate.
  const minAfn = hasQuote ? expectedAfn - 1 : expectedAfn * 0.97;
  if (detail.amountAfn < minAfn) {
    throw new EndpointError(
      `Received ${detail.amountAfn} AFN is below the expected ${Math.ceil(expectedAfn)} AFN.`,
      { code: 'UNDERPAID' }
    );
  }

  const claimed = await claimPaymentReceipt({
    provider: 'hesabpay',
    externalId: canonicalTx,
    userId,
    depositId: dep.id,
    amountCents: dep.amountCents,
  });
  if (!claimed) {
    throw new EndpointError('This HesabPay transaction ID was already used.', { code: 'DUPLICATE_TX' });
  }

  const won = await attachDepositTxId(dep.id, canonicalTx, null, 'approved', true);
  if (!won) {
    await releasePaymentReceipt('hesabpay', canonicalTx);
    throw new EndpointError('Order already processed.', { code: 'ALREADY_RESOLVED' });
  }

  const wallet = await creditWallet({
    userId,
    amountCents: dep.amountCents,
    type: 'deposit',
    referenceId: paymentReceiptKey('hesabpay', canonicalTx),
    note: `HesabPay #${dep.id} (Verified)`,
  });
  await markPaymentReceiptCredited('hesabpay', canonicalTx);

  return { status: 'approved', creditedCents: dep.amountCents, balanceCents: wallet.balanceCents };
}
