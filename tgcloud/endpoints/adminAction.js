import { api, db, EndpointError } from 'sdk';
import { desc, eq, sql } from 'sdk/db';
import {
  depositRequests,
  orders,
  smmOrders,
  digitalOrders,
  wallets,
  smmServices,
} from '../schema.js';
import {
  checkAccess,
  getSetting,
  setSetting,
  getApiConfig,
  getMarkupPercent,
  setMarkupPercent,
  getSmmMarkupPercent,
  setSmmMarkupPercent,
  getDigitalMarkupPercent,
  setDigitalMarkupPercent,
  getAfnPerUsd,
  setAfnPerUsd,
  getPointsPerUsd,
  setPointsPerUsd,
  getProSmmApiKey,
  setProSmmApiKey,
  getProdSellerApiKey,
  setProdSellerApiKey,
  getHesabPayApiKey,
  setHesabPayApiKey,
  getPaymentAddresses,
  setPaymentAddress,
  getPlatformStats,
  creditWallet,
  debitWalletAtomic,
  creditPoints,
  debitPointsAtomic,
  usdToCents,
  getDepositRequest,
  resolveDepositRequest,
  approveDepositAndCredit,
  blockUser,
  unblockUser,
  getOrderByActivationId,
  getSmmOrderByProviderId,
  getDigitalOrderByProviderId,
  getUserLang,
  formatMoneyCents,
} from '../lib/store.js';
import { createProviderClient } from '../lib/provider.js';
import { createProSmmClient, syncSmmCatalog } from '../lib/prosmm.js';
import { createProdSellerClient } from '../lib/prodseller.js';
import { MINI_APP_URL } from '../lib/ui.js';
import { t } from '../lib/i18n.js';
import { sleep } from '../lib/timers.js';
import { loadPromos, savePromos } from '../lib/promos.js';
import { notifyDepositApproved, notifyDepositRejected } from '../lib/deposit_notify.js';
import { forceRefundOrder } from '../lib/order_refunds.js';

const BEP20_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const BINANCE_UID_RE = /^\d{5,20}$/;

function validatePaymentAddress(kind, value) {
  const v = String(value || '').trim();
  if (!v) return v; // empty = disable the method
  if ((kind === 'usdt_bep20' || kind === 'usdc_bep20') && !BEP20_ADDRESS_RE.test(v)) {
    throw new EndpointError('Invalid BEP20 address. Expected 0x followed by 40 hex characters.', { code: 'INVALID_INPUT' });
  }
  if (kind === 'binance' && !BINANCE_UID_RE.test(v)) {
    throw new EndpointError('Invalid Binance Pay UID. Expected digits only.', { code: 'INVALID_INPUT' });
  }
  return v;
}

function validatePercent(name, value, max = 500) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > max) {
    throw new EndpointError(`${name} must be between 0 and ${max}.`, { code: 'INVALID_INPUT' });
  }
  return n;
}

