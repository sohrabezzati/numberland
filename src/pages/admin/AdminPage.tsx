import { useState, useEffect, useCallback } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, L, fmtNum, formatMoneyCents } from '../../i18n';
import {
  RefreshIcon,
  PlusIcon,
  UserIcon,
  WalletIcon,
  PackageIcon,
  BellIcon,
  SearchIcon,
  CloseIcon,
  LockIcon,
} from '../../components/Icons';
import { AdminOrdersPanel } from './AdminOrdersPanel';
import { Select } from '../../components/Select';

type AdminTab = 'overview' | 'deposits' | 'orders' | 'users' | 'promos' | 'settings';

interface OverviewData {
  stats: {
    userCount: number;
    vnOrders: number;
    smmOrders: number;
    digitalOrders?: number;
    totalOrders: number;
    pendingDeposits: number;
    totalRevenueCents: number;
    totalCommissionCents: number;
    totalUserBalancesCents: number;
  };
  gatewayBalance: number | null;
  proSmmBalance: number | null;
  prodSellerBalance: number | null;
  prodSellerMembership: string | null;
  smmCatalogCount: number;
  markups: { vn: number; smm: number; digital?: number };
  afnPerUsd: number;
}

interface DepositRow {
  id: number;
  userId: number;
  userName: string;
  userContact: string;
  amountCents: number;
  method: string;
  txId: string | null;
  status: string;
}

interface AdminUserRow {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role: string;
  status: string;
  balanceCents: number;
  pointsBalance: number;
  orderCount: number;
  referralCount: number;
}

interface PromoRow {
  id: number;
  code: string;
  titleEn: string;
  titleFa: string;
  rewardType: string;
  rewardValue: number;
  maxUses: number;
  usedCount: number;
  featured: boolean;
  active: boolean;
}

