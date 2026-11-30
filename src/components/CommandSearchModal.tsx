import { useState, useMemo, useEffect, useRef } from 'preact/hooks';
import { useStore } from '../state/store';
import { SERVICE_REGISTRY } from '../data/servicesRegistry';
import { tr, L } from '../i18n';
import { SearchIcon, ServiceCategoryIcon, CloseIcon, ArrowUpRightIcon } from './Icons';
import { useScrollLock } from '../hooks/useScrollLock';

export function CommandSearchModal() {
  const { cmdOpen, setCmdOpen, lang, navigate, bootstrap, user, showToast } = useStore();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  useScrollLock(cmdOpen);

  useEffect(() => {
    if (cmdOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [cmdOpen]);

  const q = query.trim().toLowerCase();

  const matchedCategories = useMemo(() => {
    if (!q) return SERVICE_REGISTRY;
    return SERVICE_REGISTRY.filter(
      (s) =>
        s.title(lang).toLowerCase().includes(q) ||
        s.shortDesc(lang).toLowerCase().includes(q) ||
        s.previewItems(lang).some((p) => p.toLowerCase().includes(q))
    );
  }, [q, lang]);

  const matchedApps = useMemo(() => {
    const list = bootstrap?.services || [];
    if (!q) return (bootstrap?.popularServices || []).slice(0, 6);
    return list.filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)).slice(0, 8);
  }, [q, bootstrap]);

  if (!cmdOpen) return null;

  const go = (path: string) => {
    setCmdOpen(false);
    navigate(user ? path : '/login');
  };

  return (
    <div
      class="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={tr(lang, 'search_ph')}
      onClick={(e) => {
        if (e.target === e.currentTarget) setCmdOpen(false);
      }}
    >
      <div class="sheet-panel" style={{ maxWidth: '560px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 16px',
            borderBottom: '1px solid var(--hairline)',
          }}
        >
          <SearchIcon size={17} />
          <input
            ref={inputRef}
            class="input"
            style={{ border: 'none', background: 'transparent', padding: 0, height: '34px' }}
            placeholder={tr(lang, 'search_ph')}
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          />
          <button type="button" class="icon-btn" onClick={() => setCmdOpen(false)} aria-label="Close">
            <CloseIcon size={15} />
          </button>
        </div>

        <div class="sheet-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <div style={{ fontSize: '11.5px', fontWeight: 800, color: 'var(--ink-3)', marginBottom: '8px' }}>
              {L(lang, { fa: 'دسته‌بندی خدمات', en: 'Service Categories', ar: 'فئات الخدمات', ru: 'Категории услуг', tr: 'Hizmet Kategorileri' })}
            </div>
            <div class="list-stack">
              {matchedCategories.map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  class="item-row"
                  style={{ width: '100%', textAlign: 'start', background: 'var(--surface-2)' }}
                  onClick={() => {
                    if (svc.soon) {
                      setCmdOpen(false);
                      showToast(svc.soonNote?.(lang) || tr(lang, 'soon'));
                      return;
                    }
                    go(svc.route);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                    <span class={`svc-icon-box accent-${svc.accent}`} style={{ width: '36px', height: '36px', borderRadius: '10px' }}>
                      <ServiceCategoryIcon id={svc.id} size={18} />
                    </span>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '13.5px' }}>{svc.title(lang)}</div>
                      <div style={{ fontSize: '12px', color: 'var(--ink-3)' }}>{svc.metaTag(lang)}</div>
                    </div>
                  </div>
                  <span class={`badge ${svc.soon ? 'badge-soon' : 'badge-live'}`}>
                    {svc.soon ? tr(lang, 'soon') : tr(lang, 'live_now')}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {q && (
            <button
              type="button"
              class="item-row"
              style={{ width: '100%', background: 'var(--sky-50)', borderColor: 'var(--sky-200)' }}
              onClick={() => go(`/panel/social?q=${encodeURIComponent(q)}`)}
            >
              <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--sky-600)' }}>
                {L(lang, { fa: `جستجو «${query}» در شبکه‌های اجتماعی`, en: `Search "${query}" in Social Media`, ar: `ابحث عن «${query}» في وسائل التواصل الاجتماعي`, ru: `Искать «${query}» в соцсетях`, tr: `Sosyal Medyada "${query}" ara` })}
              </span>
              <ArrowUpRightIcon size={15} />
            </button>
          )}

          {matchedApps.length > 0 && (
            <div>
              <div style={{ fontSize: '11.5px', fontWeight: 800, color: 'var(--ink-3)', marginBottom: '8px' }}>
                {L(lang, { fa: 'شماره مجازی — سرویس‌ها', en: 'Virtual Numbers — Apps', ar: 'الأرقام الافتراضية — التطبيقات', ru: 'Виртуальные номера — приложения', tr: 'Sanal Numaralar — Uygulamalar' })}
              </div>
              <div class="chip-strip" style={{ marginBottom: 0 }}>
                {matchedApps.map((app) => (
                  <button
                    key={app.code}
                    type="button"
                    class="chip-btn"
                    onClick={() => go(`/panel/numbers?service=${encodeURIComponent(app.code)}`)}
                  >
                    <span>{app.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

