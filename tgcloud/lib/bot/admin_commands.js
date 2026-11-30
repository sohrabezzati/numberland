/**
 * Owner-only bot administration commands (/stats, /addbalance, /setpay, /setmarkup, /block, …).
 * Moved out of handlers/message.js. Every command re-checks `access.isOwner` itself.
 *
 * Returns NOT_HANDLED when `command` is not an admin command; any other return value means the
 * update was fully handled.
 */
import { api } from 'sdk';
import { usdToCents, centsToUsdString, blockUser, unblockUser, listBlockedUsers, getMarkupPercent, setMarkupPercent, getStarsPerUsd, setStarsPerUsd, getPayInfo, setPayInfo, getPaymentAddresses, setPaymentAddress, setBinanceApiCredentials, getAfnPerUsd, setAfnPerUsd, setProSmmApiKey, getSmmMarkupPercent, setSmmMarkupPercent, setProdSellerApiKey, setDigitalMarkupPercent, getWallet, creditWallet, debitWalletAtomic, creditPoints, debitPointsAtomic, getReferralRewardPoints, setReferralRewardPoints, getReferralWelcomePoints, setReferralWelcomePoints, getPointsPerUsd, setPointsPerUsd, setServicePointsOverride, clearServicePointsOverride, listServicePointsOverrides, claimPaymentReceipt, releasePaymentReceipt, paymentReceiptKey, findStarsCredit } from '../store.js';
import { findService } from '../catalog.js';
import { escapeHtml, sendHtml, buildMainMenuKeyboard } from '../ui.js';
import { runPlatformStatsAction, runAdminUsersAction } from '../actions.js';
import { syncBotCommands } from '../commands.js';
import { createProSmmClient, syncSmmCatalog } from '../prosmm.js';
import { createProdSellerClient } from '../prodseller.js';

export const NOT_HANDLED = Symbol('not_handled');

