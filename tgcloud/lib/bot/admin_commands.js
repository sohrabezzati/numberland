/**
 * Owner-only bot administration commands (/stats, /addbalance, /setpay, /setmarkup, /block, …).
 * Moved out of handlers/message.js. Every command re-checks `access.isOwner` itself.
 *
 * Returns NOT_HANDLED when `command` is not an admin command; any other return value means the
 * update was fully handled.
 */
import { api } from 'sdk';
import { usdToCents, centsToUsdString, blockUser, unblockUser, listBlockedUsers, getMarkupPercent, setMarkupPercent, getStarsPerUsd, setStarsPerUsd, getPayInfo, setPayInfo, getPaymentAddresses, setPaymentAddress, setBinanceApiCredentials, getAfnPerUsd, setAfnPerUsd, setProSmmApiKey, getSmmMarkupPercent, setSmmMarkupPercent, setProdSellerApiKey, setDigitalMarkupPercent, getWallet, creditWallet, debitWalletAtomic, creditPoints, debitPointsAtomic, getReferralRewardPoints, setReferralRewardPoints, getReferralWelcomePoints, setReferralWelcomePoints, getPointsPerUsd, setPointsPerUsd, setServicePointsOverride, clearServicePointsOverride, listServicePointsOverrides, claimPaymentReceipt, releasePaymentReceipt, paymentReceiptKey, findStarsCredit, getUserLang, getSetting, setSetting } from '../store.js';
import { findService } from '../catalog.js';
import { escapeHtml, sendHtml, buildMainMenuKeyboard } from '../ui.js';
import { t } from '../i18n.js';
import { runPlatformStatsAction, runAdminUsersAction } from '../actions.js';
import { syncBotCommands } from '../commands.js';
import { createProSmmClient, syncSmmCatalog } from '../prosmm.js';
import { createProdSellerClient } from '../prodseller.js';
import { ensureCatalogFresh } from '../catalog_pull.js';

export const NOT_HANDLED = Symbol('not_handled');

