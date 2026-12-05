import { api } from 'sdk';
import { getOwnerId } from './store.js'; // legacy owner id, only to clear its old command scope

const USER_COMMANDS_EN = [
  { command: 'start', description: 'Open Gelim menu & Mini App' },
  { command: 'buy', description: 'Buy a virtual number' },
  { command: 'smm', description: 'Social Media (Telegram, IG, TikTok, YT)' },
  { command: 'digital', description: 'Digital Accounts (ChatGPT, VPN, Canva, CapCut)' },
  { command: 'smmorders', description: 'My Social Orders & status' },
  { command: 'orders', description: 'My numbers & SMS codes' },
  { command: 'wallet', description: 'Wallet balance & history' },
  { command: 'topup', description: 'Add funds to wallet' },
  { command: 'referral', description: 'Invite friends & earn points' },
  { command: 'currency', description: 'Switch currency (USD / AFG)' },
  { command: 'lang', description: 'Change language' },
  { command: 'paysupport', description: 'Payment & refund support' },
  { command: 'help', description: 'Help & commands' },
];

const USER_COMMANDS_FA = [
  { command: 'start', description: 'منوی اصلی و ورود به گلیم' },
  { command: 'buy', description: 'خرید شماره مجازی' },
  { command: 'smm', description: 'شبکه‌های اجتماعی (تلگرام، اینستا، تیک‌تاک)' },
  { command: 'digital', description: 'حساب‌های دیجیتال (هوش مصنوعی، VPN، کانوا)' },
  { command: 'smmorders', description: 'سفارش‌های اجتماعی من' },
  { command: 'orders', description: 'شماره‌های من و دریافت کد' },
  { command: 'wallet', description: 'کیف پول و تراکنش‌ها' },
  { command: 'topup', description: 'شارژ کیف پول' },
  { command: 'referral', description: 'دعوت از دوستان و کسب امتیاز' },
  { command: 'currency', description: 'تغییر ارز قیمت‌ها (دلار / افغانی)' },
  { command: 'lang', description: 'تغییر زبان' },
  { command: 'paysupport', description: 'پشتیبانی پرداخت و بازگشت وجه' },
  { command: 'help', description: 'راهنما و دستورها' },
];

export async function syncBotCommands() {
  await api.setChatMenuButton({
    menu_button: { type: 'commands' },
  });

  await api.setMyCommands({ commands: USER_COMMANDS_EN });
  await api.setMyCommands({ commands: USER_COMMANDS_FA, language_code: 'fa' });
  // Pashto (and Dari) speakers get the Persian UI, so they get the Persian command list too.
  await api.setMyCommands({ commands: USER_COMMANDS_FA, language_code: 'ps' });

  // Only Persian and English are supported. Remove the command lists earlier versions registered
  // for Arabic, Russian and Turkish so those users fall back to the English default.
  for (const code of ['ar', 'ru', 'tr']) {
    try {
      await api.deleteMyCommands({ language_code: code });
    } catch (err) {
      console.warn(`Removing ${code} commands skipped:`, err.message);
    }
  }

  // The bot has no admin commands anymore (everything is managed in the main admin console).
  // Remove the old owner-scoped command list so it doesn't linger in the owner's chat.
  let ownerScopeCleared = false;
  const ownerId = await getOwnerId().catch(() => null);
  if (ownerId) {
    try {
      await api.deleteMyCommands({ scope: { type: 'chat', chat_id: ownerId } });
      ownerScopeCleared = true;
    } catch (err) {
      console.warn('Owner scoped commands cleanup skipped:', err.message);
    }
  }

  return {
    ok: true,
    menuButton: 'commands',
    languages: ['default(en)', 'fa', 'ps'],
    userCommandCount: USER_COMMANDS_EN.length,
    ownerScopeCleared,
  };
}

export default async function () {
  return await syncBotCommands();
}
