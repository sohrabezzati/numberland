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
        t(userLang, 'pay_deposit_approved', {
          id: dep.id,
          amount: escapeHtml(centsToUsdString(dep.amountCents)),
        }),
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
    const userLang = await getUserLang(dep.userId);
    await sendHtml(
      dep.chatId || dep.userId,
      t(userLang, 'pay_deposit_rejected', {
        id: dep.id,
        amount: escapeHtml(centsToUsdString(dep.amountCents)),
      })
    );
  } catch (err) {
    console.warn('notifyDepositRejected failed', { depositId: dep && dep.id, error: err && err.message });
  }
}