export async function handleAdminCommand({ message, chatId, userId, rawText, args, command, access, lang }) {
  // ==========================================
  // Owner-Only Administration Commands
  // ==========================================

  if (command === '/stats') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can view profit statistics.');
      return;
    }
    const wallet = await getWallet(userId);
    await runPlatformStatsAction(chatId, null, lang, wallet.balanceCents);
    return;
  }

  if (command === '/users') {
    if (!access.isOwner) {
      await sendHtml(chatId, 'Owner only.');
      return;
    }
    const page = Math.max(0, (Number(args[0]) || 1) - 1);
    await runAdminUsersAction(chatId, page, null, lang);
    return;
  }

  if (command === '/addbalance') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can credit user wallets.');
      return;
    }
    const targetId = Number(args[0]);
    const amountUsd = Number(args[1]);
    if (!targetId || Number.isNaN(targetId) || !Number.isFinite(amountUsd) || amountUsd <= 0) {
      await sendHtml(chatId, '⚠️ <b>Usage:</b> <code>/addbalance &lt;user_id&gt; &lt;amount_usd&gt; [note]</code>');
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
      `✅ Credited <code>+${escapeHtml(centsToUsdString(amountCents))}</code> to user <code>${targetId}</code>.\n💰 New balance: <code>${escapeHtml(centsToUsdString(wallet.balanceCents))}</code>`
    );
    if (targetId !== userId) {
      try {
        await sendHtml(
          targetId,
          `💳 <b>Wallet Credited!</b>\n\n➕ <b>Amount:</b> <code>+${escapeHtml(centsToUsdString(amountCents))}</code>\n📝 <b>Note:</b> ${escapeHtml(note)}\n💰 <b>New Balance:</b> <code>${escapeHtml(centsToUsdString(wallet.balanceCents))}</code>`
        );
      } catch {
        // User may not have started chat yet
      }
    }
    return;
  }

  if (command === '/deductbalance') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can debit user wallets.');
      return;
    }
    const targetId = Number(args[0]);
    const amountUsd = Number(args[1]);
    if (!targetId || Number.isNaN(targetId) || !Number.isFinite(amountUsd) || amountUsd <= 0) {
      await sendHtml(chatId, '⚠️ <b>Usage:</b> <code>/deductbalance &lt;user_id&gt; &lt;amount_usd&gt; [note]</code>');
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
        `⚠️ User <code>${targetId}</code> only has <code>${escapeHtml(centsToUsdString(res.wallet?.balanceCents || 0))}</code> (cannot deduct <code>${escapeHtml(centsToUsdString(amountCents))}</code>).`
      );
      return;
    }
    await sendHtml(
      chatId,
      `✅ Deducted <code>-${escapeHtml(centsToUsdString(amountCents))}</code> from user <code>${targetId}</code>.\n💰 New balance: <code>${escapeHtml(centsToUsdString(res.wallet.balanceCents))}</code>`
    );
    return;
  }

  if (command === '/setpay') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can configure payment addresses.');
      return;
    }
    const [method, ...rest] = args;
    const addr = rest.join(' ').trim();
    if (!method || !addr) {
      await sendHtml(
        chatId,
        [
          '⚠️ <b>Usage:</b> <code>/setpay &lt;method&gt; &lt;address_or_uid&gt;</code>',
          '',
          '<b>Supported methods:</b>',
          '• <code>/setpay binance 1188044071</code>',
          '• <code>/setpay bep20 0xYourBscWalletAddress</code> (sets both USDT & USDC BEP20)',
          '• <code>/setpay usdt_bep20 0x...</code>',
          '• <code>/setpay usdc_bep20 0x...</code>',
        ].join('\n')
      );
      return;
    }
    try {
      await setPaymentAddress(method, addr);
      await sendHtml(
        chatId,
        `✅ Saved <b>${escapeHtml(method.toUpperCase())}</b> address:\n<code>${escapeHtml(addr)}</code>`
      );
    } catch (err) {
      await sendHtml(chatId, `⚠️ ${escapeHtml(err.message)}`);
    }
    return;
  }

  if (command === '/setbinanceapi') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can set Binance API credentials.');
      return;
    }
    const [bKey, bSecret] = args;
    if (!bKey || !bSecret) {
      await sendHtml(
        chatId,
        '⚠️ <b>Usage:</b> <code>/setbinanceapi &lt;api_key&gt; &lt;api_secret&gt;</code>\n<i>Enables automatic verification of Binance Pay Order IDs. Your message is deleted immediately.</i>'
      );
      return;
    }
    try {
      await api.deleteMessage({ chat_id: chatId, message_id: message.message_id });
    } catch {}
    await setBinanceApiCredentials(bKey, bSecret);
    await sendHtml(
      chatId,
      '✅ <b>Binance Pay API credentials saved!</b>\nBinance Pay Order IDs will now be verified automatically.'
    );
    return;
  }

  if (command === '/synccommands') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Owner only.');
      return;
    }
    const res = await syncBotCommands();
    await sendHtml(
      chatId,
      `✅ <b>Bot Menu & Command Center Synced!</b>\n• Menu Button: <code>Commands</code>\n• Commands: <code>${res.userCommandCount}</code> (localized in EN, FA, AR, RU, TR)${res.ownerSynced ? '\n• Owner admin commands added to your private menu.' : ''}`
    );
    return;
  }

  if (command === '/payconfig') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Owner only.');
      return;
    }
    const a = await getPaymentAddresses();
    const rate = await getStarsPerUsd();
    await sendHtml(
      chatId,
      [
        '⚙️ <b>Payment Configuration</b>',
        '',
        `⭐ <b>Telegram Stars (XTR):</b> <code>${rate} Stars = $1.00</code> (Auto-Verified)`,
        `🟡 <b>Binance Pay UID:</b> ${a.binance ? `<code>${escapeHtml(a.binance)}</code>` : '<i>Not set</i>'} ${a.binanceApiKey ? '(Auto-Verify ON)' : '(Admin Review)'}`,
        `🟢 <b>USDT (BEP20):</b> ${a.usdt_bep20 ? `<code>${escapeHtml(a.usdt_bep20)}</code>` : '<i>Not set</i>'} (Auto-Verify ON)`,
        `🔵 <b>USDC (BEP20):</b> ${a.usdc_bep20 ? `<code>${escapeHtml(a.usdc_bep20)}</code>` : '<i>Not set</i>'} (Auto-Verify ON)`,
      ].join('\n')
    );
    return;
  }

  // Official Telegram Stars Refund (required for Telegram Bot Payments compliance)
  if (command === '/refundstar') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can issue Telegram Stars refunds.');
      return;
    }
    const targetUserId = Number(args[0]);
    const chargeId = args[1]?.trim();
    if (!targetUserId || Number.isNaN(targetUserId) || !chargeId) {
      await sendHtml(
        chatId,
        '⚠️ <b>Usage:</b> <code>/refundstar &lt;user_id&gt; &lt;telegram_payment_charge_id&gt;</code>'
      );
      return;
    }
    // The Stars were converted into wallet credit — take that credit back before refunding,
    // otherwise the user keeps both the Stars and the balance.
    const credit = await findStarsCredit(chargeId);
    if (!credit || credit.userId !== targetUserId || credit.amountCents <= 0) {
      await sendHtml(chatId, '❌ <b>Refund Failed:</b> no wallet credit found for this user and charge ID.');
      return;
    }
    const locked = await claimPaymentReceipt({
      provider: 'stars_refund',
      externalId: chargeId,
      userId: targetUserId,
      amountCents: credit.amountCents,
    });
    if (!locked) {
      await sendHtml(chatId, '⚠️ This Stars charge has already been refunded (or a refund is in progress).');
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
        `❌ <b>Refund Failed:</b> user wallet balance is below the credited <code>${escapeHtml(centsToUsdString(credit.amountCents))}</code> (already spent).`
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
        `✅ <b>Telegram Stars Refund Issued!</b>\n👤 User: <code>${targetUserId}</code>\n🧾 Charge ID: <code>${escapeHtml(chargeId)}</code>\n💳 Wallet debited: <code>${escapeHtml(centsToUsdString(credit.amountCents))}</code>`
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
      await sendHtml(chatId, `❌ <b>Refund Failed:</b> <code>${escapeHtml(err.description || err.message)}</code>`);
    }
    return;
  }

  if (command === '/setpayinfo') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can configure payment details.');
      return;
    }
    const info = rawText.replace(/^\/setpayinfo(?:@\S+)?\s*/i, '').trim();
    if (!info) {
      const current = await getPayInfo();
      await sendHtml(
        chatId,
        [
          '🟡 <b>Current Binance Pay / Crypto Deposit Info:</b>',
          current ? escapeHtml(current) : '<i>Not configured yet.</i>',
          '',
          'To update, send:\n<code>/setpayinfo Binance Pay ID: 123456789 | USDT (TRC20): T...</code>',
        ].join('\n')
      );
      return;
    }
    await setPayInfo(info);
    await sendHtml(
      chatId,
      `✅ <b>Binance Pay / Crypto deposit details updated!</b>\n\n${escapeHtml(info)}`
    );
    return;
  }

  if (command === '/setstarsrate') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can change the Stars rate.');
      return;
    }
    if (!args[0]) {
      const current = await getStarsPerUsd();
      await sendHtml(
        chatId,
        `⭐ <b>Current Stars Rate:</b> <code>${current} Stars = $1.00 USD</code>\n\nTo change, send <code>/setstarsrate &lt;stars_per_usd&gt;</code>.`
      );
      return;
    }
    const rate = Number(args[0]);
    if (!Number.isFinite(rate) || rate < 1 || rate > 10000) {
      await sendHtml(chatId, '⚠️ Please enter a valid number of Stars per $1 USD (e.g. <code>50</code>).');
      return;
    }
    await setStarsPerUsd(rate);
    await sendHtml(chatId, `✅ <b>Telegram Stars rate updated:</b> <code>${Math.round(rate)} ⭐ = $1.00 USD</code>`);
    return;
  }

  if (command === '/setdigitalkey') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Owner only.');
      return;
    }
    const newKey = args[0]?.trim();
    if (!newKey) {
      await sendHtml(chatId, '⚠️ <b>Usage:</b> <code>/setdigitalkey psk_YOUR_PRODSELLER_KEY</code>');
      return;
    }
    try {
      await api.deleteMessage({ chat_id: chatId, message_id: message.message_id });
    } catch {}
    try {
      const bal = await createProdSellerClient(newKey).getBalance();
      if (!bal.ok) {
        await sendHtml(chatId, `❌ <b>ProdSeller Key Rejected:</b> <code>${escapeHtml(bal.error)}</code>`);
        return;
      }
      await setProdSellerApiKey(newKey);
      const list = await createProdSellerClient(newKey).listProducts(true);
      await sendHtml(
        chatId,
        [
          '✅ <b>ProdSeller API Key Verified &amp; Saved!</b>',
          `💰 <b>Balance:</b> <code>$${bal.balance.toFixed(2)}</code> (${escapeHtml(bal.membership || 'standard')})`,
          `📦 <b>Live Products:</b> <code>${list.ok ? list.products.length : 0}</code>`,
          '',
          '<i>Your secret key message was deleted for security.</i>',
        ].join('\n')
      );
    } catch (err) {
      await sendHtml(chatId, `⚠️ <b>ProdSeller Error:</b> <code>${escapeHtml(err.message)}</code>`);
    }
    return;
  }

  if (command === '/setdigitalmarkup') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Owner only.');
      return;
    }
    const pct = Number(args[0]);
    if (!Number.isFinite(pct) || pct < 0 || pct > 500) {
      await sendHtml(chatId, '⚠️ <b>Usage:</b> <code>/setdigitalmarkup 25</code>');
      return;
    }
    await setDigitalMarkupPercent(pct);
    await sendHtml(chatId, `✅ Digital Accounts markup set to <b>${pct}%</b>.`);
    return;
  }

  if (command === '/setsmmkey') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Owner only.');
      return;
    }
    const newKey = args[0]?.trim();
    if (!newKey) {
      await sendHtml(chatId, '⚠️ <b>Usage:</b> <code>/setsmmkey YOUR_PROSMM_API_KEY</code>');
      return;
    }
    try {
      await api.deleteMessage({ chat_id: chatId, message_id: message.message_id });
    } catch {}
    try {
      const bal = await createProSmmClient(newKey).getBalance();
      if (!bal.ok) {
        await sendHtml(chatId, `❌ <b>ProSMM Key Rejected:</b> <code>${escapeHtml(bal.error)}</code>`);
        return;
      }
      await setProSmmApiKey(newKey);
      const syncRes = await syncSmmCatalog({ force: true });
      await sendHtml(
        chatId,
        [
          '✅ <b>ProSMM API Key Verified &amp; Saved!</b>',
          `💰 <b>ProSMM Balance:</b> <code>$${escapeHtml(bal.balance)} ${escapeHtml(bal.currency)}</code>`,
          `📦 <b>Catalog Synced:</b> <code>${syncRes.count}</code> services (EN + FA)`,
          '',
          '<i>Your secret key message was deleted for security.</i>',
        ].join('\n')
      );
    } catch (err) {
      await sendHtml(chatId, `⚠️ <b>ProSMM Error:</b> <code>${escapeHtml(err.message)}</code>`);
    }
    return;
  }

  if (command === '/setsmmmarkup') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Owner only.');
      return;
    }
    if (!args[0]) {
      const current = await getSmmMarkupPercent();
      await sendHtml(
        chatId,
        `📈 <b>Current SMM Markup:</b> <code>+${current}%</code>\n\nUsage: <code>/setsmmmarkup &lt;percent&gt;</code> (e.g. <code>/setsmmmarkup 25</code>)`
      );
      return;
    }
    const pct = Number(args[0]);
    if (!Number.isFinite(pct) || pct < 0 || pct > 500) {
      await sendHtml(chatId, '⚠️ Enter a valid percentage between <code>0</code> and <code>500</code>.');
      return;
    }
    await setSmmMarkupPercent(pct);
    await sendHtml(chatId, `✅ <b>SMM markup updated to +${pct}%</b>.`);
    return;
  }

  if (command === '/syncsmm') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Owner only.');
      return;
    }
    await sendHtml(chatId, '⏳ Syncing ProSMM English &amp; Persian catalog…');
    const res = await syncSmmCatalog({ force: true });
    if (res.ok) {
      await sendHtml(
        chatId,
        `✅ <b>ProSMM Catalog Synced!</b>\n• Total Services: <code>${res.count}</code>\n• Persian Translations: <code>${res.faCount || 0}</code>`
      );
    } else {
      await sendHtml(chatId, `❌ <b>Sync Failed:</b> <code>${escapeHtml(res.error || 'Unknown error')}</code>`);
    }
    return;
  }

  if (command === '/setafgrate') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Owner only.');
      return;
    }
    if (!args[0]) {
      const current = await getAfnPerUsd();
      await sendHtml(
        chatId,
        `💱 <b>Current AFG Rate:</b> <code>$1.00 = ${current} AFG</code>\n\nUsage: <code>/setafgrate &lt;afg_per_usd&gt;</code> (e.g. <code>/setafgrate 70</code>)`
      );
      return;
    }
    const rate = Number(args[0]);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 10000) {
      await sendHtml(chatId, '⚠️ Enter a valid AFG rate per $1 USD (e.g. <code>70</code>).');
      return;
    }
    await setAfnPerUsd(rate);
    await sendHtml(chatId, `✅ <b>AFG exchange rate updated:</b> <code>$1.00 = ${rate} AFG</code>.`);
    return;
  }

  if (command === '/setmarkup') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can change the price markup.');
      return;
    }
    if (!args[0]) {
      const current = await getMarkupPercent();
      await sendHtml(
        chatId,
        `📈 <b>Current Reseller Commission:</b> <code>+${current}%</code>\n\nTo change it, send <code>/setmarkup &lt;percent&gt;</code> (e.g. <code>/setmarkup 20</code>).`
      );
      return;
    }
    const pct = Number(args[0]);
    if (!Number.isFinite(pct) || pct < 0 || pct > 500) {
      await sendHtml(chatId, '⚠️ Please enter a valid percentage between <code>0</code> and <code>500</code>.');
      return;
    }
    await setMarkupPercent(pct);
    await sendHtml(
      chatId,
      `<b>Commission updated to +${pct}%</b>`,
      buildMainMenuKeyboard(true, null, lang)
    );
    return;
  }

  if (command === '/setrefpoints') {
    if (!access.isOwner) {
      await sendHtml(chatId, 'Owner only.');
      return;
    }
    if (!args[0]) {
      const current = await getReferralRewardPoints();
      await sendHtml(
        chatId,
        `<b>Referral Reward:</b> <code>${current} pts</code> per invite\n\nUsage: <code>/setrefpoints &lt;points&gt;</code>`
      );
      return;
    }
    const pts = Math.round(Number(args[0]));
    if (!Number.isFinite(pts) || pts < 0 || pts > 100000) {
      await sendHtml(chatId, 'Enter a valid number of points (e.g. <code>10</code>).');
      return;
    }
    await setReferralRewardPoints(pts);
    await sendHtml(chatId, `<b>Referral reward updated:</b> <code>+${pts} pts</code> per new friend.`);
    return;
  }

  if (command === '/setrefbonus') {
    if (!access.isOwner) {
      await sendHtml(chatId, 'Owner only.');
      return;
    }
    if (!args[0]) {
      const current = await getReferralWelcomePoints();
      await sendHtml(
        chatId,
        `<b>Invited Friend Welcome Bonus:</b> <code>${current} pts</code>\n\nUsage: <code>/setrefbonus &lt;points&gt;</code>`
      );
      return;
    }
    const pts = Math.round(Number(args[0]));
    if (!Number.isFinite(pts) || pts < 0 || pts > 100000) {
      await sendHtml(chatId, 'Enter a valid number of points (e.g. <code>5</code> or <code>0</code>).');
      return;
    }
    await setReferralWelcomePoints(pts);
    await sendHtml(chatId, `<b>Friend welcome bonus updated:</b> <code>+${pts} pts</code>.`);
    return;
  }

  if (command === '/setpointsrate') {
    if (!access.isOwner) {
      await sendHtml(chatId, 'Owner only.');
      return;
    }
    if (!args[0]) {
      const current = await getPointsPerUsd();
      await sendHtml(
        chatId,
        `<b>Dynamic Points Rate:</b> <code>${current} pts = $1.00</code>\n\nUsage: <code>/setpointsrate &lt;points_per_usd&gt;</code>`
      );
      return;
    }
    const rate = Math.round(Number(args[0]));
    if (!Number.isFinite(rate) || rate < 1 || rate > 100000) {
      await sendHtml(chatId, 'Enter a valid rate (e.g. <code>100</code> for 100 pts = $1.00).');
      return;
    }
    await setPointsPerUsd(rate);
    await sendHtml(chatId, `<b>Points rate updated:</b> <code>${rate} pts = $1.00</code>.`);
    return;
  }

  if (command === '/setservicepoints') {
    if (!access.isOwner) {
      await sendHtml(chatId, 'Owner only.');
      return;
    }
    const svcCode = String(args[0] || '').trim().toLowerCase();
    const rawVal = String(args[1] || '').trim().toLowerCase();
    if (!svcCode || !rawVal) {
      await sendHtml(
        chatId,
        '<b>Usage:</b>\n<code>/setservicepoints &lt;service_code&gt; &lt;points&gt;</code>\n<code>/setservicepoints &lt;service_code&gt; clear</code>\n\nExample: <code>/setservicepoints tg 120</code>'
      );
      return;
    }
    const known = findService(svcCode);
    const label = known ? `${known.name} (${known.code})` : svcCode;
    if (rawVal === 'clear' || rawVal === 'reset' || rawVal === '0') {
      await clearServicePointsOverride(svcCode);
      await sendHtml(chatId, `<b>Custom points cleared</b> for <b>${escapeHtml(label)}</b>. Using dynamic USD rate.`);
      return;
    }
    const pts = Math.round(Number(rawVal));
    if (!Number.isFinite(pts) || pts <= 0 || pts > 1000000) {
      await sendHtml(chatId, 'Enter a positive number of points (or <code>clear</code>).');
      return;
    }
    await setServicePointsOverride(svcCode, pts);
    await sendHtml(chatId, `<b>Service points set:</b> <b>${escapeHtml(label)}</b> = <code>${pts} pts</code>.`);
    return;
  }

  if (command === '/servicepoints') {
    if (!access.isOwner) {
      await sendHtml(chatId, 'Owner only.');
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
          return `• <b>${escapeHtml(s ? s.name : code)}</b> (<code>${escapeHtml(code)}</code>): <code>${pts} pts</code>`;
        })
      : ['<i>No custom service overrides set (all services use dynamic rate).</i>'];
    await sendHtml(
      chatId,
      [
        '<b>Points &amp; Referral Config</b>',
        '',
        '<blockquote>' +
          [
            `Referral Reward: <code>+${reward} pts</code>`,
            `Friend Bonus: <code>+${welcome} pts</code>`,
            `Dynamic Rate: <code>${rate} pts = $1.00</code>`,
          ].join('\n') +
          '</blockquote>',
        '',
        '<b>Custom Service Overrides</b>',
        ...overrideLines,
      ].join('\n')
    );
    return;
  }

  if (command === '/addpoints' || command === '/deductpoints') {
    if (!access.isOwner) {
      await sendHtml(chatId, 'Owner only.');
      return;
    }
    const targetId = Number(args[0]);
    const pts = Math.round(Number(args[1]));
    const note = args.slice(2).join(' ').trim() || (command === '/addpoints' ? 'Admin points credit' : 'Admin points debit');
    if (!targetId || !Number.isFinite(pts) || pts <= 0) {
      await sendHtml(chatId, `<b>Usage:</b> <code>${command} &lt;user_id&gt; &lt;points&gt; [note]</code>`);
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
        `<b>Points Credited</b>\nUser: <code>${targetId}</code>\nAdded: <code>+${pts} pts</code>\nNew Balance: <code>${Number(w?.pointsBalance || 0)} pts</code>`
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
          `Insufficient points. User <code>${targetId}</code> only has <code>${Number(res.wallet?.pointsBalance || 0)} pts</code>.`
        );
        return;
      }
      await sendHtml(
        chatId,
        `<b>Points Deducted</b>\nUser: <code>${targetId}</code>\nDeducted: <code>-${pts} pts</code>\nNew Balance: <code>${Number(res.wallet?.pointsBalance || 0)} pts</code>`
      );
    }
    return;
  }

  if (command === '/block') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can block users.');
      return;
    }
    const targetId = Number(args[0]);
    if (!targetId || Number.isNaN(targetId)) {
      await sendHtml(chatId, '⚠️ <b>Usage:</b> <code>/block &lt;telegram_user_id&gt; [reason]</code>');
      return;
    }
    if (targetId === userId) {
      await sendHtml(chatId, '⚠️ You cannot block yourself as the platform owner.');
      return;
    }
    const reason = args.slice(1).join(' ') || 'Blocked by owner';
    await blockUser(targetId, reason);
    await sendHtml(
      chatId,
      `🚫 Blocked user <code>${targetId}</code> (<b>${escapeHtml(reason)}</b>).`
    );
    return;
  }

  if (command === '/unblock') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can unblock users.');
      return;
    }
    const targetId = Number(args[0]);
    if (!targetId || Number.isNaN(targetId)) {
      await sendHtml(chatId, '⚠️ <b>Usage:</b> <code>/unblock &lt;telegram_user_id&gt;</code>');
      return;
    }
    await unblockUser(targetId);
    await sendHtml(chatId, `✅ Unblocked user <code>${targetId}</code>.`);
    return;
  }

  if (command === '/blocked') {
    if (!access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can view blocked users.');
      return;
    }
    const users = await listBlockedUsers();
    if (users.length === 0) {
      await sendHtml(chatId, '✅ No users are currently blocked.', buildMainMenuKeyboard(true));
      return;
    }
    const lines = users.map(
      (u) => `• <code>${u.tgId}</code> — <b>${escapeHtml(u.label || 'Blocked')}</b>`
    );
    await sendHtml(
      chatId,
      ['🚫 <b>Blocked Users</b>', '', ...lines].join('\n'),
      buildMainMenuKeyboard(true)
    );
    return;
  }

  return NOT_HANDLED;
}
