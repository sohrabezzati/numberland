import type { ComponentChildren } from 'preact';
import { useState, useMemo, useEffect, useRef } from 'preact/hooks';
import { useStore } from '../state/store';
import { SERVICE_REGISTRY } from '../data/servicesRegistry';
import { tr, L } from '../i18n';
import {
  SearchIcon,
  ServiceCategoryIcon,
  CloseIcon,
  ChevronEndIcon,
  HomeIcon,
  WalletIcon,
  PackageIcon,
  UserIcon,
  ShieldIcon,
  MegaphoneIcon,
  PhoneIcon,
} from './Icons';
import { useScrollLock } from '../hooks/useScrollLock';
import { useDialogFocus } from './Sheet';
import { haptic } from '../telegram';

/** Case-insensitive match that also treats Arabic/Persian ي/ی and ك/ک as equal. */
function norm(s: string): string {
  return s.toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/‌/g, ' ').trim();
}

type Item = { key: string; run: () => void };

const SUGGESTIONS = ['Telegram', 'Instagram', 'WhatsApp', 'TikTok'];

export function CommandSearchModal() {
  const { cmdOpen, setCmdOpen, lang, navigate, bootstrap, user, showToast } = useStore();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useScrollLock(cmdOpen);
  useDialogFocus(panelRef, cmdOpen, () => setCmdOpen(false), inputRef);

  useEffect(() => {
    if (cmdOpen) {
      setQuery('');
      setActive(0);
      haptic('light');
    }
  }, [cmdOpen]);

  const q = norm(query);
  const isAdmin = user?.role === 'owner' || user?.role === 'admin';

  const pages = useMemo(() => {
    const all = [
      { key: 'nav_home', path: '/panel', icon: <HomeIcon size={18} /> },
      {
        key: 'nav_wallet',
        path: '/panel/wallet',
        icon: <WalletIcon size={18} />,
      },
      {
        key: 'nav_orders',
        path: '/panel/orders',
        icon: <PackageIcon size={18} />,
      },
      {
        key: 'nav_profile',
        path: '/panel/profile',
        icon: <UserIcon size={18} />,
      },
      ...(isAdmin ? [{ key: 'nav_admin', path: '/admin', icon: <ShieldIcon size={18} /> }] : []),
    ];
    if (!q) return all.filter((p) => p.key !== 'nav_home' && p.key !== 'nav_admin');
    return all.filter((p) => norm(tr(lang, p.key)).includes(q) || norm(tr('en', p.key)).includes(q));
  }, [q, lang, isAdmin]);

  const categories = useMemo(() => {
    if (!q) return SERVICE_REGISTRY;
    return SERVICE_REGISTRY.filter(
      (s) =>
        norm(s.title(lang)).includes(q) ||
        norm(s.shortDesc(lang)).includes(q) ||
        norm(s.title('en')).includes(q) ||
        s.previewItems(lang).some((p) => norm(p).includes(q)),
    );
  }, [q, lang]);

  const apps = useMemo(() => {
    const list = bootstrap?.services || [];
    if (!q) return (bootstrap?.popularServices || []).slice(0, 8);
    return list.filter((s) => norm(s.name).includes(q) || norm(s.code).includes(q)).slice(0, 10);
  }, [q, bootstrap]);

  const close = () => setCmdOpen(false);

  const go = (path: string) => {
    haptic('selection');
    setCmdOpen(false);
    navigate(user ? path : '/login');
  };

  // Flat, ordered list of selectable results — drives keyboard navigation.
  const items: Item[] = [];
  pages.forEach((p) => items.push({ key: `page:${p.key}`, run: () => go(p.path) }));
  categories.forEach((svc) =>
    items.push({
      key: `cat:${svc.id}`,
      run: () => {
        if (svc.soon) {
          setCmdOpen(false);
          showToast(svc.soonNote?.(lang) || tr(lang, 'soon'));
          return;
        }
        go(svc.route);
      },
    }),
  );
  if (q)
    items.push({
      key: 'act:social',
      run: () => go(`/panel/social?q=${encodeURIComponent(query.trim().toLowerCase())}`),
    });
  apps.forEach((app) =>
    items.push({
      key: `app:${app.code}`,
      run: () => go(`/panel/numbers?service=${encodeURIComponent(app.code)}`),
    }),
  );

  const activeIdx = items.length ? Math.min(active, items.length - 1) : -1;
  const activeKey = activeIdx >= 0 ? items[activeIdx].key : '';
  const optId = (key: string) => `cmd-opt-${key.replace(/[^a-z0-9_-]/gi, '_')}`;

  useEffect(() => {
    if (!activeKey) return;
    const el = document.getElementById(optId(activeKey));
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeKey]);

  if (!cmdOpen) return null;

  const onKeyDown = (e: KeyboardEvent) => {
    if (!items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((activeIdx + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((activeIdx - 1 + items.length) % items.length);
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      items[activeIdx]?.run();
    }
  };

  const indexOf = (key: string) => items.findIndex((i) => i.key === key);

  const option = (k: string, children: ComponentChildren, className = '') => {
    const idx = indexOf(k);
    return (
      <button
        key={k}
        type="button"
        id={optId(k)}
        role="option"
        aria-selected={idx === activeIdx}
        tabIndex={-1}
        class={`cmd-item ${className} ${idx === activeIdx ? 'is-active' : ''}`}
        onMouseMove={() => idx !== activeIdx && setActive(idx)}
        onClick={() => items[idx]?.run()}
      >
        {children}
      </button>
    );
  };

  const hasResults = pages.length + categories.length + apps.length > 0;
  const groupLabel = (id: string, text: string) => (
    <div id={id} class="cmd-group-label micro-label">
      {text}
    </div>
  );

  return (
    <div
      class="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div ref={panelRef} class="sheet-panel cmd-panel" role="dialog" aria-modal="true" aria-label={tr(lang, 'search_ph')} tabIndex={-1}>
        <span class="sheet-grabber" aria-hidden="true" />
        <div class="cmd-head">
          <SearchIcon size={18} />
          <input
            ref={inputRef}
            class="cmd-input"
            type="search"
            enterKeyHint="go"
            autoComplete="off"
            spellcheck={false}
            aria-controls="cmd-listbox"
            aria-autocomplete="list"
            aria-activedescendant={activeKey ? optId(activeKey) : undefined}
            placeholder={tr(lang, 'search_ph')}
            value={query}
            onInput={(e) => {
              setQuery((e.target as HTMLInputElement).value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
          />
          {query && (
            <button
              type="button"
              class="icon-btn cmd-clear"
              aria-label={L(lang, {
                fa: 'پاک کردن جستجو',
                en: 'Clear search',
                ar: 'مسح البحث',
                ru: 'Очистить поиск',
                tr: 'Aramayı temizle',
              })}
              onClick={() => {
                setQuery('');
                setActive(0);
                inputRef.current?.focus();
              }}
            >
              <CloseIcon size={14} />
            </button>
          )}
          <button type="button" class="btn btn-ghost btn-sm" onClick={close}>
            {L(lang, {
              fa: 'بستن',
              en: 'Close',
              ar: 'إغلاق',
              ru: 'Закрыть',
              tr: 'Kapat',
            })}
          </button>
        </div>

        <div class="sheet-body cmd-body" id="cmd-listbox" role="listbox" ref={listRef} aria-label={tr(lang, 'search_ph')}>
          {pages.length > 0 && (
            <div class="cmd-group" role="group" aria-labelledby="cmd-g-pages">
              {groupLabel(
                'cmd-g-pages',
                L(lang, {
                  fa: 'دسترسی سریع',
                  en: 'Jump to',
                  ar: 'انتقال سريع',
                  ru: 'Быстрый переход',
                  tr: 'Hızlı erişim',
                }),
              )}
              {pages.map((p) =>
                option(
                  `page:${p.key}`,
                  <>
                    <span class="cmd-item-icon">{p.icon}</span>
                    <span class="cmd-item-body">
                      <span class="cmd-item-title">{tr(lang, p.key)}</span>
                    </span>
                    <span class="cmd-item-end">
                      <ChevronEndIcon size={15} />
                    </span>
                  </>,
                ),
              )}
            </div>
          )}

          {categories.length > 0 && (
            <div class="cmd-group" role="group" aria-labelledby="cmd-g-cats">
              {groupLabel(
                'cmd-g-cats',
                L(lang, {
                  fa: 'خدمات',
                  en: 'Services',
                  ar: 'الخدمات',
                  ru: 'Сервисы',
                  tr: 'Hizmetler',
                }),
              )}
              {categories.map((svc) =>
                option(
                  `cat:${svc.id}`,
                  <>
                    <span class={`cmd-item-icon accent-${svc.accent}`}>
                      <ServiceCategoryIcon id={svc.id} size={18} />
                    </span>
                    <span class="cmd-item-body">
                      <span class="cmd-item-title">{svc.title(lang)}</span>
                      <span class="cmd-item-meta">{svc.metaTag(lang)}</span>
                    </span>
                    <span class="cmd-item-end">
                      {svc.soon ? <span class="badge badge-warning">{tr(lang, 'soon')}</span> : <ChevronEndIcon size={15} />}
                    </span>
                  </>,
                ),
              )}
            </div>
          )}

          {q && !hasResults && (
            <div class="empty-state compact" role="presentation">
              <span class="empty-state-icon">
                <SearchIcon size={22} />
              </span>
              <p class="empty-state-title">
                {L(lang, {
                  fa: 'نتیجه‌ای پیدا نشد',
                  en: 'No matches found',
                  ar: 'لا توجد نتائج مطابقة',
                  ru: 'Ничего не найдено',
                  tr: 'Sonuç bulunamadı',
                })}
              </p>
              <p class="empty-state-text">
                {L(lang, {
                  fa: 'املای کلمه را بررسی کنید یا نام یک اپ یا سرویس را امتحان کنید:',
                  en: 'Check the spelling, or try an app or service name:',
                  ar: 'تحقّق من الإملاء أو جرّب اسم تطبيق أو خدمة:',
                  ru: 'Проверьте написание или попробуйте название приложения или сервиса:',
                  tr: 'Yazımı kontrol edin veya bir uygulama ya da hizmet adı deneyin:',
                })}
              </p>
              <div class="cmd-empty-suggestions">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    class="chip-btn"
                    dir="ltr"
                    onClick={() => {
                      setQuery(s);
                      setActive(0);
                      inputRef.current?.focus();
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {q && (
            <div class="cmd-group" role="group" aria-labelledby="cmd-g-act">
              {groupLabel(
                'cmd-g-act',
                L(lang, {
                  fa: 'جستجو در',
                  en: 'Search in',
                  ar: 'ابحث في',
                  ru: 'Искать в',
                  tr: 'Şurada ara',
                }),
              )}
              {option(
                'act:social',
                <>
                  <span class="cmd-item-icon">
                    <MegaphoneIcon size={18} />
                  </span>
                  <span class="cmd-item-body">
                    <span class="cmd-item-title">
                      {L(lang, {
                        fa: 'خدمات شبکه‌های اجتماعی برای «',
                        en: 'Social media services for “',
                        ar: 'خدمات التواصل الاجتماعي لـ «',
                        ru: 'Услуги для соцсетей по запросу «',
                        tr: 'Sosyal medya hizmetlerinde “',
                      })}
                      <bdi>{query.trim()}</bdi>
                      {L(lang, {
                        fa: '»',
                        en: '”',
                        ar: '»',
                        ru: '»',
                        tr: '” ara',
                      })}
                    </span>
                  </span>
                  <span class="cmd-item-end">
                    <ChevronEndIcon size={15} />
                  </span>
                </>,
                'cmd-item-action',
              )}
            </div>
          )}

          {apps.length > 0 && (
            <div class="cmd-group" role="group" aria-labelledby="cmd-g-apps">
              {groupLabel(
                'cmd-g-apps',
                q
                  ? L(lang, {
                      fa: 'شماره مجازی برای',
                      en: 'Virtual numbers for',
                      ar: 'أرقام افتراضية لـ',
                      ru: 'Виртуальные номера для',
                      tr: 'Sanal numara',
                    })
                  : L(lang, {
                      fa: 'پرطرفدارترین‌ها برای شماره مجازی',
                      en: 'Popular for virtual numbers',
                      ar: 'الأكثر طلبًا للأرقام الافتراضية',
                      ru: 'Популярное для виртуальных номеров',
                      tr: 'Sanal numarada popüler',
                    }),
              )}
              <div class="cmd-apps">
                {apps.map((app) => {
                  const k = `app:${app.code}`;
                  const idx = indexOf(k);
                  return (
                    <button
                      key={app.code}
                      type="button"
                      id={optId(k)}
                      role="option"
                      aria-selected={idx === activeIdx}
                      tabIndex={-1}
                      class={`chip-btn ${idx === activeIdx ? 'is-active' : ''}`}
                      onMouseMove={() => idx !== activeIdx && setActive(idx)}
                      onClick={() => items[idx]?.run()}
                    >
                      <PhoneIcon size={14} />
                      <bdi>{app.name}</bdi>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div class="cmd-foot" aria-hidden="true">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd>
            {L(lang, {
              fa: 'جابه‌جایی',
              en: 'Navigate',
              ar: 'تنقّل',
              ru: 'Выбор',
              tr: 'Gezin',
            })}
          </span>
          <span>
            <kbd>↵</kbd>
            {L(lang, {
              fa: 'باز کردن',
              en: 'Open',
              ar: 'فتح',
              ru: 'Открыть',
              tr: 'Aç',
            })}
          </span>
          <span>
            <kbd>Esc</kbd>
            {L(lang, {
              fa: 'بستن',
              en: 'Close',
              ar: 'إغلاق',
              ru: 'Закрыть',
              tr: 'Kapat',
            })}
          </span>
        </div>
      </div>
    </div>
  );
}
