import { centsToUsdString, getUserLang } from './store.js';
import { escapeHtml, sendHtml, buildMainMenuKeyboard } from './ui.js';
import { t } from './i18n.js';
import { fulfillPendingServiceIfAny } from './payments.js';

/**
 * After an admin approves a deposit (bot button or Mini App), tell the user and, if the deposit
 * was a direct service checkout, buy the service now. Never throws: the credit already happened.
 */
export async function notifyDepositApproved(dep, wallet) {
  try {
    const userLang = await getUserLang(dep.userId);
    const balanceCents = wallet ? Number(wallet.balanceCents || 0) : 0;
    await sendHtml(
      dep.chatId || dep.userId,
      [
        '✅ <b>Deposit Approved!</b>',
        '',
        `🆔 <b>#${dep.id}</b>`,
        `💳 <code>+${escapeHtml(centsToUsdString(dep.amountCents))}</code>`,
        t(userLang, 'wallet_line', { bal: escapeHtml(centsToUsdString(balanceCents)) }),
      ].join('\n'),
      dep.targetService ? undefined : buildMainMenuKeyboard(false, balanceCents, userLang)
    );
    if (dep.targetService && dep.targetCountry) {
      await fulfillPendingServiceIfAny({
        deposit: dep,
        chatId: dep.chatId || dep.userId,
        userId: dep.userId,
        lang: userLang,
      });
    }
  } catch (err) {
    console.warn('notifyDepositApproved failed (deposit already credited)', {
      depositId: dep && dep.id,
      error: err && err.message,
    });
  }
}

export async function notifyDepositRejected(dep) {
  try {
    await sendHtml(
      dep.chatId || dep.userId,
      `❌ <b>Deposit #${dep.id} Rejected</b>\nAmount: <code>${escapeHtml(centsToUsdString(dep.amountCents))}</code>`
    );
  } catch (err) {
    console.warn('notifyDepositRejected failed', { depositId: dep && dep.id, error: err && err.message });
  }
}
