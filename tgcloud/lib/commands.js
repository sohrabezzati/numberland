import { api } from 'sdk';
import { getOwnerId } from './store.js';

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

const USER_COMMANDS_AR = [
  { command: 'start', description: 'القائمة الرئيسية وفتح گلیم' },
  { command: 'buy', description: 'شراء رقم افتراضي' },
  { command: 'smm', description: 'خدمات التواصل الاجتماعي (تيليجرام، إنستغرام، تيك توك)' },
  { command: 'digital', description: 'الحسابات الرقمية (ChatGPT، VPN، Canva، CapCut)' },
  { command: 'smmorders', description: 'طلبات التواصل الاجتماعي وحالتها' },
  { command: 'orders', description: 'أرقامي ورموز SMS' },
  { command: 'wallet', description: 'رصيد المحفظة والمعاملات' },
  { command: 'topup', description: 'شحن المحفظة' },
  { command: 'referral', description: 'ادعُ أصدقاءك واكسب النقاط' },
  { command: 'currency', description: 'تغيير العملة (دولار / أفغاني)' },
  { command: 'lang', description: 'تغيير اللغة' },
  { command: 'paysupport', description: 'دعم المدفوعات والاسترداد' },
  { command: 'help', description: 'المساعدة والأوامر' },
];

const USER_COMMANDS_RU = [
  { command: 'start', description: 'Главное меню и Mini App Gelim' },
  { command: 'buy', description: 'Купить виртуальный номер' },
  { command: 'smm', description: 'Соцсети (Telegram, Instagram, TikTok, YouTube)' },
  { command: 'digital', description: 'Цифровые аккаунты (ChatGPT, VPN, Canva, CapCut)' },
  { command: 'smmorders', description: 'Мои заказы для соцсетей и статус' },
  { command: 'orders', description: 'Мои номера и SMS-коды' },
  { command: 'wallet', description: 'Баланс кошелька и история' },
  { command: 'topup', description: 'Пополнить кошелёк' },
  { command: 'referral', description: 'Приглашайте друзей и получайте баллы' },
  { command: 'currency', description: 'Сменить валюту (USD / AFG)' },
  { command: 'lang', description: 'Сменить язык' },
  { command: 'paysupport', description: 'Поддержка по оплате и возвратам' },
  { command: 'help', description: 'Помощь и команды' },
];

const USER_COMMANDS_TR = [
  { command: 'start', description: 'Ana menü ve Gelim Mini App' },
  { command: 'buy', description: 'Sanal numara satın al' },
  { command: 'smm', description: 'Sosyal medya (Telegram, IG, TikTok, YT)' },
  { command: 'digital', description: 'Dijital hesaplar (ChatGPT, VPN, Canva, CapCut)' },
  { command: 'smmorders', description: 'Sosyal medya siparişlerim ve durumu' },
  { command: 'orders', description: 'Numaralarım ve SMS kodları' },
  { command: 'wallet', description: 'Cüzdan bakiyesi ve geçmiş' },
  { command: 'topup', description: 'Cüzdana bakiye yükle' },
  { command: 'referral', description: 'Arkadaşlarını davet et, puan kazan' },
  { command: 'currency', description: 'Para birimini değiştir (USD / AFG)' },
  { command: 'lang', description: 'Dili değiştir' },
  { command: 'paysupport', description: 'Ödeme ve iade desteği' },
  { command: 'help', description: 'Yardım ve komutlar' },
];

const OWNER_EXTRA_COMMANDS = [
  { command: 'stats', description: 'Owner: Revenue, points & profit stats' },
  { command: 'users', description: 'Owner: List users & all wallet balances' },
  { command: 'balance', description: 'Owner: Gateway balances (SMS & ProSMM)' },
  { command: 'setsmmkey', description: 'Owner: Set ProSMM API key' },
  { command: 'setcatalogsource', description: 'Owner: Connect the unified catalog (server URL + token)' },
  { command: 'setdigitalkey', description: 'Owner: Set ProdSeller API key' },
  { command: 'setdigitalmarkup', description: 'Owner: Set Digital Accounts markup %' },
  { command: 'setsmmmarkup', description: 'Owner: Set SMM markup % (default 25%)' },
  { command: 'syncsmm', description: 'Owner: Sync ProSMM EN/FA catalog' },
  { command: 'setafgrate', description: 'Owner: Set AFG per $1 USD rate' },
  { command: 'payconfig', description: 'Owner: Payment addresses' },
  { command: 'addbalance', description: 'Owner: Credit user wallet' },
  { command: 'setpay', description: 'Owner: Set payment addresses' },
  { command: 'setmarkup', description: 'Owner: Set SMS markup percent' },
  { command: 'setrefpoints', description: 'Owner: Set points per referral' },
  { command: 'setservicepoints', description: 'Owner: Set service points price' },
  { command: 'block', description: 'Owner: Restrict user' },
];

export async function syncBotCommands() {
  await api.setChatMenuButton({
    menu_button: { type: 'commands' },
  });

  await api.setMyCommands({ commands: USER_COMMANDS_EN });
  await api.setMyCommands({ commands: USER_COMMANDS_FA, language_code: 'fa' });
  await api.setMyCommands({ commands: USER_COMMANDS_AR, language_code: 'ar' });
  await api.setMyCommands({ commands: USER_COMMANDS_RU, language_code: 'ru' });
  await api.setMyCommands({ commands: USER_COMMANDS_TR, language_code: 'tr' });

  const ownerId = await getOwnerId();
  let ownerSynced = false;
  if (ownerId) {
    try {
      await api.setMyCommands({
        commands: [...USER_COMMANDS_EN, ...OWNER_EXTRA_COMMANDS],
        scope: { type: 'chat', chat_id: ownerId },
      });
      ownerSynced = true;
    } catch (err) {
      console.warn('Owner scoped commands skipped:', err.message);
    }
  }

  return {
    ok: true,
    menuButton: 'commands',
    languages: ['default(en)', 'fa', 'ar', 'ru', 'tr'],
    userCommandCount: USER_COMMANDS_EN.length,
    ownerSynced,
  };
}

export default async function () {
  return await syncBotCommands();
}