export async function handleAdminCommand({ message, chatId, userId, rawText, args, command, access, lang }) {
  // ==========================================
  // Owner-Only Administration Commands
  // ==========================================

  if (command === '/stats') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const wallet = await getWallet(userId);
    await runPlatformStatsAction(chatId, null, lang, wallet.balanceCents);
    return;
  }

  if (command === '/users') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const page = Math.max(0, (Number(args[0]) || 1) - 1);
    await runAdminUsersAction(chatId, page, null, lang);
    return;
  }

  if (command === '/addbalance') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const targetId = Number(args[0]);
    const amountUsd = Number(args[1]);
    if (!targetId || Number.isNaN(targetId) || !Number.isFinite(amountUsd) || amountUsd <= 0) {
      await sendHtml(chatId, t(lang, 'admin_usage', { usage: '<code>/addbalance &lt;user_id&gt; &lt;amount_usd&gt; [note]</code>' }));
      return;
    }
    const amountCents = usdToCents(amountUsd);
    const note = args.slice(2).join(' ') || 'Admin credit';
    const wallet = await creditWallet({
      userId: targetId,
      amountCents,
      type: 'admin_credit',
      note,
    });
    await sendHtml(
      chatId,
      t(lang, 'admin_credited', {
        amt: escapeHtml(centsToUsdString(amountCents)),
        id: targetId,
        bal: escapeHtml(centsToUsdString(wallet.balanceCents)),
      })
    );
    if (targetId !== userId) {
      try {
        const targetLang = await getUserLang(targetId);
        await sendHtml(
          targetId,
          t(targetLang, 'admin_user_wallet_credited', {
            amt: escapeHtml(centsToUsdString(amountCents)),
            note: escapeHtml(note),
            bal: escapeHtml(centsToUsdString(wallet.balanceCents)),
          })
        );
      } catch {
        // User may not have started chat yet
      }
    }
    return;
  }

  if (command === '/deductbalance') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const targetId = Number(args[0]);
    const amountUsd = Number(args[1]);
    if (!targetId || Number.isNaN(targetId) || !Number.isFinite(amountUsd) || amountUsd <= 0) {
      await sendHtml(chatId, t(lang, 'admin_usage', { usage: '<code>/deductbalance &lt;user_id&gt; &lt;amount_usd&gt; [note]</code>' }));
      return;
    }
    const amountCents = usdToCents(amountUsd);
    const note = args.slice(2).join(' ') || 'Admin debit';
    const res = await debitWalletAtomic({
      userId: targetId,
      amountCents,
      type: 'admin_debit',
      note,
    });
    if (!res.ok) {
      await sendHtml(
        chatId,
        t(lang, 'admin_debit_insufficient', {
          id: targetId,
          bal: escapeHtml(centsToUsdString(res.wallet?.balanceCents || 0)),
          amt: escapeHtml(centsToUsdString(amountCents)),
        })
      );
      return;
    }
    await sendHtml(
      chatId,
      t(lang, 'admin_deducted', {
        amt: escapeHtml(centsToUsdString(amountCents)),
        id: targetId,
        bal: escapeHtml(centsToUsdString(res.wallet.balanceCents)),
      })
    );
    return;
  }

  if (command === '/setpay') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const [method, ...rest] = args;
    const addr = rest.join(' ').trim();
    if (!method || !addr) {
      await sendHtml(chatId, t(lang, 'admin_setpay_help'));
      return;
    }
    try {
      await setPaymentAddress(method, addr);
      await sendHtml(
        chatId,
        t(lang, 'admin_setpay_saved', { method: escapeHtml(method.toUpperCase()), addr: escapeHtml(addr) })
      );
    } catch (err) {
      await sendHtml(chatId, `⚠️ ${escapeHtml(err.message)}`);
    }
    return;
  }

  if (command === '/setbinanceapi') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const [bKey, bSecret] = args;
    if (!bKey || !bSecret) {
      await sendHtml(chatId, t(lang, 'admin_binance_help'));
      return;
    }
    try {
      await api.deleteMessage({ chat_id: chatId, message_id: message.message_id });
    } catch {}
    await setBinanceApiCredentials(bKey, bSecret);
    await sendHtml(chatId, t(lang, 'admin_binance_saved'));
    return;
  }

  if (command === '/synccommands') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const res = await syncBotCommands();
    await sendHtml(
      chatId,
      t(lang, 'admin_sync_done', { n: res.userCommandCount }) +
        (res.ownerSynced ? `\n${t(lang, 'admin_sync_owner_line')}` : '')
    );
    return;
  }

  if (command === '/payconfig') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const a = await getPaymentAddresses();
    const rate = await getStarsPerUsd();
    await sendHtml(
      chatId,
      [
        t(lang, 'admin_payconfig_title'),
        '',
        t(lang, 'admin_payconfig_stars', { rate }),
        `🟡 <b>Binance Pay UID:</b> ${a.binance ? `<code>${escapeHtml(a.binance)}</code>` : t(lang, 'admin_not_set')} ${t(lang, a.binanceApiKey ? 'admin_mode_auto' : 'admin_mode_review')}`,
        `🟢 <b>USDT (BEP20):</b> ${a.usdt_bep20 ? `<code>${escapeHtml(a.usdt_bep20)}</code>` : t(lang, 'admin_not_set')} ${t(lang, 'admin_mode_auto')}`,
        `🔵 <b>USDC (BEP20):</b> ${a.usdc_bep20 ? `<code>${escapeHtml(a.usdc_bep20)}</code>` : t(lang, 'admin_not_set')} ${t(lang, 'admin_mode_auto')}`,
      ].join('\n')
    );
    return;
  }

  // Official Telegram Stars Refund (required for Telegram Bot Payments compliance)
  if (command === '/refundstar') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const targetUserId = Number(args[0]);
    const chargeId = args[1]?.trim();
    if (!targetUserId || Number.isNaN(targetUserId) || !chargeId) {
      await sendHtml(
        chatId,
        t(lang, 'admin_usage', { usage: '<code>/refundstar &lt;user_id&gt; &lt;telegram_payment_charge_id&gt;</code>' })
      );
      return;
    }
    // The Stars were converted into wallet credit — take that credit back before refunding,
    // otherwise the user keeps both the Stars and the balance.
    const credit = await findStarsCredit(chargeId);
    if (!credit || credit.userId !== targetUserId || credit.amountCents <= 0) {
      await sendHtml(chatId, t(lang, 'admin_refund_no_credit'));
      return;
    }
    const locked = await claimPaymentReceipt({
      provider: 'stars_refund',
      externalId: chargeId,
      userId: targetUserId,
      amountCents: credit.amountCents,
    });
    if (!locked) {
      await sendHtml(chatId, t(lang, 'admin_refund_already'));
      return;
    }
    const clawback = await debitWalletAtomic({
      userId: targetUserId,
      amountCents: credit.amountCents,
      type: 'admin_debit',
      referenceId: paymentReceiptKey('stars_refund', chargeId),
      note: 'Telegram Stars refund',
    });
    if (!clawback.ok) {
      await releasePaymentReceipt('stars_refund', chargeId);
      await sendHtml(
        chatId,
        t(lang, 'admin_refund_spent', { amt: escapeHtml(centsToUsdString(credit.amountCents)) })
      );
      return;
    }
    try {
      await api.refundStarPayment({
        user_id: targetUserId,
        telegram_payment_charge_id: chargeId,
      });
      await sendHtml(
        chatId,
        t(lang, 'admin_refund_done', {
          id: targetUserId,
          charge: escapeHtml(chargeId),
          amt: escapeHtml(centsToUsdString(credit.amountCents)),
        })
      );
    } catch (err) {
      // Telegram refused — give the wallet credit back and unlock.
      await creditWallet({
        userId: targetUserId,
        amountCents: credit.amountCents,
        type: 'refund',
        referenceId: paymentReceiptKey('stars_refund', chargeId),
        note: 'Stars refund failed — wallet credit restored',
      });
      await releasePaymentReceipt('stars_refund', chargeId);
      await sendHtml(chatId, t(lang, 'admin_refund_failed', { err: escapeHtml(err.description || err.message) }));
    }
    return;
  }

  if (command === '/setpayinfo') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const info = rawText.replace(/^\/setpayinfo(?:@\S+)?\s*/i, '').trim();
    if (!info) {
      const current = await getPayInfo();
      await sendHtml(
        chatId,
        [
          t(lang, 'admin_payinfo_current'),
          current ? escapeHtml(current) : t(lang, 'admin_not_configured'),
          '',
          t(lang, 'admin_payinfo_hint'),
        ].join('\n')
      );
      return;
    }
    await setPayInfo(info);
    await sendHtml(
      chatId,
      t(lang, 'admin_payinfo_saved', { info: escapeHtml(info) })
    );
    return;
  }

  if (command === '/setstarsrate') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    if (!args[0]) {
      const current = await getStarsPerUsd();
      await sendHtml(
        chatId,
        t(lang, 'admin_stars_rate_current', { rate: current })
      );
      return;
    }
    const rate = Number(args[0]);
    if (!Number.isFinite(rate) || rate < 1 || rate > 10000) {
      await sendHtml(chatId, t(lang, 'admin_stars_rate_invalid'));
      return;
    }
    await setStarsPerUsd(rate);
    await sendHtml(chatId, t(lang, 'admin_stars_rate_saved', { rate: Math.round(rate) }));
    return;
  }

  if (command === '/setdigitalkey') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const newKey = args[0]?.trim();
    if (!newKey) {
      await sendHtml(chatId, t(lang, 'admin_usage', { usage: '<code>/setdigitalkey psk_YOUR_PRODSELLER_KEY</code>' }));
      return;
    }
    try {
      await api.deleteMessage({ chat_id: chatId, message_id: message.message_id });
    } catch {}
    try {
      const bal = await createProdSellerClient(newKey).getBalance();
      if (!bal.ok) {
        await sendHtml(chatId, t(lang, 'admin_prodseller_rejected', { err: escapeHtml(bal.error) }));
        return;
      }
      await setProdSellerApiKey(newKey);
      const list = await createProdSellerClient(newKey).listProducts(true);
      await sendHtml(
        chatId,
        [
          t(lang, 'admin_prodseller_saved'),
          t(lang, 'admin_balance_tier_line', { bal: bal.balance.toFixed(2), tier: escapeHtml(bal.membership || 'standard') }),
          t(lang, 'admin_live_products_line', { n: list.ok ? list.products.length : 0 }),
          '',
          t(lang, 'admin_key_deleted_note'),
        ].join('\n')
      );
    } catch (err) {
      await sendHtml(chatId, t(lang, 'admin_prodseller_error', { err: escapeHtml(err.message) }));
    }
    return;
  }

  if (command === '/setdigitalmarkup') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const pct = Number(args[0]);
    if (!Number.isFinite(pct) || pct < 0 || pct > 500) {
      await sendHtml(chatId, t(lang, 'admin_usage', { usage: '<code>/setdigitalmarkup 25</code>' }));
      return;
    }
    await setDigitalMarkupPercent(pct);
    await sendHtml(chatId, t(lang, 'admin_digital_markup_saved', { pct }));
    return;
  }

  if (command === '/setcatalogsource') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const url = String(args[0] || '').trim().replace(/\/+$/, '');
    const token = String(args[1] || '').trim();
    if (!/^https:\/\//.test(url) || token.length < 16) {
      await sendHtml(chatId, t(lang, 'admin_usage', { usage: '<code>/setcatalogsource https://your-server.example EXPORT_TOKEN</code>' }));
      return;
    }
    try {
      await api.deleteMessage({ chat_id: chatId, message_id: message.message_id });
    } catch {}
    const prev = { url: await getSetting('catalog_source_url'), token: await getSetting('catalog_source_token') };
    await setSetting('catalog_source_url', url);
    await setSetting('catalog_source_token', token);
    await setSetting('catalog_cursor', '0:0');
    const res = await ensureCatalogFresh({ force: true });
    if (!res.ok) {
      // Keep the previous working source rather than a broken one.
      await setSetting('catalog_source_url', prev.url || '');
      await setSetting('catalog_source_token', prev.token || '');
      await sendHtml(chatId, t(lang, 'admin_catalog_source_failed', { err: escapeHtml(String(res.reason || 'unknown')) }));
      return;
    }
    await sendHtml(chatId, [t(lang, 'admin_catalog_source_saved', { n: Number(res.pulled || 0) }), '', t(lang, 'admin_key_deleted_note')].join('\n'));
    return;
  }

  if (command === '/setsmmkey') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const newKey = args[0]?.trim();
    if (!newKey) {
      await sendHtml(chatId, t(lang, 'admin_usage', { usage: '<code>/setsmmkey YOUR_PROSMM_API_KEY</code>' }));
      return;
    }
    try {
      await api.deleteMessage({ chat_id: chatId, message_id: message.message_id });
    } catch {}
    try {
      const bal = await createProSmmClient(newKey).getBalance();
      if (!bal.ok) {
        await sendHtml(chatId, t(lang, 'admin_prosmm_rejected', { err: escapeHtml(bal.error) }));
        return;
      }
      await setProSmmApiKey(newKey);
      const syncRes = await syncSmmCatalog({ force: true });
      await sendHtml(
        chatId,
        [
          t(lang, 'admin_prosmm_saved'),
          t(lang, 'admin_prosmm_balance_line', { bal: escapeHtml(bal.balance), cur: escapeHtml(bal.currency) }),
          t(lang, 'admin_catalog_synced_line', { n: syncRes.count }),
          '',
          t(lang, 'admin_key_deleted_note'),
        ].join('\n')
      );
    } catch (err) {
      await sendHtml(chatId, t(lang, 'admin_prosmm_error', { err: escapeHtml(err.message) }));
    }
    return;
  }

  if (command === '/setsmmmarkup') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    if (!args[0]) {
      const current = await getSmmMarkupPercent();
      await sendHtml(
        chatId,
        t(lang, 'admin_smm_markup_current', { pct: current })
      );
      return;
    }
    const pct = Number(args[0]);
    if (!Number.isFinite(pct) || pct < 0 || pct > 500) {
      await sendHtml(chatId, t(lang, 'admin_pct_invalid'));
      return;
    }
    await setSmmMarkupPercent(pct);
    await sendHtml(chatId, t(lang, 'admin_smm_markup_saved', { pct }));
    return;
  }

  if (command === '/syncsmm') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    await sendHtml(chatId, t(lang, 'admin_sync_smm_progress'));
    const res = await syncSmmCatalog({ force: true });
    if (res.ok) {
      await sendHtml(
        chatId,
        t(lang, 'admin_sync_smm_done', { n: res.count, fa: res.faCount || 0 })
      );
    } else {
      await sendHtml(chatId, t(lang, 'admin_sync_failed', { err: escapeHtml(res.error || t(lang, 'admin_unknown_error')) }));
    }
    return;
  }

  if (command === '/setafgrate') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    if (!args[0]) {
      const current = await getAfnPerUsd();
      await sendHtml(
        chatId,
        t(lang, 'admin_afg_current', { rate: current })
      );
      return;
    }
    const rate = Number(args[0]);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 10000) {
      await sendHtml(chatId, t(lang, 'admin_afg_invalid'));
      return;
    }
    await setAfnPerUsd(rate);
    await sendHtml(chatId, t(lang, 'admin_afg_saved', { rate }));
    return;
  }

  if (command === '/setmarkup') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    if (!args[0]) {
      const current = await getMarkupPercent();
      await sendHtml(
        chatId,
        t(lang, 'admin_markup_current', { pct: current })
      );
      return;
    }
    const pct = Number(args[0]);
    if (!Number.isFinite(pct) || pct < 0 || pct > 500) {
      await sendHtml(chatId, t(lang, 'admin_pct_invalid'));
      return;
    }
    await setMarkupPercent(pct);
    await sendHtml(
      chatId,
      t(lang, 'admin_markup_saved', { pct }),
      buildMainMenuKeyboard(true, null, lang)
    );
    return;
  }

  if (command === '/setrefpoints') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    if (!args[0]) {
      const current = await getReferralRewardPoints();
      await sendHtml(
        chatId,
        t(lang, 'admin_refpoints_current', { pts: current })
      );
      return;
    }
    const pts = Math.round(Number(args[0]));
    if (!Number.isFinite(pts) || pts < 0 || pts > 100000) {
      await sendHtml(chatId, t(lang, 'admin_points_invalid', { ex: '10' }));
      return;
    }
    await setReferralRewardPoints(pts);
    await sendHtml(chatId, t(lang, 'admin_refpoints_saved', { pts }));
    return;
  }

  if (command === '/setrefbonus') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    if (!args[0]) {
      const current = await getReferralWelcomePoints();
      await sendHtml(
        chatId,
        t(lang, 'admin_refbonus_current', { pts: current })
      );
      return;
    }
    const pts = Math.round(Number(args[0]));
    if (!Number.isFinite(pts) || pts < 0 || pts > 100000) {
      await sendHtml(chatId, t(lang, 'admin_points_invalid', { ex: '5' }));
      return;
    }
    await setReferralWelcomePoints(pts);
    await sendHtml(chatId, t(lang, 'admin_refbonus_saved', { pts }));
    return;
  }

  if (command === '/setpointsrate') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    if (!args[0]) {
      const current = await getPointsPerUsd();
      await sendHtml(
        chatId,
        t(lang, 'admin_pointsrate_current', { rate: current })
      );
      return;
    }
    const rate = Math.round(Number(args[0]));
    if (!Number.isFinite(rate) || rate < 1 || rate > 100000) {
      await sendHtml(chatId, t(lang, 'admin_pointsrate_invalid'));
      return;
    }
    await setPointsPerUsd(rate);
    await sendHtml(chatId, t(lang, 'admin_pointsrate_saved', { rate }));
    return;
  }

  if (command === '/setservicepoints') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const svcCode = String(args[0] || '').trim().toLowerCase();
    const rawVal = String(args[1] || '').trim().toLowerCase();
    if (!svcCode || !rawVal) {
      await sendHtml(chatId, t(lang, 'admin_svcpoints_help'));
      return;
    }
    const known = findService(svcCode);
    const label = known ? `${known.name} (${known.code})` : svcCode;
    if (rawVal === 'clear' || rawVal === 'reset' || rawVal === '0') {
      await clearServicePointsOverride(svcCode);
      await sendHtml(chatId, t(lang, 'admin_svcpoints_cleared', { label: escapeHtml(label) }));
      return;
    }
    const pts = Math.round(Number(rawVal));
    if (!Number.isFinite(pts) || pts <= 0 || pts > 1000000) {
      await sendHtml(chatId, t(lang, 'admin_svcpoints_invalid'));
      return;
    }
    await setServicePointsOverride(svcCode, pts);
    await sendHtml(chatId, t(lang, 'admin_svcpoints_saved', { label: escapeHtml(label), pts }));
    return;
  }

  if (command === '/servicepoints') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const [rate, reward, welcome, overrides] = await Promise.all([
      getPointsPerUsd(),
      getReferralRewardPoints(),
      getReferralWelcomePoints(),
      listServicePointsOverrides(),
    ]);
    const entries = Object.entries(overrides);
    const overrideLines = entries.length
      ? entries.map(([code, pts]) => {
          const s = findService(code);
          return t(lang, 'admin_points_override_line', { name: escapeHtml(s ? s.name : code), code: escapeHtml(code), pts });
        })
      : [t(lang, 'admin_points_no_overrides')];
    await sendHtml(
      chatId,
      [
        t(lang, 'admin_points_cfg_title'),
        '',
        '<blockquote>' +
          [
            t(lang, 'admin_points_cfg_reward', { pts: reward }),
            t(lang, 'admin_points_cfg_bonus', { pts: welcome }),
            t(lang, 'admin_points_cfg_rate', { rate }),
          ].join('\n') +
          '</blockquote>',
        '',
        t(lang, 'admin_points_overrides_hdr'),
        ...overrideLines,
      ].join('\n')
    );
    return;
  }

  if (command === '/addpoints' || command === '/deductpoints') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const targetId = Number(args[0]);
    const pts = Math.round(Number(args[1]));
    const note = args.slice(2).join(' ').trim() || (command === '/addpoints' ? 'Admin points credit' : 'Admin points debit');
    if (!targetId || !Number.isFinite(pts) || pts <= 0) {
      await sendHtml(chatId, t(lang, 'admin_usage', { usage: `<code>${command} &lt;user_id&gt; &lt;points&gt; [note]</code>` }));
      return;
    }
    if (command === '/addpoints') {
      const w = await creditPoints({
        userId: targetId,
        amountPoints: pts,
        type: 'admin_credit',
        note,
      });
      await sendHtml(
        chatId,
        t(lang, 'admin_points_credited', { id: targetId, pts, bal: Number(w?.pointsBalance || 0) })
      );
    } else {
      const res = await debitPointsAtomic({
        userId: targetId,
        amountPoints: pts,
        type: 'admin_debit',
        note,
      });
      if (!res.ok) {
        await sendHtml(
          chatId,
          t(lang, 'admin_points_insufficient', { id: targetId, bal: Number(res.wallet?.pointsBalance || 0) })
        );
        return;
      }
      await sendHtml(
        chatId,
        t(lang, 'admin_points_deducted', { id: targetId, pts, bal: Number(res.wallet?.pointsBalance || 0) })
      );
    }
    return;
  }

  if (command === '/block') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const targetId = Number(args[0]);
    if (!targetId || Number.isNaN(targetId)) {
      await sendHtml(chatId, t(lang, 'admin_usage', { usage: '<code>/block &lt;telegram_user_id&gt; [reason]</code>' }));
      return;
    }
    if (targetId === userId) {
      await sendHtml(chatId, t(lang, 'admin_block_self'));
      return;
    }
    const reason = args.slice(1).join(' ') || 'Blocked by owner';
    await blockUser(targetId, reason);
    await sendHtml(
      chatId,
      t(lang, 'admin_blocked', { id: targetId, reason: escapeHtml(reason) })
    );
    return;
  }

  if (command === '/unblock') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const targetId = Number(args[0]);
    if (!targetId || Number.isNaN(targetId)) {
      await sendHtml(chatId, t(lang, 'admin_usage', { usage: '<code>/unblock &lt;telegram_user_id&gt;</code>' }));
      return;
    }
    await unblockUser(targetId);
    await sendHtml(chatId, t(lang, 'admin_unblocked', { id: targetId }));
    return;
  }

  if (command === '/blocked') {
    if (!access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }
    const users = await listBlockedUsers();
    if (users.length === 0) {
      await sendHtml(chatId, t(lang, 'admin_no_blocked'), buildMainMenuKeyboard(true, null, lang));
      return;
    }
    const lines = users.map(
      (u) => `• <code>${u.tgId}</code> — <b>${escapeHtml(u.label || 'Blocked')}</b>`
    );
    await sendHtml(
      chatId,
      [t(lang, 'admin_blocked_title'), '', ...lines].join('\n'),
      buildMainMenuKeyboard(true, null, lang)
    );
    return;
  }

  return NOT_HANDLED;
}
