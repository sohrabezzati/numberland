import { db, EndpointError } from 'sdk';
import { eq, and, ne } from 'sdk/db';
import { depositRequests } from '../schema.js';
import {
  checkAccess,
  getHesabPayApiKey,
  getAfnPerUsd,
  getDepositRequest,
  resolveDepositRequest,
  creditWallet,
  getWallet,
} from '../lib/store.js';
import { createHesabPayClient } from '../lib/hesabpay.js';

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });

  const access = await checkAccess(user.id);
  if (!access.authorized) throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });

  const orderId = Number(input?.orderId || 0);
  const transactionId = String(input?.transactionId || '').trim();
  if (!orderId || !transactionId) throw new EndpointError('Order ID and Transaction ID are required.', { code: 'INVALID_INPUT' });

  const dep = await getDepositRequest(orderId);
  if (!dep || dep.userId !== user.id) throw new EndpointError('Deposit order not found.', { code: 'NOT_FOUND' });
  if (dep.status === 'approved') {
    const w = await getWallet(user.id);
    return { status: 'approved', creditedCents: dep.amountCents, balanceCents: w.balanceCents };
  }

  const dup = await db
    .select({ id: depositRequests.id })
    .from(depositRequests)
    .where(and(eq(depositRequests.txId, transactionId), ne(depositRequests.id, orderId)))
    .get();
  if (dup) throw new EndpointError('This HesabPay transaction ID was already used.', { code: 'DUPLICATE_TX' });

  const [apiKey, afnPerUsd] = await Promise.all([getHesabPayApiKey(), getAfnPerUsd()]);
  if (!apiKey) throw new EndpointError('HesabPay is not configured.', { code: 'NOT_CONFIGURED' });

  const detail = await createHesabPayClient(apiKey).getTransactionDetail(transactionId);
  if (!detail.ok) throw new EndpointError(detail.error || 'Transaction not found on HesabPay.', { code: 'VERIFY_FAILED' });

  if (detail.status && /(fail|cancel|reject|declin)/i.test(detail.status)) {
    throw new EndpointError(`HesabPay transaction status is "${detail.status}".`, { code: 'VERIFY_FAILED' });
  }

  const expectedAfn = (dep.amountCents / 100) * afnPerUsd;
  if (detail.amountAfn > 0 && detail.amountAfn < expectedAfn * 0.88) {
    throw new EndpointError(`Received ${detail.amountAfn} AFN is below expected ${Math.round(expectedAfn)} AFN.`, { code: 'UNDERPAID' });
  }

  await db
    .update(depositRequests)
    .set({ txId: detail.transactionId, autoVerified: true })
    .where(eq(depositRequests.id, orderId))
    .run();

  const resolved = await resolveDepositRequest(orderId, 'approved');
  if (!resolved) throw new EndpointError('Order already processed.', { code: 'ALREADY_RESOLVED' });

  const wallet = await creditWallet({
    userId: user.id,
    amountCents: dep.amountCents,
    type: 'deposit',
    referenceId: `hesab:${detail.transactionId}`,
    note: `HesabPay #${orderId} (Verified)`,
  });

  return { status: 'approved', creditedCents: dep.amountCents, balanceCents: wallet.balanceCents };
}