function validatePositive(name, value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) {
    throw new EndpointError(`${name} must be a positive number.`, { code: 'INVALID_INPUT' });
  }
  return n;
}

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });

  const access = await checkAccess(user.id);
  if (!access.isOwner) throw new EndpointError('Owner access required.', { code: 'FORBIDDEN' });

  const action = String(input?.action || '');

  if (action === 'overview') {
    const [stats, apiCfg, vnMarkup, smmMarkup, digMarkup, afnPerUsd, prosmmKey, prodsellerKey] = await Promise.all([
      getPlatformStats(),
      getApiConfig(),
      getMarkupPercent(),
      getSmmMarkupPercent(),
      getDigitalMarkupPercent(),
      getAfnPerUsd(),
      getProSmmApiKey(),
      getProdSellerApiKey(),
    ]);

    const [vnBal, smmBal, psInfo, smmCountRow] = await Promise.all([
      apiCfg.apiKey
        ? createProviderClient(apiCfg.apiKey, apiCfg.baseUrl)
            .getBalance()
            .then((r) => (r.ok ? Number(r.balance) : null))
            .catch(() => null)
        : Promise.resolve(null),
      prosmmKey
        ? createProSmmClient(prosmmKey)
            .getBalance()
            .then((r) => (r.ok && Number.isFinite(Number(r.balance)) ? Number(r.balance) : null))
            .catch(() => null)
        : Promise.resolve(null),
      prodsellerKey
        ? createProdSellerClient(prodsellerKey)
            .getBalance()
            .then((r) => (r.ok ? { balance: r.balance, membership: r.membership } : null))
            .catch(() => null)
        : Promise.resolve(null),
      db.select({ c: sql`COUNT(*)` }).from(smmServices).where(eq(smmServices.active, true)).get().catch(() => ({ c: 0 })),
    ]);

    return {
      stats: {
        userCount: Number(stats.userCount || 0),
        vnOrders: Number(stats.totalOrders || 0),
        smmOrders: Number(stats.smmOrdersCount || 0),
        digitalOrders: Number(stats.digitalOrdersCount || 0),
        totalOrders: Number(stats.totalOrders || 0) + Number(stats.smmOrdersCount || 0) + Number(stats.digitalOrdersCount || 0),
        pendingDeposits: Number(stats.pendingDeposits || 0),
        totalRevenueCents: Number(stats.totalRevenueCents || 0),
        totalCommissionCents: Number(stats.totalCommissionCents || 0),
        totalUserBalancesCents: Number(stats.totalUserBalancesCents || 0),
      },
      gatewayBalance: vnBal,
      proSmmBalance: smmBal,
      prodSellerBalance: psInfo ? psInfo.balance : null,
      prodSellerMembership: psInfo ? psInfo.membership : null,
      smmCatalogCount: Number(smmCountRow?.c || 0),
      markups: { vn: vnMarkup, smm: smmMarkup, digital: digMarkup },
      afnPerUsd,
    };
  }

  if (action === 'deposits') {
    const status = String(input?.status || 'pending_all');
    const allRows = await db.select().from(depositRequests).orderBy(desc(depositRequests.id)).limit(50).all();
    const filtered = status === 'all' ? allRows : allRows.filter((r) => r.status === 'pending' || r.status === 'review');
    return {
      deposits: filtered.map((r) => ({
        id: r.id,
        userId: r.userId,
        userName: `TG #${r.userId}`,
        userContact: String(r.userId),
        amountCents: r.amountCents,
        method: r.method,
        txId: r.txId || null,
        proofText: r.proofText || null,
        status: r.status,
      })),
    };
  }

  if (action === 'resolve_deposit') {
    const id = Number(input?.id);
    const decision = input?.decision === 'approve' ? 'approved' : 'rejected';
    const dep = await getDepositRequest(id);
    if (!dep) throw new EndpointError('Deposit not found.', { code: 'NOT_FOUND' });
    if (decision === 'approved') {
      const approval = await approveDepositAndCredit(dep, { note: `Approved #${id}` });
      if (!approval.ok) {
        throw approval.reason === 'duplicate_tx'
          ? new EndpointError('This TxID was already credited on another order.', { code: 'DUPLICATE_TX' })
          : new EndpointError('Deposit already resolved.', { code: 'ALREADY_RESOLVED' });
      }
      await notifyDepositApproved(dep, approval.wallet);
    } else {
      const ok = await resolveDepositRequest(id, decision);
      if (!ok) throw new EndpointError('Deposit already resolved.', { code: 'ALREADY_RESOLVED' });
      await notifyDepositRejected(dep);
    }
    return { ok: true, status: decision };
  }

  if (action === 'orders') {
    // Owner-only: every order on the platform, one product type at a time, with full details.
    const kind = ['numbers', 'smm', 'digital'].includes(String(input?.kind)) ? String(input.kind) : 'numbers';
    const pageSize = Math.max(1, Math.min(50, Number(input?.pageSize) || 25));
    const page = Math.max(0, Math.floor(Number(input?.page) || 0));
    const q = String(input?.q || '').trim().slice(0, 80);
    const statusFilter = String(input?.status || 'all');
    const like = `%${q}%`;
    const toSec = (v) => (v instanceof Date ? Math.floor(v.getTime() / 1000) : Number(v || 0));
    const parseList = (v) => {
      if (!v) return [];
      try {
        const arr = JSON.parse(v);
        return Array.isArray(arr) ? arr.map(String) : [String(v)];
      } catch {
        return [String(v)];
      }
    };

    const table = kind === 'numbers' ? sql`orders` : kind === 'smm' ? sql`smm_orders` : sql`digital_orders`;
    const searchCols =
      kind === 'numbers'
        ? sql`(CAST(user_id AS TEXT) LIKE ${like} OR activation_id LIKE ${like} OR phone_number LIKE ${like} OR service_code LIKE ${like})`
        : kind === 'smm'
          ? sql`(CAST(user_id AS TEXT) LIKE ${like} OR provider_order_id LIKE ${like} OR link LIKE ${like} OR service_name_en LIKE ${like})`
          : sql`(CAST(user_id AS TEXT) LIKE ${like} OR provider_order_id LIKE ${like} OR product_name LIKE ${like} OR activation_emails LIKE ${like})`;
    const searchSql = q ? sql` AND ${searchCols}` : sql` AND 1 = 1`;
    const statusSql =
      statusFilter === 'refunded'
        ? sql` AND refunded = 1`
        : statusFilter === 'open'
          ? kind === 'numbers'
            ? sql` AND status IN ('WAIT_CODE', 'WAIT_RETRY', 'WAIT_RESEND', 'STATUS_WAIT_CODE', 'STATUS_WAIT_RETRY', 'STATUS_WAIT_RESEND')`
            : sql` AND LOWER(status) IN ('pending', 'in progress', 'processing', 'awaiting_activation', 'waiting')`
          : sql` AND 1 = 1`;

    const countRow = await db.get(sql`SELECT COUNT(*) AS c FROM ${table} WHERE 1 = 1${searchSql}${statusSql}`);
    const total = Number(countRow?.c || 0);
    const rows = await db.all(
      sql`SELECT * FROM ${table} WHERE 1 = 1${searchSql}${statusSql} ORDER BY id DESC LIMIT ${pageSize} OFFSET ${page * pageSize}`
    );

    const common = (r) => ({
      id: Number(r.id),
      userId: Number(r.user_id),
      status: String(r.status || ''),
      retailCents: Number(r.retail_cents || 0),
      wholesaleCents: Number(r.wholesale_cents || 0),
      commissionCents: Number(r.commission_cents || 0),
      paymentMethod: String(r.payment_method || 'wallet'),
      pointsSpent: Number(r.points_spent || 0),
      refunded: Boolean(Number(r.refunded || 0)),
      createdAt: toSec(r.created_at),
    });
    const list = (rows || []).map((r) =>
      kind === 'numbers'
        ? {
            ...common(r),
            key: String(r.activation_id),
            activationId: String(r.activation_id),
            phoneNumber: String(r.phone_number || ''),
            serviceCode: String(r.service_code || ''),
            countryId: String(r.country_id || ''),
            smsCode: r.sms_code ? String(r.sms_code) : null,
          }
        : kind === 'smm'
          ? {
              ...common(r),
              key: String(r.provider_order_id),
              providerOrderId: String(r.provider_order_id),
              serviceId: Number(r.service_id || 0),
              serviceName: String(r.service_name_en || ''),
              category: String(r.category_en || ''),
              link: String(r.link || ''),
              quantity: Number(r.quantity || 0),
              startCount: r.start_count ? String(r.start_count) : null,
              remains: r.remains ? String(r.remains) : null,
              refillAllowed: Boolean(Number(r.refill_allowed || 0)),
              cancelAllowed: Boolean(Number(r.cancel_allowed || 0)),
            }
          : {
              ...common(r),
              key: String(r.provider_order_id),
              providerOrderId: String(r.provider_order_id),
              productId: String(r.product_id || ''),
              productName: String(r.product_name || ''),
              quantity: Number(r.quantity || 1),
              deliveryType: String(r.delivery_type || ''),
              activationEmails: parseList(r.activation_emails),
              deliveredKeys: parseList(r.delivered_keys),
              activationInstructions: r.activation_instructions ? String(r.activation_instructions) : null,
            }
    );
    return { kind, orders: list, total, page, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
  }

  if (action === 'order_refund') {
    // Manual full refund of any order (e.g. provider failed silently). Idempotent per order.
    const kind = String(input?.kind || '');
    const key = String(input?.key || '').trim();
    if (!['numbers', 'smm', 'digital'].includes(kind) || !key) {
      throw new EndpointError('Invalid order.', { code: 'INVALID_INPUT' });
    }
    const row =
      kind === 'numbers'
        ? await getOrderByActivationId(key)
        : kind === 'smm'
          ? await getSmmOrderByProviderId(key)
          : await getDigitalOrderByProviderId(key);
    if (!row) throw new EndpointError('Order not found.', { code: 'NOT_FOUND' });
    if (row.refunded) throw new EndpointError('This order was already refunded.', { code: 'ALREADY_REFUNDED' });
    const res = await forceRefundOrder(kind, row, user.id);
    if (!res.refundedCents && !res.refundedPoints) {
      throw new EndpointError('Nothing to refund for this order.', { code: 'NOTHING_TO_REFUND' });
    }
    try {
      const lang = await getUserLang(row.userId);
      const amount = res.refundedCents
        ? formatMoneyCents(res.refundedCents)
        : t(lang, 'bot_points_amount', { n: res.refundedPoints });
      await api.sendMessage({
        chat_id: row.chatId || row.userId,
        text: t(lang, 'admin_order_refunded_notify', { amount, key }),
      });
    } catch (err) {
      console.warn('admin refund notify failed', { kind, key, err: String(err) });
    }
    return { ok: true, ...res };
  }

  if (action === 'order_set_status') {
    // Local status override (no provider call), e.g. to close an order the provider lost.
    const kind = String(input?.kind || '');
    const key = String(input?.key || '').trim();
    const status = String(input?.status || '').trim().slice(0, 40);
    const allowed = {
      numbers: ['OK', 'CANCEL', 'WAIT_CODE'],
      smm: ['Pending', 'In progress', 'Completed', 'Partial', 'Canceled'],
      digital: ['pending', 'completed', 'failed', 'canceled'],
    };
    if (!allowed[kind] || !key || !allowed[kind].includes(status)) {
      throw new EndpointError('Invalid status.', { code: 'INVALID_INPUT' });
    }
    const res =
      kind === 'numbers'
        ? await db.run(sql`UPDATE orders SET status = ${status} WHERE activation_id = ${key}`)
        : kind === 'smm'
          ? await db.run(sql`UPDATE smm_orders SET status = ${status} WHERE provider_order_id = ${key}`)
          : await db.run(sql`UPDATE digital_orders SET status = ${status} WHERE provider_order_id = ${key}`);
    if (!res || !res.rowsAffected) throw new EndpointError('Order not found.', { code: 'NOT_FOUND' });
    return { ok: true, status };
  }

  if (action === 'users') {
    const q = String(input?.q || '').trim().replace(/[^0-9]/g, '').slice(0, 20);
    const pageSize = Math.max(1, Math.min(50, Number(input?.pageSize) || 30));
    const page = Math.max(0, Math.floor(Number(input?.page) || 0));
    const where = q ? sql`WHERE CAST(w.user_id AS TEXT) LIKE ${`%${q}%`}` : sql`WHERE 1 = 1`;
    const countRow = await db.get(sql`SELECT COUNT(*) AS c FROM wallets w ${where}`);
    const total = Number(countRow?.c || 0);
    const rows = await db.all(
      sql`SELECT w.user_id, w.balance_cents, w.points_balance,
                 (SELECT COUNT(*) FROM orders o WHERE o.user_id = w.user_id)
                   + (SELECT COUNT(*) FROM smm_orders s WHERE s.user_id = w.user_id)
                   + (SELECT COUNT(*) FROM digital_orders d WHERE d.user_id = w.user_id) AS order_count,
                 (SELECT COUNT(*) FROM referrals r WHERE r.referrer_user_id = w.user_id) AS referral_count,
                 (SELECT role FROM allowed_users a WHERE a.tg_id = w.user_id LIMIT 1) AS access_role
          FROM wallets w ${where}
          ORDER BY w.balance_cents DESC, w.user_id DESC
          LIMIT ${pageSize} OFFSET ${page * pageSize}`
    );
    const list = (rows || []).map((w) => {
      const uid = Number(w.user_id);
      const role = uid === Number(user.id) || w.access_role === 'owner' ? 'owner' : 'user';
      return {
        id: uid,
        name: `Telegram #${uid}`,
        email: null,
        phone: String(uid),
        role,
        status: w.access_role === 'blocked' ? 'blocked' : 'active',
        balanceCents: Number(w.balance_cents || 0),
        pointsBalance: Number(w.points_balance || 0),
        orderCount: Number(w.order_count || 0),
        referralCount: Number(w.referral_count || 0),
      };
    });
    return { users: list, total, page, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
  }

  if (action === 'set_user_status') {
    const targetId = Number(input?.targetId ?? input?.id);
    const status = String(input?.status || '');
    if (!Number.isInteger(targetId) || targetId <= 0 || !['active', 'blocked'].includes(status)) {
      throw new EndpointError('Valid user and status (active|blocked) required.', { code: 'INVALID_INPUT' });
    }
    if (targetId === Number(user.id)) {
      throw new EndpointError('You cannot change your own status.', { code: 'INVALID_INPUT' });
    }
    if (status === 'blocked') await blockUser(targetId, 'Blocked from admin panel');
    else await unblockUser(targetId);
    return { ok: true, id: targetId, status };
  }

  if (action === 'adjust_user') {
    const targetId = Number(input?.targetId);
    const kind = String(input?.kind || '');
    const amount = Number(input?.amount);
    const note = String(input?.note || 'Admin adjustment').trim();
    if (!targetId || !Number.isFinite(amount) || amount <= 0) {
      throw new EndpointError('Valid user and positive amount required.', { code: 'INVALID_INPUT' });
    }
    if (kind === 'credit_usd') {
      return { ok: true, wallet: await creditWallet({ userId: targetId, amountCents: usdToCents(amount), type: 'admin_credit', note }) };
    }
    if (kind === 'debit_usd') {
      const r = await debitWalletAtomic({ userId: targetId, amountCents: usdToCents(amount), type: 'admin_debit', note });
      if (!r.ok) throw new EndpointError('Insufficient wallet balance.', { code: 'INSUFFICIENT_BALANCE' });
      return { ok: true, wallet: r.wallet };
    }
    if (kind === 'credit_points') {
      return { ok: true, wallet: await creditPoints({ userId: targetId, amountPoints: Math.round(amount), type: 'admin_credit', note }) };
    }
    if (kind === 'debit_points') {
      const r = await debitPointsAtomic({ userId: targetId, amountPoints: Math.round(amount), type: 'admin_debit', note });
      if (!r.ok) throw new EndpointError('Insufficient referral points.', { code: 'INSUFFICIENT_POINTS' });
      return { ok: true, wallet: r.wallet };
    }
    throw new EndpointError('Invalid adjustment kind.', { code: 'INVALID_INPUT' });
  }

  if (action === 'promos_list') {
    return { promos: await loadPromos() };
  }

  if (action === 'promos_create') {
    const list = await loadPromos();
    const code = String(input?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const rewardValue = Math.round(Number(input?.rewardValue || 0));
    if (code.length < 3 || rewardValue <= 0) throw new EndpointError('Valid code and positive reward required.', { code: 'INVALID_INPUT' });
    if (list.some((p) => p.code === code)) throw new EndpointError('Promo code already exists.', { code: 'DUPLICATE' });
    const next = {
      id: Date.now(),
      code,
      titleEn: String(input?.titleEn || `Gift Code ${code}`),
      titleFa: String(input?.titleFa || `کد هدیه ${code}`),
      rewardType: input?.rewardType === 'wallet' ? 'wallet' : 'points',
      rewardValue,
      maxUses: Math.max(1, Math.round(Number(input?.maxUses || 100))),
      usedCount: 0,
      featured: Boolean(input?.featured),
      active: true,
    };
    await savePromos([next, ...list]);
    return { ok: true, id: next.id, code };
  }

  if (action === 'promos_patch') {
    const id = Number(input?.id);
    const list = await loadPromos();
    const next = list.map((p) =>
      p.id === id
        ? {
            ...p,
            ...(input?.active !== undefined ? { active: Boolean(input.active) } : {}),
            ...(input?.featured !== undefined ? { featured: Boolean(input.featured) } : {}),
          }
        : p
    );
    await savePromos(next);
    return { ok: true };
  }

  if (action === 'promos_delete') {
    const id = Number(input?.id);
    const list = await loadPromos();
    await savePromos(list.filter((p) => p.id !== id));
    return { ok: true };
  }

  if (action === 'settings_get') {
    const [vnM, smmM, digM, afn, pts, addrs, apiCfg, prosmmKey, prodsellerKey, hesabpayKey] = await Promise.all([
      getMarkupPercent(),
      getSmmMarkupPercent(),
      getDigitalMarkupPercent(),
      getAfnPerUsd(),
      getPointsPerUsd(),
      getPaymentAddresses(),
      getApiConfig(),
      getProSmmApiKey(),
      getProdSellerApiKey(),
      getHesabPayApiKey(),
    ]);
    return {
      markupPercent: vnM,
      smmMarkupPercent: smmM,
      digitalMarkupPercent: digM,
      afnPerUsd: afn,
      pointsPerUsd: pts,
      binanceUid: addrs.binance || '',
      usdtBep20: addrs.usdt_bep20 || '',
      usdcBep20: addrs.usdc_bep20 || '',
      hasProviderApiKey: Boolean(apiCfg.apiKey),
      hasProsmmApiKey: Boolean(prosmmKey),
      hasProdsellerApiKey: Boolean(prodsellerKey),
      hasHesabpayApiKey: Boolean(hesabpayKey),
    };
  }

  if (action === 'settings_save') {
    // Validate everything first so a bad field never leaves settings half-saved.
    const v = {};
    if (input?.markupPercent !== undefined) v.markupPercent = validatePercent('Number markup', input.markupPercent);
    if (input?.smmMarkupPercent !== undefined) v.smmMarkupPercent = validatePercent('SMM markup', input.smmMarkupPercent);
    if (input?.digitalMarkupPercent !== undefined) v.digitalMarkupPercent = validatePercent('Digital markup', input.digitalMarkupPercent);
    if (input?.afnPerUsd !== undefined) v.afnPerUsd = validatePositive('AFN rate', input.afnPerUsd);
    if (input?.pointsPerUsd !== undefined) v.pointsPerUsd = validatePositive('Points rate', input.pointsPerUsd);
    if (input?.binanceUid !== undefined) v.binanceUid = validatePaymentAddress('binance', input.binanceUid);
    if (input?.usdtBep20 !== undefined) v.usdtBep20 = validatePaymentAddress('usdt_bep20', input.usdtBep20);
    if (input?.usdcBep20 !== undefined) v.usdcBep20 = validatePaymentAddress('usdc_bep20', input.usdcBep20);

    if (v.markupPercent !== undefined) await setMarkupPercent(v.markupPercent);
    if (v.smmMarkupPercent !== undefined) await setSmmMarkupPercent(v.smmMarkupPercent);
    if (v.digitalMarkupPercent !== undefined) await setDigitalMarkupPercent(v.digitalMarkupPercent);
    if (v.afnPerUsd !== undefined) await setAfnPerUsd(v.afnPerUsd);
    if (v.pointsPerUsd !== undefined) await setPointsPerUsd(v.pointsPerUsd);
    if (v.binanceUid !== undefined) await setPaymentAddress('binance', v.binanceUid);
    if (v.usdtBep20 !== undefined) await setPaymentAddress('usdt_bep20', v.usdtBep20);
    if (v.usdcBep20 !== undefined) await setPaymentAddress('usdc_bep20', v.usdcBep20);
    if (input?.providerApiKey) await setSetting('provider_api_key', String(input.providerApiKey).trim());
    if (input?.prosmmApiKey) await setProSmmApiKey(String(input.prosmmApiKey).trim());
    if (input?.prodsellerApiKey) await setProdSellerApiKey(String(input.prodsellerApiKey).trim());
    if (input?.hesabpayApiKey) await setHesabPayApiKey(String(input.hesabpayApiKey).trim());
    return { ok: true };
  }

  if (action === 'sync_smm') {
    const res = await syncSmmCatalog({ force: true });
    if (!res.ok) throw new EndpointError(res.error || 'Sync failed', { code: 'SYNC_ERROR' });
    return res;
  }

  if (action === 'broadcast') {
    const titleEn = String(input?.titleEn || '').trim();
    const titleFa = String(input?.titleFa || titleEn).trim();
    const bodyEn = String(input?.bodyEn || '').trim();
    const bodyFa = String(input?.bodyFa || bodyEn).trim();
    if (!titleEn || !bodyEn) throw new EndpointError('Title and message are required.', { code: 'INVALID_INPUT' });

    const nowSec = Math.floor(Date.now() / 1000);
    const rawList = await getSetting('tg_broadcasts');
    let existing = [];
    try {
      const parsed = rawList ? JSON.parse(rawList) : [];
      if (Array.isArray(parsed)) existing = parsed;
    } catch {}

    const item = { id: Date.now(), titleEn, titleFa, bodyEn, bodyFa, kind: 'info', createdAt: nowSec };
    await setSetting('tg_broadcasts', JSON.stringify([item, ...existing].slice(0, 20)));

    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    // One query for all recipients (excluding blocked users) and one for all saved languages.
    const walletRows = await db.all(
      sql`SELECT w.user_id FROM wallets w
          WHERE NOT EXISTS (SELECT 1 FROM allowed_users a WHERE a.tg_id = w.user_id AND a.role = 'blocked')`
    );
    const userIds = Array.from(new Set((walletRows || []).map((r) => Number(r.user_id)).filter(Boolean)));
    const langRows = await db.all(
      sql`SELECT key, value FROM settings WHERE key >= 'user_lang:' AND key < 'user_lang;'`
    );
    const langByUser = new Map(
      (langRows || []).map((r) => [Number(String(r.key).slice('user_lang:'.length)), String(r.value)])
    );

    let sent = 0;
    // Telegram allows ~30 messages/second for broadcasts: 25 per batch, ~1s apart.
    const BATCH = 25;
    for (let i = 0; i < userIds.length; i += BATCH) {
      if (i > 0) await sleep(1100);
      const chunk = userIds.slice(i, i + BATCH);
      const settled = await Promise.allSettled(
        chunk.map(async (uid) => {
          // Broadcast content is authored in fa/en only; buttons follow the user's own language.
          const userLang = langByUser.get(uid) || 'en';
          const uLang = userLang === 'fa' ? 'fa' : 'en';
          const tTitle = uLang === 'fa' ? titleFa : titleEn;
          const tBody = uLang === 'fa' ? bodyFa : bodyEn;
          await api.sendMessage({
            chat_id: uid,
            text: `🔔 <b>${esc(tTitle)}</b>\n\n${esc(tBody)}`,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
            reply_markup: {
              inline_keyboard: [
                [{ text: t(userLang, 'bot_btn_open_panel'), web_app: { url: MINI_APP_URL } }],
                [{ text: t(userLang, 'admin_btn_bot_menu'), callback_data: 'menu:main' }],
              ],
            },
          });
          return true;
        })
      );
      for (const r of settled) {
        if (r.status === 'fulfilled' && r.value) sent += 1;
      }
    }

    return { ok: true, sent, totalUsers: userIds.length };
  }

  throw new EndpointError(`Unknown admin action: ${action}`, { code: 'INVALID_ACTION' });
}

