import { api, db, EndpointError } from 'sdk';
import { desc, eq, sql } from 'sdk/db';
import { depositRequests, orders, smmOrders, digitalOrders, wallets, smmServices } from '../schema.js';
import {
  checkAccess,
  getSetting,
  setSetting,
  getUserLang,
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
} from '../lib/store.js';
import { createProviderClient } from '../lib/provider.js';
import { createProSmmClient, syncSmmCatalog } from '../lib/prosmm.js';
import { createProdSellerClient } from '../lib/prodseller.js';
import { MINI_APP_URL } from '../lib/ui.js';

async function loadPromos() {
  const raw = await getSetting('tg_promo_codes');
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

async function savePromos(list) {
  await setSetting('tg_promo_codes', JSON.stringify(list));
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
        digitalOrders: 0,
        totalOrders: Number(stats.totalOrders || 0) + Number(stats.smmOrdersCount || 0),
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
    const ok = await resolveDepositRequest(id, decision);
    if (!ok) throw new EndpointError('Deposit already resolved.', { code: 'ALREADY_RESOLVED' });
    if (decision === 'approved') {
      await creditWallet({ userId: dep.userId, amountCents: dep.amountCents, type: 'deposit', referenceId: `dep:${id}`, note: `Approved #${id}` });
    }
    return { ok: true, status: decision };
  }

  if (action === 'orders') {
    const [vnRows, smmRows, digRows] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.id)).limit(30).all().catch(() => []),
      db.select().from(smmOrders).orderBy(desc(smmOrders.id)).limit(30).all().catch(() => []),
      db.select().from(digitalOrders).orderBy(desc(digitalOrders.id)).limit(30).all().catch(() => []),
    ]);
    return {
      numbers: vnRows.map((o) => ({
        id: o.id,
        phoneNumber: o.phoneNumber,
        serviceCode: o.serviceCode,
        userName: `TG #${o.userId}`,
        status: o.status,
      })),
      smm: smmRows.map((s) => ({
        id: s.id,
        providerOrderId: s.providerOrderId,
        quantity: s.quantity,
        userName: `TG #${s.userId}`,
        status: s.status,
      })),
      digital: digRows.map((d) => ({
        id: d.id,
        providerOrderId: d.providerOrderId,
        productName: d.productName,
        quantity: d.quantity,
        userName: `TG #${d.userId}`,
        status: d.status,
      })),
    };
  }

  if (action === 'users') {
    const q = String(input?.q || '').trim().toLowerCase();
    const rows = await db.select().from(wallets).orderBy(desc(wallets.balanceCents)).limit(60).all();
    const list = rows
      .filter((w) => !q || String(w.userId).includes(q))
      .map((w) => ({
        id: w.userId,
        name: `Telegram #${w.userId}`,
        email: null,
        phone: String(w.userId),
        role: w.userId === user.id ? 'owner' : 'user',
        status: 'active',
        balanceCents: w.balanceCents || 0,
        pointsBalance: w.pointsBalance || 0,
        orderCount: 0,
        referralCount: 0,
      }));
    return { users: list, total: list.length, page: 0, totalPages: 1 };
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
    if (input?.markupPercent !== undefined) await setMarkupPercent(Number(input.markupPercent));
    if (input?.smmMarkupPercent !== undefined) await setSmmMarkupPercent(Number(input.smmMarkupPercent));
    if (input?.digitalMarkupPercent !== undefined) await setDigitalMarkupPercent(Number(input.digitalMarkupPercent));
    if (input?.afnPerUsd !== undefined) await setAfnPerUsd(Number(input.afnPerUsd));
    if (input?.pointsPerUsd !== undefined) await setPointsPerUsd(Number(input.pointsPerUsd));
    if (input?.binanceUid !== undefined) await setPaymentAddress('binance', String(input.binanceUid).trim());
    if (input?.usdtBep20 !== undefined) await setPaymentAddress('usdt_bep20', String(input.usdtBep20).trim());
    if (input?.usdcBep20 !== undefined) await setPaymentAddress('usdc_bep20', String(input.usdcBep20).trim());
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
    const walletRows = await db.select({ userId: wallets.userId }).from(wallets).all();
    const userIds = Array.from(new Set(walletRows.map((r) => Number(r.userId)).filter(Boolean)));

    let sent = 0;
    const BATCH = 15;
    for (let i = 0; i < userIds.length; i += BATCH) {
      const chunk = userIds.slice(i, i + BATCH);
      const settled = await Promise.allSettled(
        chunk.map(async (uid) => {
          const uLang = await getUserLang(uid).catch(() => 'fa');
          const tTitle = uLang === 'fa' ? titleFa : titleEn;
          const tBody = uLang === 'fa' ? bodyFa : bodyEn;
          await api.sendMessage({
            chat_id: uid,
            text: `🔔 <b>${esc(tTitle)}</b>\n\n${esc(tBody)}`,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
            reply_markup: {
              inline_keyboard: [
                [{ text: uLang === 'fa' ? '🚀 باز کردن پنل یک‌تپ' : '🚀 Open YekTap Panel', web_app: { url: MINI_APP_URL } }],
                [{ text: uLang === 'fa' ? '🏠 منوی اصلی ربات' : '🏠 Bot Main Menu', callback_data: 'menu:main' }],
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

