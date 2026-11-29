import { useState, useEffect, useCallback } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, formatMoneyCents } from '../../i18n';
import { RefreshIcon, PlusIcon } from '../../components/Icons';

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
  const { user, lang, currency, afnPerUsd, showToast, refreshBootstrap } = useStore();
  const isFa = lang === 'fa';
  const [tab, setTab] = useState<AdminTab>('overview');

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [deposits, setDeposits] = useState<DepositRow[]>([]);
  const [depFilter, setDepFilter] = useState<'pending_all' | 'all'>('pending_all');

  const [orders, setOrders] = useState<{ numbers: Record<string, unknown>[]; smm: Record<string, unknown>[]; digital?: Record<string, unknown>[] }>({ numbers: [], smm: [], digital: [] });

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
      } else if (tab === 'orders') {
        setOrders(await api.get('/api/admin/orders'));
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
      showToast(err instanceof Error ? err.message : 'Admin load failed');
    }
  }, [tab, depFilter, userQ, showToast]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  if (user?.role !== 'owner' && user?.role !== 'admin') {
    return <div class="card empty-box">{isFa ? 'دسترسی محدود به مدیران است.' : 'Administrator access required.'}</div>;
  }

  const syncSmm = async () => {
    setSyncing(true);
    try {
      const res = await api.post<{ count: number }>('/api/admin/sync-smm');
      showToast(isFa ? `${res.count.toLocaleString()} سرویس همگام‌سازی شد` : `Synced ${res.count.toLocaleString()} services`);
      loadTab();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const resolveDeposit = async (id: number, action: 'approve' | 'reject') => {
    try {
      await api.post(`/api/admin/deposits/${id}/resolve`, { action });
      showToast(action === 'approve' ? 'Deposit approved' : 'Deposit rejected');
      loadTab();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed');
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
      showToast(isFa ? 'تغییر موجودی اعمال شد' : 'Balance/points adjusted');
      setAdjustUser(null);
      setAdjNote('');
      loadTab();
      refreshBootstrap();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Adjustment failed');
    }
  };

  const toggleUserStatus = async (u: AdminUserRow, patch: { status?: string; role?: string }) => {
    try {
      await api.post(`/api/admin/users/${u.id}/status`, patch);
      showToast(isFa ? 'وضعیت کاربر بروزرسانی شد' : 'User updated');
      loadTab();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed');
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
      showToast(isFa ? 'کد هدیه ساخته شد' : 'Promo code created');
      loadTab();
      refreshBootstrap();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Create failed');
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
      showToast(isFa ? 'تنظیمات ذخیره شد' : 'Settings saved');
      loadTab();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const sendBroadcast = async (e: Event) => {
    e.preventDefault();
    try {
      const res = await api.post<{ sent: number }>('/api/admin/broadcast', broadcast);
      setBroadcast({ titleEn: '', titleFa: '', bodyEn: '', bodyFa: '' });
      showToast(isFa ? `اعلان برای ${res.sent} کاربر ارسال شد` : `Broadcast sent to ${res.sent} users`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Broadcast failed');
    }
  };

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'overview', label: isFa ? 'نمای کلی و درگاه‌ها' : 'Overview & Gateways' },
    { id: 'deposits', label: isFa ? 'صف واریزها' : 'Deposits' },
    { id: 'orders', label: isFa ? 'سفارش‌ها' : 'Orders' },
    { id: 'users', label: isFa ? 'کاربران و کیف پول' : 'Users & Wallets' },
    { id: 'promos', label: isFa ? 'کدهای هدیه' : 'Promo Codes' },
    { id: 'settings', label: isFa ? 'تنظیمات و اعلان' : 'Settings & Broadcast' },
  ];

  return (
    <div>
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'admin_title')}</h1>
          <p>{isFa ? 'مدیریت کامل مشتریان، واریزها، سفارش‌ها، کدهای هدیه و درگاه‌ها' : 'Manage customers, deposits, orders, promo codes, and API gateways'}</p>
        </div>
        <button type="button" class="btn btn-soft btn-sm" onClick={loadTab}>
          <RefreshIcon size={14} />
          <span>{tr(lang, 'refresh')}</span>
        </button>
      </div>

      <div class="seg-bar">
        {tabs.map((t) => (
          <button key={t.id} type="button" class={`seg-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && overview && (
        <>
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label">{isFa ? 'کل کاربران' : 'Total Users'}</div>
              <div class="kpi-val">{overview.stats.userCount}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">{isFa ? 'فروش کل' : 'Total Revenue'}</div>
              <div class="kpi-val">{formatMoneyCents(overview.stats.totalRevenueCents, currency, afnPerUsd, lang)}</div>
              <div class="kpi-sub">
                {isFa ? 'سود خالص' : 'Profit'}: {formatMoneyCents(overview.stats.totalCommissionCents, currency, afnPerUsd, lang)}
              </div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">{isFa ? 'سفارش‌ها' : 'Orders'}</div>
              <div class="kpi-val">{overview.stats.totalOrders}</div>
              <div class="kpi-sub">
                VN: {overview.stats.vnOrders} · Social: {overview.stats.smmOrders}
              </div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">{isFa ? 'واریز در انتظار' : 'Pending Deposits'}</div>
              <div class="kpi-val">{overview.stats.pendingDeposits}</div>
              <div class="kpi-sub">
                {isFa ? 'مجموع کیف پول‌ها' : 'Wallet Float'}: {formatMoneyCents(overview.stats.totalUserBalancesCents, currency, afnPerUsd, lang)}
              </div>
            </div>
          </div>

          <div class="two-col">
            <div class="card">
              <h3 style={{ margin: '0 0 8px', fontSize: '15.5px', fontWeight: 800 }}>ProSMM (Social Media)</h3>
              <div style={{ fontSize: '22px', fontWeight: 900, color: 'var(--sky-600)' }}>
                {overview.proSmmBalance !== null ? `$${Number(overview.proSmmBalance).toFixed(2)}` : isFa ? 'تنظیم نشده' : 'Not connected'}
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--ink-3)', margin: '6px 0 14px' }}>
                {overview.smmCatalogCount.toLocaleString()} {isFa ? 'سرویس فعال در کاتالوگ' : 'active services cached'} · +{overview.markups.smm}%
              </div>
              <button type="button" class="btn btn-navy" disabled={syncing} onClick={syncSmm}>
                <RefreshIcon size={14} />
                <span>{syncing ? (isFa ? 'در حال همگام‌سازی…' : 'Syncing…') : isFa ? 'همگام‌سازی کاتالوگ ProSMM' : 'Sync ProSMM Catalog'}</span>
              </button>
            </div>

            <div class="card">
              <h3 style={{ margin: '0 0 8px', fontSize: '15.5px', fontWeight: 800 }}>SecondNumber (Virtual Numbers)</h3>
              <div style={{ fontSize: '22px', fontWeight: 900, color: 'var(--emerald)' }}>
                {overview.gatewayBalance !== null ? `$${Number(overview.gatewayBalance).toFixed(2)}` : isFa ? 'تنظیم نشده' : 'Not connected'}
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--ink-3)', marginTop: '6px' }}>
                Markup: +{overview.markups.vn}% · 1 USD = {overview.afnPerUsd} AFG
              </div>
            </div>

            <div class="card">
              <h3 style={{ margin: '0 0 8px', fontSize: '15.5px', fontWeight: 800 }}>ProdSeller (Digital Accounts)</h3>
              <div style={{ fontSize: '22px', fontWeight: 900, color: 'var(--violet)' }}>
                {overview.prodSellerBalance !== null ? `$${Number(overview.prodSellerBalance).toFixed(2)}` : isFa ? 'تنظیم نشده' : 'Not connected'}
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--ink-3)', marginTop: '6px' }}>
                Markup: +{overview.markups.digital ?? 25}%{overview.prodSellerMembership ? ` · Tier: ${overview.prodSellerMembership}` : ''}
              </div>
            </div>
          </div>
        </>
      )}

      {tab === 'deposits' && (
        <div class="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800 }}>{isFa ? 'درخواست‌های واریز' : 'Deposit Requests'}</h3>
            <div class="seg-bar" style={{ marginBottom: 0 }}>
              <button type="button" class={`seg-btn ${depFilter === 'pending_all' ? 'active' : ''}`} onClick={() => setDepFilter('pending_all')}>
                {isFa ? 'در انتظار' : 'Pending / Review'}
              </button>
              <button type="button" class={`seg-btn ${depFilter === 'all' ? 'active' : ''}`} onClick={() => setDepFilter('all')}>
                {isFa ? 'همه' : 'All'}
              </button>
            </div>
          </div>

          {deposits.length === 0 ? (
            <div class="empty-box">{isFa ? 'واریزی در این لیست نیست.' : 'No deposits in queue.'}</div>
          ) : (
            <div class="list-stack">
              {deposits.map((d) => (
                <div key={d.id} class="item-row">
                  <div>
                    <strong>#{d.id} · {d.userName}</strong> <span style={{ color: 'var(--ink-3)', fontSize: '12px' }}>({d.userContact})</span>
                    <div style={{ fontSize: '12.5px', color: 'var(--ink-2)', marginTop: '2px' }} dir="ltr">
                      ${(d.amountCents / 100).toFixed(2)} · {d.method} {d.txId ? `· Tx: ${d.txId}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span class={`badge ${d.status === 'approved' ? 'badge-live' : d.status === 'rejected' ? 'badge-danger' : 'badge-soon'}`}>
                      {d.status}
                    </span>
                    {(d.status === 'pending' || d.status === 'review') && (
                      <>
                        <button type="button" class="btn btn-emerald btn-sm" onClick={() => resolveDeposit(d.id, 'approve')}>
                          {isFa ? 'تایید' : 'Approve'}
                        </button>
                        <button type="button" class="btn btn-danger btn-sm" onClick={() => resolveDeposit(d.id, 'reject')}>
                          {isFa ? 'رد' : 'Reject'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div class="two-col">
          <div class="card">
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800 }}>
              {isFa ? 'شماره مجازی' : 'Virtual Numbers'} ({orders.numbers.length})
            </h3>
            <div class="list-stack">
              {orders.numbers.length === 0 ? (
                <div class="empty-box">—</div>
              ) : (
                orders.numbers.map((o) => (
                  <div key={String(o.id)} class="item-row" style={{ padding: '10px 12px' }}>
                    <div>
                      <strong dir="ltr">+{String(o.phoneNumber)}</strong> · {String(o.serviceCode)}
                      <div style={{ fontSize: '12px', color: 'var(--ink-3)' }}>{String(o.userName)}</div>
                    </div>
                    <span class="badge badge-sky">{String(o.status)}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div class="card">
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800 }}>
              {isFa ? 'شبکه‌های اجتماعی' : 'Social Media'} ({orders.smm.length})
            </h3>
            <div class="list-stack">
              {orders.smm.length === 0 ? (
                <div class="empty-box">—</div>
              ) : (
                orders.smm.map((s) => (
                  <div key={String(s.id)} class="item-row" style={{ padding: '10px 12px' }}>
                    <div>
                      <strong dir="ltr">#{String(s.providerOrderId)}</strong> · ×{String(s.quantity)}
                      <div style={{ fontSize: '12px', color: 'var(--ink-3)' }}>{String(s.userName)}</div>
                    </div>
                    <span class="badge badge-sky">{String(s.status)}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div class="card">
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800 }}>
              {isFa ? 'حساب‌های دیجیتال' : 'Digital Accounts'} ({(orders.digital || []).length})
            </h3>
            <div class="list-stack">
              {(orders.digital || []).length === 0 ? (
                <div class="empty-box">—</div>
              ) : (
                (orders.digital || []).map((d) => (
                  <div key={String(d.id)} class="item-row" style={{ padding: '10px 12px' }}>
                    <div>
                      <strong>{String(d.productName)}</strong> · ×{String(d.quantity)}
                      <div style={{ fontSize: '12px', color: 'var(--ink-3)' }}>{String(d.userName)}</div>
                    </div>
                    <span class="badge badge-live">{String(d.status)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div class="card">
          <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
            <input
              class="input"
              placeholder={isFa ? 'جستجو با نام، ایمیل، موبایل یا ID…' : 'Search by name, email, phone, or ID…'}
              value={userQ}
              onInput={(e) => setUserQ((e.target as HTMLInputElement).value)}
            />
          </div>

          {adjustUser && (
            <form
              onSubmit={submitAdjust}
              style={{
                padding: '14px 16px',
                borderRadius: '14px',
                background: 'var(--sky-50)',
                border: '1px solid var(--sky-200)',
                marginBottom: '14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <strong>Adjust #{adjustUser.id} · {adjustUser.name}</strong>
                <button type="button" class="btn btn-soft btn-sm" onClick={() => setAdjustUser(null)}>
                  {isFa ? 'بستن' : 'Close'}
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px', alignItems: 'end' }}>
                <select class="select" value={adjKind} onChange={(e) => setAdjKind((e.target as HTMLSelectElement).value as typeof adjKind)}>
                  <option value="credit_usd">Credit USD (+)</option>
                  <option value="debit_usd">Debit USD (-)</option>
                  <option value="credit_points">Credit Points (+)</option>
                  <option value="debit_points">Debit Points (-)</option>
                </select>
                <input class="input" type="number" step="0.01" dir="ltr" required value={adjAmount} onInput={(e) => setAdjAmount((e.target as HTMLInputElement).value)} />
                <input class="input" placeholder="Note" value={adjNote} onInput={(e) => setAdjNote((e.target as HTMLInputElement).value)} />
                <button type="submit" class="btn btn-navy">
                  Apply
                </button>
              </div>
            </form>
          )}

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{isFa ? 'کاربر' : 'User'}</th>
                  <th>{isFa ? 'نقش / وضعیت' : 'Role / Status'}</th>
                  <th>{isFa ? 'موجودی' : 'Balance'}</th>
                  <th>{isFa ? 'امتیاز' : 'Points'}</th>
                  <th>{isFa ? 'عملیات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>#{u.id}</td>
                    <td>
                      <strong>{u.name}</strong>
                      <div style={{ fontSize: '12px', color: 'var(--ink-3)' }} dir="ltr">{u.email || u.phone}</div>
                    </td>
                    <td>
                      <span class={`badge ${u.status === 'blocked' ? 'badge-danger' : 'badge-sky'}`}>
                        {u.role} · {u.status}
                      </span>
                    </td>
                    <td>${(u.balanceCents / 100).toFixed(2)}</td>
                    <td>{u.pointsBalance.toLocaleString()}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button type="button" class="btn btn-navy btn-sm" onClick={() => setAdjustUser(u)}>
                          {isFa ? 'تغییر موجودی' : 'Adjust'}
                        </button>
                        {u.id !== user.id && (
                          <button
                            type="button"
                            class={`btn btn-sm ${u.status === 'blocked' ? 'btn-emerald' : 'btn-danger'}`}
                            onClick={() => toggleUserStatus(u, { status: u.status === 'blocked' ? 'active' : 'blocked' })}
                          >
                            {u.status === 'blocked' ? (isFa ? 'رفع مسدودی' : 'Unblock') : isFa ? 'مسدود' : 'Block'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'promos' && (
        <div class="two-col">
          <section class="card">
            <h3 style={{ margin: '0 0 12px', fontSize: '15.5px', fontWeight: 800 }}>
              {isFa ? 'ساخت کد هدیه جدید' : 'Create Promo / Gift Code'}
            </h3>
            <form onSubmit={createPromo}>
              <div class="field">
                <label>Code</label>
                <input class="input" dir="ltr" required placeholder="YEKTAP50" value={newPromo.code} onInput={(e) => setNewPromo({ ...newPromo, code: (e.target as HTMLInputElement).value.toUpperCase() })} />
              </div>
              <div class="field">
                <label>Title (English)</label>
                <input class="input" placeholder="Welcome Gift — 50 Free Points" value={newPromo.titleEn} onInput={(e) => setNewPromo({ ...newPromo, titleEn: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label>عنوان (فارسی)</label>
                <input class="input" placeholder="هدیه خوش‌آمدگویی — ۵۰ امتیاز رایگان" value={newPromo.titleFa} onInput={(e) => setNewPromo({ ...newPromo, titleFa: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="two-col" style={{ gap: '10px' }}>
                <div class="field">
                  <label>Reward Type</label>
                  <select class="select" value={newPromo.rewardType} onChange={(e) => setNewPromo({ ...newPromo, rewardType: (e.target as HTMLSelectElement).value })}>
                    <option value="points">Points</option>
                    <option value="wallet">Wallet (cents)</option>
                  </select>
                </div>
                <div class="field">
                  <label>Value ({newPromo.rewardType === 'wallet' ? 'cents' : 'pts'})</label>
                  <input class="input" type="number" dir="ltr" required value={newPromo.rewardValue} onInput={(e) => setNewPromo({ ...newPromo, rewardValue: (e.target as HTMLInputElement).value })} />
                </div>
              </div>
              <div class="field">
                <label>Max Uses</label>
                <input class="input" type="number" dir="ltr" required value={newPromo.maxUses} onInput={(e) => setNewPromo({ ...newPromo, maxUses: (e.target as HTMLInputElement).value })} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', marginBottom: '12px' }}>
                <input type="checkbox" checked={newPromo.featured} onChange={(e) => setNewPromo({ ...newPromo, featured: (e.target as HTMLInputElement).checked })} />
                <span>{isFa ? 'نمایش در بنر بالای صفحه خانه' : 'Show in Home featured gift banner'}</span>
              </label>
              <button type="submit" class="btn btn-navy" style={{ width: '100%' }}>
                <PlusIcon size={15} />
                <span>{isFa ? 'ایجاد کد هدیه' : 'Create Code'}</span>
              </button>
            </form>
          </section>

          <section class="card">
            <h3 style={{ margin: '0 0 12px', fontSize: '15.5px', fontWeight: 800 }}>
              {isFa ? 'کدهای موجود' : 'Existing Codes'} ({promos.length})
            </h3>
            {promos.length === 0 ? (
              <div class="empty-box">{isFa ? 'هنوز کد هدیه‌ای ساخته نشده است.' : 'No promo codes yet.'}</div>
            ) : (
              <div class="list-stack">
                {promos.map((p) => (
                  <div key={p.id} class="item-row">
                    <div>
                      <strong dir="ltr">{p.code}</strong> · {p.rewardType === 'wallet' ? `$${(p.rewardValue / 100).toFixed(2)}` : `${p.rewardValue} pts`}
                      <div style={{ fontSize: '12px', color: 'var(--ink-3)' }}>
                        {p.usedCount}/{p.maxUses} used · {p.featured ? 'Featured' : 'Standard'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button type="button" class="btn btn-soft btn-sm" onClick={() => togglePromo(p, { featured: !p.featured })}>
                        {p.featured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button type="button" class="btn btn-soft btn-sm" onClick={() => togglePromo(p, { active: !p.active })}>
                        {p.active ? 'Disable' : 'Enable'}
                      </button>
                      <button type="button" class="btn btn-danger btn-sm" onClick={() => deletePromo(p.id)}>
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'settings' && (
        <div class="two-col">
          <section class="card">
            <h3 style={{ margin: '0 0 12px', fontSize: '15.5px', fontWeight: 800 }}>
              {isFa ? 'تنظیمات قیمت، درگاه و پرداخت' : 'Pricing, Payment & API Gateways'}
            </h3>
            <form onSubmit={saveSettings}>
              <div class="two-col" style={{ gap: '10px' }}>
                <div class="field">
                  <label>VN Markup %</label>
                  <input class="input" type="number" dir="ltr" value={String(settings.markupPercent ?? 30)} onInput={(e) => setSettings({ ...settings, markupPercent: (e.target as HTMLInputElement).value })} />
                </div>
                <div class="field">
                  <label>Social Markup %</label>
                  <input class="input" type="number" dir="ltr" value={String(settings.smmMarkupPercent ?? 25)} onInput={(e) => setSettings({ ...settings, smmMarkupPercent: (e.target as HTMLInputElement).value })} />
                </div>
              </div>
              <div class="field">
                <label>Digital Accounts Markup %</label>
                <input class="input" type="number" dir="ltr" value={String(settings.digitalMarkupPercent ?? 25)} onInput={(e) => setSettings({ ...settings, digitalMarkupPercent: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="two-col" style={{ gap: '10px' }}>
                <div class="field">
                  <label>AFG per 1 USD</label>
                  <input class="input" type="number" dir="ltr" value={String(settings.afnPerUsd ?? 70)} onInput={(e) => setSettings({ ...settings, afnPerUsd: (e.target as HTMLInputElement).value })} />
                </div>
                <div class="field">
                  <label>Points per 1 USD</label>
                  <input class="input" type="number" dir="ltr" value={String(settings.pointsPerUsd ?? 100)} onInput={(e) => setSettings({ ...settings, pointsPerUsd: (e.target as HTMLInputElement).value })} />
                </div>
              </div>
              <div class="field">
                <label>Binance Pay UID</label>
                <input class="input" dir="ltr" value={String(settings.binanceUid ?? '')} onInput={(e) => setSettings({ ...settings, binanceUid: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label>USDT (BEP20) Address</label>
                <input class="input" dir="ltr" value={String(settings.usdtBep20 ?? '')} onInput={(e) => setSettings({ ...settings, usdtBep20: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label>USDC (BEP20) Address</label>
                <input class="input" dir="ltr" value={String(settings.usdcBep20 ?? '')} onInput={(e) => setSettings({ ...settings, usdcBep20: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label>ProSMM API Key {settings.hasProsmmApiKey ? '(Configured — leave blank to keep)' : ''}</label>
                <input class="input" type="password" dir="ltr" placeholder="••••••••" onInput={(e) => setSettings({ ...settings, prosmmApiKey: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label>ProdSeller API Key {settings.hasProdsellerApiKey ? '(Configured — leave blank to keep)' : ''}</label>
                <input class="input" type="password" dir="ltr" placeholder="psk_..." onInput={(e) => setSettings({ ...settings, prodsellerApiKey: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label>HesabPay API Key {settings.hasHesabpayApiKey ? '(Configured — leave blank to keep)' : ''}</label>
                <input class="input" type="password" dir="ltr" placeholder="Base64 API-KEY…" onInput={(e) => setSettings({ ...settings, hesabpayApiKey: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label>SecondNumber API Key {settings.hasProviderApiKey ? '(Configured — leave blank to keep)' : ''}</label>
                <input class="input" type="password" dir="ltr" placeholder="••••••••" onInput={(e) => setSettings({ ...settings, providerApiKey: (e.target as HTMLInputElement).value })} />
              </div>
              <button type="submit" class="btn btn-navy" style={{ width: '100%' }}>
                {tr(lang, 'save')}
              </button>
            </form>
          </section>

          <section class="card">
            <h3 style={{ margin: '0 0 12px', fontSize: '15.5px', fontWeight: 800 }}>
              {isFa ? 'ارسال اعلان همگانی به همه کاربران' : 'Broadcast Notification'}
            </h3>
            <form onSubmit={sendBroadcast}>
              <div class="field">
                <label>Title (EN)</label>
                <input class="input" required value={broadcast.titleEn} onInput={(e) => setBroadcast({ ...broadcast, titleEn: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label>عنوان (فارسی)</label>
                <input class="input" value={broadcast.titleFa} onInput={(e) => setBroadcast({ ...broadcast, titleFa: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label>Message (EN)</label>
                <input class="input" required value={broadcast.bodyEn} onInput={(e) => setBroadcast({ ...broadcast, bodyEn: (e.target as HTMLInputElement).value })} />
              </div>
              <div class="field">
                <label>متن پیام (فارسی)</label>
                <input class="input" value={broadcast.bodyFa} onInput={(e) => setBroadcast({ ...broadcast, bodyFa: (e.target as HTMLInputElement).value })} />
              </div>
              <button type="submit" class="btn btn-primary" style={{ width: '100%' }}>
                {isFa ? 'ارسال اعلان' : 'Send to All Active Users'}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