export function AdminPage() {
  const { user, lang, currency, afnPerUsd, showToast, showError, refreshBootstrap } = useStore();
  const [tab, setTab] = useState<AdminTab>('overview');

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [deposits, setDeposits] = useState<DepositRow[]>([]);
  const [depFilter, setDepFilter] = useState<'pending_all' | 'all'>('pending_all');

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userQ, setUserQ] = useState('');
  const [adjustUser, setAdjustUser] = useState<AdminUserRow | null>(null);
  const [adjKind, setAdjKind] = useState<'credit_usd' | 'debit_usd' | 'credit_points' | 'debit_points'>('credit_usd');
  const [adjAmount, setAdjAmount] = useState('5');
  const [adjNote, setAdjNote] = useState('');

  const [promos, setPromos] = useState<PromoRow[]>([]);
  const [newPromo, setNewPromo] = useState({ code: '', titleEn: '', titleFa: '', rewardType: 'points', rewardValue: '50', maxUses: '100', featured: true });

  const [settings, setSettings] = useState<Record<string, string | number | boolean>>({});
  const [broadcast, setBroadcast] = useState({ titleEn: '', titleFa: '', bodyEn: '', bodyFa: '' });

  const loadTab = useCallback(async () => {
    try {
      if (tab === 'overview') {
        setOverview(await api.get<OverviewData>('/api/admin/overview'));
      } else if (tab === 'deposits') {
        const res = await api.get<{ deposits: DepositRow[] }>(`/api/admin/deposits?status=${depFilter}`);
        setDeposits(res.deposits || []);
      } else if (tab === 'users') {
        const res = await api.get<{ users: AdminUserRow[] }>(`/api/admin/users?q=${encodeURIComponent(userQ)}`);
        setUsers(res.users || []);
      } else if (tab === 'promos') {
        const res = await api.get<{ promos: PromoRow[] }>('/api/admin/promos');
        setPromos(res.promos || []);
      } else if (tab === 'settings') {
        setSettings(await api.get('/api/admin/settings'));
      }
    } catch (err: unknown) {
      showError(err);
    }
  }, [tab, depFilter, userQ, showToast]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  if (user?.role !== 'owner' && user?.role !== 'admin') {
    return <div class="card admin-empty admin-denied"><LockIcon size={20} /><span>{L(lang, { fa: 'دسترسی محدود به مدیران است.', en: 'Administrator access required.', ar: 'يتطلب الوصول صلاحيات المسؤول.', ru: 'Требуется доступ администратора.', tr: 'Yönetici erişimi gerekli.' })}</span></div>;
  }

  const syncSmm = async () => {
    setSyncing(true);
    try {
      const res = await api.post<{ count: number }>('/api/admin/sync-smm');
      const n = fmtNum(res.count);
      showToast(L(lang, { fa: `${n} سرویس همگام‌سازی شد`, en: `Synced ${n} services`, ar: `تمت مزامنة ${n} خدمة`, ru: `Синхронизировано услуг: ${n}`, tr: `${n} hizmet senkronize edildi` }));
      loadTab();
    } catch (err: unknown) {
      showError(err);
    } finally {
      setSyncing(false);
    }
  };

  const resolveDeposit = async (id: number, action: 'approve' | 'reject') => {
    try {
      await api.post(`/api/admin/deposits/${id}/resolve`, { action });
      showToast(
        action === 'approve'
          ? L(lang, { fa: 'واریز تأیید شد', en: 'Deposit approved', ar: 'تمت الموافقة على الإيداع', ru: 'Пополнение одобрено', tr: 'Yatırım onaylandı' })
          : L(lang, { fa: 'واریز رد شد', en: 'Deposit rejected', ar: 'تم رفض الإيداع', ru: 'Пополнение отклонено', tr: 'Yatırım reddedildi' })
      );
      loadTab();
    } catch (err: unknown) {
      showError(err);
    }
  };

  const submitAdjust = async (e: Event) => {
    e.preventDefault();
    if (!adjustUser) return;
    try {
      await api.post(`/api/admin/users/${adjustUser.id}/adjust`, {
        kind: adjKind,
        amount: Number(adjAmount),
        note: adjNote.trim() || 'Admin adjustment',
      });
      showToast(L(lang, { fa: 'تغییر موجودی اعمال شد', en: 'Balance/points adjusted', ar: 'تم تعديل الرصيد/النقاط', ru: 'Баланс/баллы изменены', tr: 'Bakiye/puan güncellendi' }));
      setAdjustUser(null);
      setAdjNote('');
      loadTab();
      refreshBootstrap();
    } catch (err: unknown) {
      showError(err);
    }
  };

  const toggleUserStatus = async (u: AdminUserRow, patch: { status?: string; role?: string }) => {
    try {
      await api.post(`/api/admin/users/${u.id}/status`, patch);
      showToast(L(lang, { fa: 'وضعیت کاربر بروزرسانی شد', en: 'User updated', ar: 'تم تحديث المستخدم', ru: 'Пользователь обновлён', tr: 'Kullanıcı güncellendi' }));
      loadTab();
    } catch (err: unknown) {
      showError(err);
    }
  };

  const createPromo = async (e: Event) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/promos', {
        ...newPromo,
        rewardValue: Number(newPromo.rewardValue),
        maxUses: Number(newPromo.maxUses),
      });
      setNewPromo({ code: '', titleEn: '', titleFa: '', rewardType: 'points', rewardValue: '50', maxUses: '100', featured: true });
      showToast(L(lang, { fa: 'کد هدیه ساخته شد', en: 'Promo code created', ar: 'تم إنشاء رمز الهدية', ru: 'Промокод создан', tr: 'Promosyon kodu oluşturuldu' }));
      loadTab();
      refreshBootstrap();
    } catch (err: unknown) {
      showError(err);
    }
  };

  const togglePromo = async (p: PromoRow, patch: { active?: boolean; featured?: boolean }) => {
    await api.patch(`/api/admin/promos/${p.id}`, patch).catch(() => {});
    loadTab();
    refreshBootstrap();
  };

  const deletePromo = async (id: number) => {
    await api.del(`/api/admin/promos/${id}`).catch(() => {});
    loadTab();
    refreshBootstrap();
  };

  const saveSettings = async (e: Event) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/settings', settings);
      await refreshBootstrap();
      showToast(L(lang, { fa: 'تنظیمات ذخیره شد', en: 'Settings saved', ar: 'تم حفظ الإعدادات', ru: 'Настройки сохранены', tr: 'Ayarlar kaydedildi' }));
      loadTab();
    } catch (err: unknown) {
      showError(err);
    }
  };

  const sendBroadcast = async (e: Event) => {
    e.preventDefault();
    try {
      const res = await api.post<{ sent: number }>('/api/admin/broadcast', broadcast);
      setBroadcast({ titleEn: '', titleFa: '', bodyEn: '', bodyFa: '' });
      showToast(L(lang, { fa: `اعلان برای ${res.sent} کاربر ارسال شد`, en: `Broadcast sent to ${res.sent} users`, ar: `تم إرسال الإشعار إلى ${res.sent} مستخدم`, ru: `Рассылка отправлена пользователям: ${res.sent}`, tr: `Duyuru ${res.sent} kullanıcıya gönderildi` }));
    } catch (err: unknown) {
      showError(err);
    }
  };

  const ask = (msg: string) => window.confirm(msg);
  const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  const providerUsd = (v: number | null) => (v !== null ? `$${Number(v).toFixed(2)}` : null);
  const notConnected = L(lang, { fa: 'متصل نیست', en: 'Not connected', ar: 'غير متصل', ru: 'Не подключено', tr: 'Bağlı değil' });
  const connected = L(lang, { fa: 'متصل', en: 'Connected', ar: 'متصل', ru: 'Подключено', tr: 'Bağlı' });
  const markupLabel = L(lang, { fa: 'سود افزوده', en: 'Markup', ar: 'هامش الربح', ru: 'Наценка', tr: 'Kâr marjı' });
  const keepKeyHint = L(lang, { fa: 'تنظیم شده — برای حفظ کلید فعلی خالی بگذارید', en: 'Configured — leave blank to keep', ar: 'مُعدّ — اتركه فارغاً للإبقاء عليه', ru: 'Настроен — оставьте пустым, чтобы сохранить', tr: 'Yapılandırıldı — korumak için boş bırakın' });

  const DEP_STATUS: Record<string, { label: string; tone: string }> = {
    pending: { label: L(lang, { fa: 'در انتظار پرداخت', en: 'Awaiting payment', ar: 'بانتظار الدفع', ru: 'Ожидает оплаты', tr: 'Ödeme bekleniyor' }), tone: 'admin-badge--warning' },
    review: { label: L(lang, { fa: 'نیاز به بررسی', en: 'Needs review', ar: 'بحاجة إلى مراجعة', ru: 'На проверке', tr: 'İnceleme gerekli' }), tone: 'admin-badge--info' },
    claimed: { label: L(lang, { fa: 'در حال پردازش', en: 'Processing', ar: 'قيد المعالجة', ru: 'Обрабатывается', tr: 'İşleniyor' }), tone: 'admin-badge--info' },
    approved: { label: L(lang, { fa: 'تأییدشده', en: 'Approved', ar: 'مقبول', ru: 'Одобрено', tr: 'Onaylandı' }), tone: 'admin-badge--success' },
    credited: { label: L(lang, { fa: 'واریز شد', en: 'Credited', ar: 'أُضيف للرصيد', ru: 'Зачислено', tr: 'Hesaba geçti' }), tone: 'admin-badge--success' },
    rejected: { label: L(lang, { fa: 'ردشده', en: 'Rejected', ar: 'مرفوض', ru: 'Отклонено', tr: 'Reddedildi' }), tone: 'admin-badge--danger' },
    expired: { label: L(lang, { fa: 'منقضی', en: 'Expired', ar: 'منتهي الصلاحية', ru: 'Истекло', tr: 'Süresi doldu' }), tone: 'admin-badge--neutral' },
  };
  const depStatus = (st: string) => DEP_STATUS[st] || { label: st, tone: 'admin-badge--neutral' };

  const roleLabel = (role: string) =>
    role === 'owner'
      ? L(lang, { fa: 'مالک', en: 'Owner', ar: 'المالك', ru: 'Владелец', tr: 'Sahip' })
      : role === 'admin'
        ? L(lang, { fa: 'مدیر', en: 'Admin', ar: 'مسؤول', ru: 'Админ', tr: 'Yönetici' })
        : role === 'user'
          ? L(lang, { fa: 'کاربر', en: 'User', ar: 'مستخدم', ru: 'Пользователь', tr: 'Kullanıcı' })
          : role;
  const userStatusLabel = (st: string) =>
    st === 'blocked'
      ? L(lang, { fa: 'مسدود', en: 'Blocked', ar: 'محظور', ru: 'Заблокирован', tr: 'Engelli' })
      : st === 'active'
        ? L(lang, { fa: 'فعال', en: 'Active', ar: 'نشط', ru: 'Активен', tr: 'Aktif' })
        : st;

  const ADJ_KINDS: Array<{ id: typeof adjKind; label: string }> = [
    { id: 'credit_usd', label: L(lang, { fa: 'افزایش موجودی (+ دلار)', en: 'Credit balance (USD +)', ar: 'إضافة رصيد (+ دولار)', ru: 'Начислить баланс (USD +)', tr: 'Bakiye ekle (USD +)' }) },
    { id: 'debit_usd', label: L(lang, { fa: 'کسر موجودی (− دلار)', en: 'Debit balance (USD −)', ar: 'خصم رصيد (− دولار)', ru: 'Списать баланс (USD −)', tr: 'Bakiye düş (USD −)' }) },
    { id: 'credit_points', label: L(lang, { fa: 'افزودن امتیاز (+)', en: 'Credit points (+)', ar: 'إضافة نقاط (+)', ru: 'Начислить баллы (+)', tr: 'Puan ekle (+)' }) },
    { id: 'debit_points', label: L(lang, { fa: 'کسر امتیاز (−)', en: 'Debit points (−)', ar: 'خصم نقاط (−)', ru: 'Списать баллы (−)', tr: 'Puan düş (−)' }) },
  ];

  const onApprove = (d: DepositRow) => {
    if (!ask(L(lang, {
      fa: `واریز #${d.id} به مبلغ ${usd(d.amountCents)} برای ${d.userName} تأیید و به کیف پولش اضافه شود؟`,
      en: `Approve deposit #${d.id} and credit ${usd(d.amountCents)} to ${d.userName}?`,
      ar: `الموافقة على الإيداع #${d.id} وإضافة ${usd(d.amountCents)} إلى رصيد ${d.userName}؟`,
      ru: `Одобрить пополнение #${d.id} и зачислить ${usd(d.amountCents)} пользователю ${d.userName}?`,
      tr: `#${d.id} yatırımı onaylanıp ${d.userName} hesabına ${usd(d.amountCents)} eklensin mi?`,
    }))) return;
    resolveDeposit(d.id, 'approve');
  };
  const onReject = (d: DepositRow) => {
    if (!ask(L(lang, {
      fa: `واریز #${d.id} (${usd(d.amountCents)}) رد شود؟ این کار قابل بازگشت نیست.`,
      en: `Reject deposit #${d.id} (${usd(d.amountCents)})? This can’t be undone.`,
      ar: `رفض الإيداع #${d.id} (${usd(d.amountCents)})؟ لا يمكن التراجع عن ذلك.`,
      ru: `Отклонить пополнение #${d.id} (${usd(d.amountCents)})? Это действие нельзя отменить.`,
      tr: `#${d.id} yatırımı (${usd(d.amountCents)}) reddedilsin mi? Bu işlem geri alınamaz.`,
    }))) return;
    resolveDeposit(d.id, 'reject');
  };
  const onToggleBlock = (u: AdminUserRow) => {
    const blocking = u.status !== 'blocked';
    if (blocking && !ask(L(lang, {
      fa: `${u.name} (#${u.id}) مسدود شود؟ دیگر نمی‌تواند وارد شود یا سفارش ثبت کند.`,
      en: `Block ${u.name} (#${u.id})? They won’t be able to sign in or place orders.`,
      ar: `حظر ${u.name} (#${u.id})؟ لن يتمكن من تسجيل الدخول أو تقديم الطلبات.`,
      ru: `Заблокировать ${u.name} (#${u.id})? Пользователь не сможет входить и делать заказы.`,
      tr: `${u.name} (#${u.id}) engellensin mi? Giriş yapamaz ve sipariş veremez.`,
    }))) return;
    toggleUserStatus(u, { status: blocking ? 'blocked' : 'active' });
  };
  const onSubmitAdjust = (e: Event) => {
    e.preventDefault();
    if (adjustUser && (adjKind === 'debit_usd' || adjKind === 'debit_points')) {
      const amt = adjKind === 'debit_usd' ? `$${adjAmount}` : `${adjAmount} ${tr(lang, 'pts')}`;
      if (!ask(L(lang, {
        fa: `${amt} از حساب ${adjustUser.name} (#${adjustUser.id}) کسر شود؟`,
        en: `Debit ${amt} from ${adjustUser.name} (#${adjustUser.id})?`,
        ar: `خصم ${amt} من حساب ${adjustUser.name} (#${adjustUser.id})؟`,
        ru: `Списать ${amt} у ${adjustUser.name} (#${adjustUser.id})?`,
        tr: `${adjustUser.name} (#${adjustUser.id}) hesabından ${amt} düşülsün mü?`,
      }))) return;
    }
    submitAdjust(e);
  };
  const onDeletePromo = (p: PromoRow) => {
    if (!ask(L(lang, {
      fa: `کد ${p.code} برای همیشه حذف شود؟`,
      en: `Delete code ${p.code} permanently?`,
      ar: `حذف الرمز ${p.code} نهائياً؟`,
      ru: `Удалить код ${p.code} навсегда?`,
      tr: `${p.code} kodu kalıcı olarak silinsin mi?`,
    }))) return;
    deletePromo(p.id);
  };
  const onSendBroadcast = (e: Event) => {
    e.preventDefault();
    if (!ask(L(lang, {
      fa: 'این اعلان برای همه کاربران فعال ارسال شود؟ امکان لغو وجود ندارد.',
      en: 'Send this notification to all active users? This can’t be undone.',
      ar: 'إرسال هذا الإشعار إلى جميع المستخدمين النشطين؟ لا يمكن التراجع عن ذلك.',
      ru: 'Отправить уведомление всем активным пользователям? Отменить будет нельзя.',
      tr: 'Bu bildirim tüm aktif kullanıcılara gönderilsin mi? Geri alınamaz.',
    }))) return;
    sendBroadcast(e);
  };

  const pendingCount = overview?.stats.pendingDeposits ?? 0;

  const tabs: Array<{ id: AdminTab; label: string; count?: number }> = [
    { id: 'overview', label: L(lang, { fa: 'نمای کلی', en: 'Overview', ar: 'نظرة عامة', ru: 'Обзор', tr: 'Genel Bakış' }) },
    { id: 'deposits', label: L(lang, { fa: 'واریزها', en: 'Deposits', ar: 'الإيداعات', ru: 'Пополнения', tr: 'Yatırımlar' }), count: pendingCount },
    { id: 'orders', label: L(lang, { fa: 'سفارش‌ها', en: 'Orders', ar: 'الطلبات', ru: 'Заказы', tr: 'Siparişler' }) },
    { id: 'users', label: L(lang, { fa: 'کاربران', en: 'Users', ar: 'المستخدمون', ru: 'Пользователи', tr: 'Kullanıcılar' }) },
    { id: 'promos', label: L(lang, { fa: 'کدهای هدیه', en: 'Promo codes', ar: 'رموز الهدايا', ru: 'Промокоды', tr: 'Promosyon kodları' }) },
    { id: 'settings', label: L(lang, { fa: 'تنظیمات', en: 'Settings', ar: 'الإعدادات', ru: 'Настройки', tr: 'Ayarlar' }) },
  ];

  const gateways = overview
    ? [
        {
          name: 'ProSMM',
          role: L(lang, { fa: 'شبکه‌های اجتماعی', en: 'Social media', ar: 'التواصل الاجتماعي', ru: 'Соцсети', tr: 'Sosyal medya' }),
          balance: providerUsd(overview.proSmmBalance),
          accent: 'sky',
          meta: [
            `${fmtNum(overview.smmCatalogCount)} ${L(lang, { fa: 'سرویس فعال در کاتالوگ', en: 'active services cached', ar: 'خدمة نشطة في الكتالوج', ru: 'активных услуг в каталоге', tr: 'aktif hizmet katalogda' })}`,
            `${markupLabel}: +${overview.markups.smm}%`,
          ],
          action: true,
        },
        {
          name: 'SecondNumber',
          role: L(lang, { fa: 'شماره مجازی', en: 'Virtual numbers', ar: 'الأرقام الافتراضية', ru: 'Виртуальные номера', tr: 'Sanal numaralar' }),
          balance: providerUsd(overview.gatewayBalance),
          accent: 'emerald',
          meta: [`${markupLabel}: +${overview.markups.vn}%`, `1 USD = ${fmtNum(overview.afnPerUsd, 2)} AFG`],
          action: false,
        },
        {
          name: 'ProdSeller',
          role: L(lang, { fa: 'حساب‌های دیجیتال', en: 'Digital accounts', ar: 'الحسابات الرقمية', ru: 'Цифровые аккаунты', tr: 'Dijital hesaplar' }),
          balance: providerUsd(overview.prodSellerBalance),
          accent: 'violet',
          meta: [
            `${markupLabel}: +${overview.markups.digital ?? 25}%`,
            ...(overview.prodSellerMembership
              ? [`${L(lang, { fa: 'سطح', en: 'Tier', ar: 'المستوى', ru: 'Уровень', tr: 'Seviye' })}: ${overview.prodSellerMembership}`]
              : []),
          ],
          action: false,
        },
      ]
    : [];

  const settingField = (
    label: string,
    key: string,
    fallback: string | number,
    opts?: { hint?: string }
  ) => (
    <div class="field">
      <label for={`adm-${key}`}>{label}</label>
      <input
        id={`adm-${key}`}
        class="input admin-ltr-input"
        type="number"
        dir="ltr"
        inputMode="decimal"
        value={String(settings[key] ?? fallback)}
        onInput={(e) => setSettings({ ...settings, [key]: (e.target as HTMLInputElement).value })}
      />
      {opts?.hint && <span class="admin-field-hint">{opts.hint}</span>}
    </div>
  );

  const secretField = (label: string, key: string, hasKey: string, placeholder: string) => (
    <div class="field">
      <label for={`adm-${key}`}>
        {label}
        {settings[hasKey] ? <span class="admin-badge admin-badge--success admin-inline-badge">{connected}</span> : null}
      </label>
      <input
        id={`adm-${key}`}
        class="input admin-ltr-input"
        type="password"
        dir="ltr"
        autoComplete="off"
        placeholder={placeholder}
        onInput={(e) => setSettings({ ...settings, [key]: (e.target as HTMLInputElement).value })}
      />
      {settings[hasKey] ? <span class="admin-field-hint">{keepKeyHint}</span> : null}
    </div>
  );

  const textSetting = (label: string, key: string) => (
    <div class="field">
      <label for={`adm-${key}`}>{label}</label>
      <input
        id={`adm-${key}`}
        class="input admin-ltr-input"
        dir="ltr"
        autoComplete="off"
        spellcheck={false}
        value={String(settings[key] ?? '')}
        onInput={(e) => setSettings({ ...settings, [key]: (e.target as HTMLInputElement).value })}
      />
    </div>
  );

  return (
    <div class="admin-page">
      <div class="page-header admin-header">
        <div>
          <h1>{tr(lang, 'admin_title')}</h1>
          <p>{L(lang, { fa: 'مدیریت مشتریان، واریزها، سفارش‌ها، کدهای هدیه و درگاه‌ها', en: 'Manage customers, deposits, orders, promo codes and provider gateways', ar: 'إدارة العملاء والإيداعات والطلبات ورموز الهدايا وبوابات المزوّدين', ru: 'Клиенты, пополнения, заказы, промокоды и шлюзы поставщиков', tr: 'Müşteriler, yatırımlar, siparişler, promosyon kodları ve sağlayıcı ağ geçitleri' })}</p>
        </div>
        <button type="button" class="btn btn-soft admin-btn" onClick={loadTab}>
          <RefreshIcon size={14} />
          <span>{tr(lang, 'refresh')}</span>
        </button>
      </div>

      <div class="admin-tabs-scroll">
        <div class="seg-bar admin-tabs" role="tablist" aria-label={tr(lang, 'admin_title')}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              class={`seg-btn admin-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              <span>{t.label}</span>
              {t.count ? <span class="admin-tab-count ltr-num">{fmtNum(t.count)}</span> : null}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && !overview && (
        <div class="admin-kpi-grid" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} class="admin-kpi admin-kpi--loading" />
          ))}
        </div>
      )}

      {tab === 'overview' && overview && (
        <>
          <div class="admin-kpi-grid">
            <div class="admin-kpi">
              <div class="admin-kpi-head">
                <span class="admin-kpi-icon accent-sky"><UserIcon size={17} /></span>
                <span class="admin-kpi-label">{L(lang, { fa: 'کل کاربران', en: 'Total users', ar: 'إجمالي المستخدمين', ru: 'Всего пользователей', tr: 'Toplam kullanıcı' })}</span>
              </div>
              <div class="admin-kpi-val ltr-num">{fmtNum(overview.stats.userCount)}</div>
            </div>
            <div class="admin-kpi">
              <div class="admin-kpi-head">
                <span class="admin-kpi-icon accent-emerald"><WalletIcon size={17} /></span>
                <span class="admin-kpi-label">{L(lang, { fa: 'فروش کل', en: 'Total revenue', ar: 'إجمالي الإيرادات', ru: 'Общая выручка', tr: 'Toplam gelir' })}</span>
              </div>
              <div class="admin-kpi-val ltr-num">{formatMoneyCents(overview.stats.totalRevenueCents, currency, afnPerUsd, lang)}</div>
              <div class="admin-kpi-sub">
                {L(lang, { fa: 'سود', en: 'Profit', ar: 'الربح', ru: 'Прибыль', tr: 'Kâr' })}:{' '}
                <span class="ltr-num">{formatMoneyCents(overview.stats.totalCommissionCents, currency, afnPerUsd, lang)}</span>
              </div>
            </div>
            <div class="admin-kpi">
              <div class="admin-kpi-head">
                <span class="admin-kpi-icon accent-violet"><PackageIcon size={17} /></span>
                <span class="admin-kpi-label">{L(lang, { fa: 'سفارش‌ها', en: 'Orders', ar: 'الطلبات', ru: 'Заказы', tr: 'Siparişler' })}</span>
              </div>
              <div class="admin-kpi-val ltr-num">{fmtNum(overview.stats.totalOrders)}</div>
              <div class="admin-kpi-sub admin-kpi-split">
                <span>{L(lang, { fa: 'شماره', en: 'Numbers', ar: 'الأرقام', ru: 'Номера', tr: 'Numara' })} <b class="ltr-num">{fmtNum(overview.stats.vnOrders)}</b></span>
                <span>{L(lang, { fa: 'اجتماعی', en: 'Social', ar: 'التواصل', ru: 'Соцсети', tr: 'Sosyal' })} <b class="ltr-num">{fmtNum(overview.stats.smmOrders)}</b></span>
                {overview.stats.digitalOrders !== undefined && (
                  <span>{L(lang, { fa: 'دیجیتال', en: 'Digital', ar: 'رقمي', ru: 'Цифровые', tr: 'Dijital' })} <b class="ltr-num">{fmtNum(overview.stats.digitalOrders)}</b></span>
                )}
              </div>
            </div>
            <button
              type="button"
              class={`admin-kpi admin-kpi--action ${overview.stats.pendingDeposits > 0 ? 'admin-kpi--attention' : ''}`}
              onClick={() => setTab('deposits')}
            >
              <div class="admin-kpi-head">
                <span class="admin-kpi-icon accent-amber"><BellIcon size={17} /></span>
                <span class="admin-kpi-label">{L(lang, { fa: 'واریزهای در انتظار', en: 'Pending deposits', ar: 'إيداعات معلّقة', ru: 'Ожидающие пополнения', tr: 'Bekleyen yatırımlar' })}</span>
              </div>
              <div class="admin-kpi-val ltr-num">{fmtNum(overview.stats.pendingDeposits)}</div>
              <div class="admin-kpi-sub">
                {L(lang, { fa: 'موجودی کل کیف پول‌ها', en: 'Wallet float', ar: 'إجمالي أرصدة المحافظ', ru: 'Сумма на кошельках', tr: 'Toplam cüzdan bakiyesi' })}:{' '}
                <span class="ltr-num">{formatMoneyCents(overview.stats.totalUserBalancesCents, currency, afnPerUsd, lang)}</span>
              </div>
            </button>
          </div>

          <h2 class="admin-section-title">{L(lang, { fa: 'درگاه‌های ارائه‌دهنده', en: 'Provider gateways', ar: 'بوابات المزوّدين', ru: 'Шлюзы поставщиков', tr: 'Sağlayıcı ağ geçitleri' })}</h2>
          <div class="admin-gateway-grid">
            {gateways.map((g) => (
              <section key={g.name} class={`card admin-gateway admin-gateway--${g.accent}`}>
                <div class="admin-gateway-head">
                  <div>
                    <h3 dir="ltr">{g.name}</h3>
                    <span class="admin-muted">{g.role}</span>
                  </div>
                  <span class={`admin-badge ${g.balance !== null ? 'admin-badge--success' : 'admin-badge--neutral'}`}>
                    {g.balance !== null ? connected : notConnected}
                  </span>
                </div>
                <div class="admin-gateway-label">{L(lang, { fa: 'موجودی حساب ارائه‌دهنده', en: 'Provider balance', ar: 'رصيد المزوّد', ru: 'Баланс у поставщика', tr: 'Sağlayıcı bakiyesi' })}</div>
                <div class="admin-gateway-bal ltr-num">{g.balance ?? '—'}</div>
                <ul class="admin-gateway-meta" role="list">
                  {g.meta.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
                {g.action && (
                  <button type="button" class="btn btn-navy admin-btn admin-btn-block" disabled={syncing} onClick={syncSmm}>
                    <RefreshIcon size={14} />
                    <span>
                      {syncing
                        ? L(lang, { fa: 'در حال همگام‌سازی…', en: 'Syncing…', ar: 'جارٍ المزامنة…', ru: 'Синхронизация…', tr: 'Senkronize ediliyor…' })
                        : L(lang, { fa: 'همگام‌سازی کاتالوگ', en: 'Sync catalog', ar: 'مزامنة الكتالوج', ru: 'Синхронизировать каталог', tr: 'Kataloğu senkronize et' })}
                    </span>
                  </button>
                )}
              </section>
            ))}
          </div>
        </>
      )}

      {tab === 'deposits' && (
        <section class="card admin-card">
          <div class="admin-toolbar">
            <h2 class="admin-card-title">{L(lang, { fa: 'درخواست‌های واریز', en: 'Deposit requests', ar: 'طلبات الإيداع', ru: 'Заявки на пополнение', tr: 'Yatırım talepleri' })}</h2>
            <div class="admin-filter" role="group" aria-label={L(lang, { fa: 'فیلتر وضعیت', en: 'Status filter', ar: 'تصفية الحالة', ru: 'Фильтр по статусу', tr: 'Durum filtresi' })}>
              <button type="button" aria-pressed={depFilter === 'pending_all'} class={`admin-filter-btn ${depFilter === 'pending_all' ? 'active' : ''}`} onClick={() => setDepFilter('pending_all')}>
                {L(lang, { fa: 'در انتظار / بررسی', en: 'Pending & review', ar: 'معلّقة وقيد المراجعة', ru: 'Ожидают и на проверке', tr: 'Bekleyen ve inceleme' })}
              </button>
              <button type="button" aria-pressed={depFilter === 'all'} class={`admin-filter-btn ${depFilter === 'all' ? 'active' : ''}`} onClick={() => setDepFilter('all')}>
                {L(lang, { fa: 'همه', en: 'All', ar: 'الكل', ru: 'Все', tr: 'Tümü' })}
              </button>
            </div>
          </div>

          {deposits.length === 0 ? (
            <div class="admin-empty">{L(lang, { fa: 'واریزی در این فهرست نیست.', en: 'No deposits here.', ar: 'لا توجد إيداعات هنا.', ru: 'Здесь нет пополнений.', tr: 'Burada yatırım yok.' })}</div>
          ) : (
            <div class="admin-table-wrap" tabIndex={0}>
              <table class="admin-table">
                <thead>
                  <tr>
                    <th scope="col">ID</th>
                    <th scope="col">{L(lang, { fa: 'کاربر', en: 'User', ar: 'المستخدم', ru: 'Пользователь', tr: 'Kullanıcı' })}</th>
                    <th scope="col" class="admin-num-col">{L(lang, { fa: 'مبلغ', en: 'Amount', ar: 'المبلغ', ru: 'Сумма', tr: 'Tutar' })}</th>
                    <th scope="col">{L(lang, { fa: 'روش / تراکنش', en: 'Method / Tx', ar: 'الطريقة / المعاملة', ru: 'Способ / транзакция', tr: 'Yöntem / İşlem' })}</th>
                    <th scope="col">{L(lang, { fa: 'وضعیت', en: 'Status', ar: 'الحالة', ru: 'Статус', tr: 'Durum' })}</th>
                    <th scope="col">{L(lang, { fa: 'عملیات', en: 'Actions', ar: 'الإجراءات', ru: 'Действия', tr: 'İşlemler' })}</th>
                  </tr>
                </thead>
                <tbody>
                  {deposits.map((d) => {
                    const st = depStatus(d.status);
                    return (
                      <tr key={d.id}>
                        <td><span class="ltr-num admin-id">#{d.id}</span></td>
                        <td>
                          <strong class="admin-cell-title">{d.userName}</strong>
                          <div class="admin-muted admin-ltr" dir="ltr">{d.userContact}</div>
                        </td>
                        <td class="admin-num-col"><strong class="ltr-num">{usd(d.amountCents)}</strong></td>
                        <td>
                          <div class="admin-cell-title" dir="ltr">{d.method}</div>
                          {d.txId && <div class="admin-muted admin-mono admin-ltr" dir="ltr" title={d.txId}>{d.txId}</div>}
                        </td>
                        <td><span class={`admin-badge ${st.tone}`}>{st.label}</span></td>
                        <td>
                          {d.status === 'pending' || d.status === 'review' ? (
                            <div class="admin-actions">
                              <button type="button" class="btn btn-emerald admin-btn" onClick={() => onApprove(d)}>
                                {L(lang, { fa: 'تأیید', en: 'Approve', ar: 'موافقة', ru: 'Одобрить', tr: 'Onayla' })}
                              </button>
                              <button type="button" class="btn admin-btn admin-btn-danger" onClick={() => onReject(d)}>
                                {L(lang, { fa: 'رد', en: 'Reject', ar: 'رفض', ru: 'Отклонить', tr: 'Reddet' })}
                              </button>
                            </div>
                          ) : (
                            <span class="admin-muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'orders' && <AdminOrdersPanel />}

      {tab === 'users' && (
        <section class="card admin-card">
          <div class="admin-search">
            <SearchIcon size={15} />
            <input
              class="input"
              type="search"
              aria-label={L(lang, { fa: 'جستجوی کاربران', en: 'Search users', ar: 'البحث عن المستخدمين', ru: 'Поиск пользователей', tr: 'Kullanıcı ara' })}
              placeholder={L(lang, { fa: 'جستجو با نام، ایمیل، موبایل یا شناسه…', en: 'Search by name, email, phone or ID…', ar: 'ابحث بالاسم أو البريد أو الهاتف أو المعرّف…', ru: 'Поиск по имени, email, телефону или ID…', tr: 'Ad, e-posta, telefon veya ID ile ara…' })}
              value={userQ}
              onInput={(e) => setUserQ((e.target as HTMLInputElement).value)}
            />
          </div>

          {adjustUser && (
            <form class="admin-adjust" onSubmit={onSubmitAdjust}>
              <div class="admin-adjust-head">
                <strong>
                  {L(lang, { fa: 'تغییر موجودی', en: 'Adjust balance', ar: 'تعديل الرصيد', ru: 'Изменить баланс', tr: 'Bakiyeyi düzenle' })}{' '}
                  · <span class="ltr-num">#{adjustUser.id}</span> · {adjustUser.name}
                </strong>
                <button
                  type="button"
                  class="icon-btn admin-icon-btn"
                  aria-label={L(lang, { fa: 'بستن', en: 'Close', ar: 'إغلاق', ru: 'Закрыть', tr: 'Kapat' })}
                  onClick={() => setAdjustUser(null)}
                >
                  <CloseIcon size={16} />
                </button>
              </div>
              <div class="admin-adjust-grid">
                <div class="field">
                  <label for="adm-adj-kind">{L(lang, { fa: 'نوع تغییر', en: 'Type', ar: 'النوع', ru: 'Тип', tr: 'Tür' })}</label>
                  <Select
                    id="adm-adj-kind"
                    value={adjKind}
                    onChange={(v) => setAdjKind(v as typeof adjKind)}
                    options={ADJ_KINDS.map((k) => ({ value: k.id, label: k.label }))}
                  />
                </div>
                <div class="field">
                  <label for="adm-adj-amount">
                    {adjKind.endsWith('_usd')
                      ? L(lang, { fa: 'مبلغ (دلار)', en: 'Amount (USD)', ar: 'المبلغ (دولار)', ru: 'Сумма (USD)', tr: 'Tutar (USD)' })
                      : L(lang, { fa: 'تعداد امتیاز', en: 'Points', ar: 'عدد النقاط', ru: 'Баллы', tr: 'Puan' })}
                  </label>
                  <input id="adm-adj-amount" class="input admin-ltr-input" type="number" step="0.01" dir="ltr" inputMode="decimal" required value={adjAmount} onInput={(e) => setAdjAmount((e.target as HTMLInputElement).value)} />
                </div>
                <div class="field">
                  <label for="adm-adj-note">{L(lang, { fa: 'یادداشت (اختیاری)', en: 'Note (optional)', ar: 'ملاحظة (اختياري)', ru: 'Комментарий (необязательно)', tr: 'Not (isteğe bağlı)' })}</label>
                  <input id="adm-adj-note" class="input" value={adjNote} onInput={(e) => setAdjNote((e.target as HTMLInputElement).value)} />
                </div>
                <button type="submit" class={`btn admin-btn admin-adjust-submit ${adjKind.startsWith('debit') ? 'admin-btn-danger-solid' : 'btn-navy'}`}>
                  {L(lang, { fa: 'اعمال', en: 'Apply', ar: 'تطبيق', ru: 'Применить', tr: 'Uygula' })}
                </button>
              </div>
            </form>
          )}

          {users.length === 0 ? (
            <div class="admin-empty">{L(lang, { fa: 'کاربری پیدا نشد.', en: 'No users found.', ar: 'لم يتم العثور على مستخدمين.', ru: 'Пользователи не найдены.', tr: 'Kullanıcı bulunamadı.' })}</div>
          ) : (
            <div class="admin-table-wrap" tabIndex={0}>
              <table class="admin-table">
                <thead>
                  <tr>
                    <th scope="col">ID</th>
                    <th scope="col">{L(lang, { fa: 'کاربر', en: 'User', ar: 'المستخدم', ru: 'Пользователь', tr: 'Kullanıcı' })}</th>
                    <th scope="col">{L(lang, { fa: 'نقش / وضعیت', en: 'Role / status', ar: 'الدور / الحالة', ru: 'Роль / статус', tr: 'Rol / durum' })}</th>
                    <th scope="col" class="admin-num-col">{L(lang, { fa: 'موجودی', en: 'Balance', ar: 'الرصيد', ru: 'Баланс', tr: 'Bakiye' })}</th>
                    <th scope="col" class="admin-num-col">{L(lang, { fa: 'امتیاز', en: 'Points', ar: 'النقاط', ru: 'Баллы', tr: 'Puan' })}</th>
                    <th scope="col">{L(lang, { fa: 'عملیات', en: 'Actions', ar: 'الإجراءات', ru: 'Действия', tr: 'İşlemler' })}</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} class={u.status === 'blocked' ? 'admin-row-muted' : ''}>
                      <td><span class="ltr-num admin-id">#{u.id}</span></td>
                      <td>
                        <strong class="admin-cell-title">{u.name}</strong>
                        <div class="admin-muted admin-ltr" dir="ltr">{u.email || u.phone || '—'}</div>
                      </td>
                      <td>
                        <div class="admin-badges">
                          <span class="admin-badge admin-badge--info">{roleLabel(u.role)}</span>
                          <span class={`admin-badge ${u.status === 'blocked' ? 'admin-badge--danger' : 'admin-badge--success'}`}>{userStatusLabel(u.status)}</span>
                        </div>
                      </td>
                      <td class="admin-num-col"><span class="ltr-num">{usd(u.balanceCents)}</span></td>
                      <td class="admin-num-col"><span class="ltr-num">{fmtNum(u.pointsBalance)}</span></td>
                      <td>
                        <div class="admin-actions">
                          <button type="button" class="btn btn-soft admin-btn" onClick={() => setAdjustUser(u)}>
                            {L(lang, { fa: 'تغییر موجودی', en: 'Adjust', ar: 'تعديل', ru: 'Изменить', tr: 'Düzenle' })}
                          </button>
                          {u.id !== user.id && (
                            <button
                              type="button"
                              class={`btn admin-btn ${u.status === 'blocked' ? 'btn-emerald' : 'admin-btn-danger'}`}
                              onClick={() => onToggleBlock(u)}
                            >
                              {u.status === 'blocked'
                                ? L(lang, { fa: 'رفع مسدودی', en: 'Unblock', ar: 'إلغاء الحظر', ru: 'Разблокировать', tr: 'Engeli kaldır' })
                                : L(lang, { fa: 'مسدود کردن', en: 'Block', ar: 'حظر', ru: 'Заблокировать', tr: 'Engelle' })}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'promos' && (
        <div class="admin-two-col">
          <section class="card admin-card">
            <h2 class="admin-card-title">
              {L(lang, { fa: 'ساخت کد هدیه', en: 'New promo / gift code', ar: 'رمز ترويجي / هدية جديد', ru: 'Новый промокод', tr: 'Yeni promosyon / hediye kodu' })}
            </h2>
            <form onSubmit={createPromo}>
              <div class="field">
                <label for="adm-promo-code">{L(lang, { fa: 'کد', en: 'Code', ar: 'الرمز', ru: 'Код', tr: 'Kod' })}</label>
                <input id="adm-promo-code" class="input admin-ltr-input admin-mono" dir="ltr" required autoCapitalize="characters" spellcheck={false} placeholder="YEKTAP50" value={newPromo.code} onInput={(e) => setNewPromo({ ...newPromo, code: (e.target as HTMLInputElement).value.toUpperCase() })} />
              </div>
              <div class="field">
                <label for="adm-promo-en">{L(lang, { fa: 'عنوان (انگلیسی)', en: 'Title (English)', ar: 'العنوان (بالإنجليزية)', ru: 'Название (английский)', tr: 'Başlık (İngilizce)' })}</label>
                <input id="adm-promo-en" class="input" dir="ltr" lang="en" placeholder="Welcome gift — 50 free points" value={newPromo.titleEn} onInput={(e) => setNewPromo({ ...newPromo, titleEn: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label for="adm-promo-fa">{L(lang, { fa: 'عنوان (فارسی)', en: 'Title (Persian)', ar: 'العنوان (بالفارسية)', ru: 'Название (персидский)', tr: 'Başlık (Farsça)' })}</label>
                <input id="adm-promo-fa" class="input" dir="rtl" lang="fa" placeholder="هدیهٔ خوش‌آمد — ۵۰ امتیاز رایگان" value={newPromo.titleFa} onInput={(e) => setNewPromo({ ...newPromo, titleFa: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="admin-field-row">
                <div class="field">
                  <label for="adm-promo-type">{L(lang, { fa: 'نوع جایزه', en: 'Reward type', ar: 'نوع المكافأة', ru: 'Тип награды', tr: 'Ödül türü' })}</label>
                  <Select
                    id="adm-promo-type"
                    value={newPromo.rewardType}
                    onChange={(v) => setNewPromo({ ...newPromo, rewardType: v })}
                    options={[
                      { value: 'points', label: L(lang, { fa: 'امتیاز', en: 'Points', ar: 'نقاط', ru: 'Баллы', tr: 'Puan' }) },
                      { value: 'wallet', label: L(lang, { fa: 'موجودی کیف پول (سنت)', en: 'Wallet credit (cents)', ar: 'رصيد المحفظة (سنت)', ru: 'Баланс кошелька (центы)', tr: 'Cüzdan bakiyesi (sent)' }) },
                    ]}
                  />
                </div>
                <div class="field">
                  <label for="adm-promo-val">
                    {newPromo.rewardType === 'wallet'
                      ? L(lang, { fa: 'مقدار (سنت)', en: 'Value (cents)', ar: 'القيمة (سنت)', ru: 'Значение (центы)', tr: 'Değer (sent)' })
                      : L(lang, { fa: 'مقدار (امتیاز)', en: 'Value (points)', ar: 'القيمة (نقاط)', ru: 'Значение (баллы)', tr: 'Değer (puan)' })}
                  </label>
                  <input id="adm-promo-val" class="input admin-ltr-input" type="number" dir="ltr" inputMode="numeric" required value={newPromo.rewardValue} onInput={(e) => setNewPromo({ ...newPromo, rewardValue: (e.target as HTMLInputElement).value })} />
                </div>
              </div>
              <div class="field">
                <label for="adm-promo-max">{L(lang, { fa: 'حداکثر دفعات استفاده', en: 'Max uses', ar: 'الحد الأقصى للاستخدام', ru: 'Лимит активаций', tr: 'Maksimum kullanım' })}</label>
                <input id="adm-promo-max" class="input admin-ltr-input" type="number" dir="ltr" inputMode="numeric" required value={newPromo.maxUses} onInput={(e) => setNewPromo({ ...newPromo, maxUses: (e.target as HTMLInputElement).value })} />
              </div>
              <label class="admin-check">
                <input type="checkbox" checked={newPromo.featured} onChange={(e) => setNewPromo({ ...newPromo, featured: (e.target as HTMLInputElement).checked })} />
                <span>{L(lang, { fa: 'نمایش در بنر هدیهٔ صفحهٔ خانه', en: 'Show in the Home gift banner', ar: 'عرض في لافتة الهدايا بالصفحة الرئيسية', ru: 'Показывать в подарочном баннере на главной', tr: 'Ana sayfa hediye afişinde göster' })}</span>
              </label>
              <button type="submit" class="btn btn-navy admin-btn admin-btn-block">
                <PlusIcon size={15} />
                <span>{L(lang, { fa: 'ساخت کد', en: 'Create code', ar: 'إنشاء الرمز', ru: 'Создать код', tr: 'Kod oluştur' })}</span>
              </button>
            </form>
          </section>

          <section class="card admin-card">
            <h2 class="admin-card-title">
              {L(lang, { fa: 'کدهای موجود', en: 'Existing codes', ar: 'الرموز الحالية', ru: 'Существующие коды', tr: 'Mevcut kodlar' })}{' '}
              <span class="admin-count ltr-num">{fmtNum(promos.length)}</span>
            </h2>
            {promos.length === 0 ? (
              <div class="admin-empty">{L(lang, { fa: 'هنوز کد هدیه‌ای ساخته نشده است.', en: 'No promo codes yet.', ar: 'لا توجد رموز هدايا بعد.', ru: 'Промокодов пока нет.', tr: 'Henüz promosyon kodu yok.' })}</div>
            ) : (
              <ul class="admin-promo-list" role="list">
                {promos.map((p) => (
                  <li key={p.id} class={`admin-promo ${p.active ? '' : 'admin-row-muted'}`}>
                    <div class="admin-promo-main">
                      <div class="admin-promo-top">
                        <strong class="admin-mono" dir="ltr">{p.code}</strong>
                        <span class="admin-promo-reward ltr-num">
                          {p.rewardType === 'wallet' ? usd(p.rewardValue) : `${fmtNum(p.rewardValue)} ${tr(lang, 'pts')}`}
                        </span>
                      </div>
                      <div class="admin-badges">
                        <span class={`admin-badge ${p.active ? 'admin-badge--success' : 'admin-badge--neutral'}`}>
                          {p.active
                            ? L(lang, { fa: 'فعال', en: 'Active', ar: 'نشط', ru: 'Активен', tr: 'Aktif' })
                            : L(lang, { fa: 'غیرفعال', en: 'Disabled', ar: 'معطّل', ru: 'Отключён', tr: 'Devre dışı' })}
                        </span>
                        {p.featured && (
                          <span class="admin-badge admin-badge--info">{L(lang, { fa: 'ویژه', en: 'Featured', ar: 'مميّز', ru: 'В баннере', tr: 'Öne çıkan' })}</span>
                        )}
                        <span class="admin-muted">
                          {L(lang, { fa: 'استفاده', en: 'Used', ar: 'مستخدم', ru: 'Использовано', tr: 'Kullanım' })}{' '}
                          <span class="ltr-num">{fmtNum(p.usedCount)}/{fmtNum(p.maxUses)}</span>
                        </span>
                      </div>
                    </div>
                    <div class="admin-actions">
                      <button type="button" class="btn btn-soft admin-btn" onClick={() => togglePromo(p, { featured: !p.featured })}>
                        {p.featured
                          ? L(lang, { fa: 'حذف از بنر', en: 'Unfeature', ar: 'إزالة التمييز', ru: 'Убрать из баннера', tr: 'Öne çıkarmayı kaldır' })
                          : L(lang, { fa: 'ویژه کن', en: 'Feature', ar: 'تمييز', ru: 'В баннер', tr: 'Öne çıkar' })}
                      </button>
                      <button type="button" class="btn btn-soft admin-btn" onClick={() => togglePromo(p, { active: !p.active })}>
                        {p.active
                          ? L(lang, { fa: 'غیرفعال کن', en: 'Disable', ar: 'تعطيل', ru: 'Отключить', tr: 'Devre dışı bırak' })
                          : L(lang, { fa: 'فعال کن', en: 'Enable', ar: 'تفعيل', ru: 'Включить', tr: 'Etkinleştir' })}
                      </button>
                      <button type="button" class="btn admin-btn admin-btn-danger" onClick={() => onDeletePromo(p)}>
                        {L(lang, { fa: 'حذف', en: 'Delete', ar: 'حذف', ru: 'Удалить', tr: 'Sil' })}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === 'settings' && (
        <div class="admin-two-col">
          <section class="card admin-card">
            <h2 class="admin-card-title">
              {L(lang, { fa: 'قیمت‌گذاری، پرداخت و درگاه‌ها', en: 'Pricing, payments & gateways', ar: 'التسعير والدفع والبوابات', ru: 'Цены, оплата и шлюзы', tr: 'Fiyatlandırma, ödeme ve ağ geçitleri' })}
            </h2>
            <form onSubmit={saveSettings}>
              <fieldset class="admin-fieldset">
                <legend>{L(lang, { fa: 'سود افزوده', en: 'Markups', ar: 'هوامش الربح', ru: 'Наценки', tr: 'Kâr marjları' })}</legend>
                <div class="admin-field-row admin-field-row--3">
                  {settingField(L(lang, { fa: 'شماره مجازی ٪', en: 'Virtual numbers %', ar: 'الأرقام الافتراضية ٪', ru: 'Вирт. номера, %', tr: 'Sanal numara %' }), 'markupPercent', 30)}
                  {settingField(L(lang, { fa: 'شبکه‌های اجتماعی ٪', en: 'Social media %', ar: 'التواصل الاجتماعي ٪', ru: 'Соцсети, %', tr: 'Sosyal medya %' }), 'smmMarkupPercent', 25)}
                  {settingField(L(lang, { fa: 'حساب‌های دیجیتال ٪', en: 'Digital accounts %', ar: 'الحسابات الرقمية ٪', ru: 'Цифровые аккаунты, %', tr: 'Dijital hesap %' }), 'digitalMarkupPercent', 25)}
                </div>
              </fieldset>

              <fieldset class="admin-fieldset">
                <legend>{L(lang, { fa: 'نرخ‌ها', en: 'Rates', ar: 'الأسعار', ru: 'Курсы', tr: 'Kurlar' })}</legend>
                <div class="admin-field-row">
                  {settingField(L(lang, { fa: 'افغانی به ازای ۱ دلار', en: 'AFG per 1 USD', ar: 'أفغاني لكل 1 دولار', ru: 'AFG за 1 USD', tr: '1 USD başına AFG' }), 'afnPerUsd', 70)}
                  {settingField(L(lang, { fa: 'امتیاز به ازای ۱ دلار', en: 'Points per 1 USD', ar: 'نقاط لكل 1 دولار', ru: 'Баллов за 1 USD', tr: '1 USD başına puan' }), 'pointsPerUsd', 100)}
                </div>
              </fieldset>

              <fieldset class="admin-fieldset">
                <legend>{L(lang, { fa: 'دریافت پرداخت', en: 'Payment receiving', ar: 'استلام المدفوعات', ru: 'Приём платежей', tr: 'Ödeme alma' })}</legend>
                {textSetting('Binance Pay UID', 'binanceUid')}
                {textSetting(L(lang, { fa: 'آدرس تتر (BEP20)', en: 'USDT (BEP20) address', ar: 'عنوان تيثر (BEP20)', ru: 'Адрес USDT (BEP20)', tr: 'USDT (BEP20) adresi' }), 'usdtBep20')}
                {textSetting(L(lang, { fa: 'آدرس یواس‌دی‌سی (BEP20)', en: 'USDC (BEP20) address', ar: 'عنوان يو إس دي سي (BEP20)', ru: 'Адрес USDC (BEP20)', tr: 'USDC (BEP20) adresi' }), 'usdcBep20')}
              </fieldset>

              <fieldset class="admin-fieldset">
                <legend>{L(lang, { fa: 'کلیدهای دسترسی سرویس‌ها', en: 'API keys', ar: 'مفاتيح الوصول للخدمات', ru: 'API-ключи', tr: 'API anahtarları' })}</legend>
                {secretField('ProSMM', 'prosmmApiKey', 'hasProsmmApiKey', '••••••••')}
                {secretField('ProdSeller', 'prodsellerApiKey', 'hasProdsellerApiKey', 'psk_…')}
                {secretField('HesabPay', 'hesabpayApiKey', 'hasHesabpayApiKey', 'Base64 API-KEY…')}
                {secretField('SecondNumber', 'providerApiKey', 'hasProviderApiKey', '••••••••')}
              </fieldset>

              <button type="submit" class="btn btn-navy admin-btn admin-btn-block">
                {tr(lang, 'save')}
              </button>
            </form>
          </section>

          <section class="card admin-card">
            <h2 class="admin-card-title">
              {L(lang, { fa: 'اعلان همگانی', en: 'Broadcast notification', ar: 'إشعار جماعي', ru: 'Рассылка', tr: 'Toplu bildirim' })}
            </h2>
            <p class="admin-card-sub">
              {L(lang, {
                fa: 'برای همه کاربران فعال ارسال می‌شود. کاربران غیرفارسی‌زبان نسخهٔ انگلیسی را می‌بینند.',
                en: 'Sent to every active user. Non-Persian users see the English version.',
                ar: 'يُرسل إلى جميع المستخدمين النشطين. يرى غير الناطقين بالفارسية النسخة الإنجليزية.',
                ru: 'Отправляется всем активным пользователям. Все, кроме персоязычных, видят английскую версию.',
                tr: 'Tüm aktif kullanıcılara gönderilir. Farsça dışındaki kullanıcılar İngilizce sürümü görür.',
              })}
            </p>
            <form onSubmit={onSendBroadcast}>
              <div class="field">
                <label for="adm-bc-ten">{L(lang, { fa: 'عنوان (انگلیسی)', en: 'Title (English)', ar: 'العنوان (بالإنجليزية)', ru: 'Заголовок (английский)', tr: 'Başlık (İngilizce)' })}</label>
                <input id="adm-bc-ten" class="input" dir="ltr" lang="en" required value={broadcast.titleEn} onInput={(e) => setBroadcast({ ...broadcast, titleEn: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label for="adm-bc-tfa">{L(lang, { fa: 'عنوان (فارسی)', en: 'Title (Persian)', ar: 'العنوان (بالفارسية)', ru: 'Заголовок (персидский)', tr: 'Başlık (Farsça)' })}</label>
                <input id="adm-bc-tfa" class="input" dir="rtl" lang="fa" value={broadcast.titleFa} onInput={(e) => setBroadcast({ ...broadcast, titleFa: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label for="adm-bc-ben">{L(lang, { fa: 'متن پیام (انگلیسی)', en: 'Message (English)', ar: 'نص الرسالة (بالإنجليزية)', ru: 'Текст (английский)', tr: 'Mesaj (İngilizce)' })}</label>
                <input id="adm-bc-ben" class="input" dir="ltr" lang="en" required value={broadcast.bodyEn} onInput={(e) => setBroadcast({ ...broadcast, bodyEn: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label for="adm-bc-bfa">{L(lang, { fa: 'متن پیام (فارسی)', en: 'Message (Persian)', ar: 'نص الرسالة (بالفارسية)', ru: 'Текст (персидский)', tr: 'Mesaj (Farsça)' })}</label>
                <input id="adm-bc-bfa" class="input" dir="rtl" lang="fa" value={broadcast.bodyFa} onInput={(e) => setBroadcast({ ...broadcast, bodyFa: (e.target as HTMLInputElement).value })} />
              </div>
              <button type="submit" class="btn btn-primary admin-btn admin-btn-block">
                {L(lang, { fa: 'ارسال به همه کاربران فعال', en: 'Send to all active users', ar: 'إرسال إلى جميع المستخدمين النشطين', ru: 'Отправить всем активным', tr: 'Tüm aktif kullanıcılara gönder' })}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
