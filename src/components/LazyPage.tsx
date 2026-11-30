import { useEffect, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import { useStore } from '../state/store';
import { L } from '../i18n';
import { AlertIcon, RefreshIcon } from './Icons';

function LazyError() {
  const { lang } = useStore();
  return (
    <div class="center-screen">
      <div class="card status-card" role="alert">
        <span class="status-icon warning">
          <AlertIcon size={26} />
        </span>
        <h2>{L(lang, { fa: 'این صفحه باز نشد', en: 'This page didn’t load', ar: 'تعذّر تحميل هذه الصفحة', ru: 'Страница не загрузилась', tr: 'Bu sayfa yüklenemedi' })}</h2>
        <p>
          {L(lang, {
            fa: 'اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.',
            en: 'Check your connection and try again.',
            ar: 'تحقّق من اتصالك بالإنترنت وحاول مرة أخرى.',
            ru: 'Проверьте подключение к интернету и попробуйте снова.',
            tr: 'Bağlantınızı kontrol edip tekrar deneyin.',
          })}
        </p>
        <div class="actions">
          <button type="button" class="btn btn-navy btn-block" onClick={() => window.location.reload()}>
            <RefreshIcon size={15} />
            {L(lang, { fa: 'تلاش دوباره', en: 'Try again', ar: 'إعادة المحاولة', ru: 'Повторить', tr: 'Tekrar dene' })}
          </button>
        </div>
      </div>
    </div>
  );
}

function LazySkeleton() {
  const { lang } = useStore();
  return (
    <div class="page-skeleton" aria-busy="true">
      <span class="sr-only" role="status">
        {L(lang, { fa: 'در حال بارگذاری…', en: 'Loading…', ar: 'جارٍ التحميل…', ru: 'Загрузка…', tr: 'Yükleniyor…' })}
      </span>
      <div class="skeleton skeleton-title" />
      <div class="skeleton skeleton-text skeleton-text-short" />
      <div class="page-skeleton-grid">
        <div class="skeleton skeleton-card" />
        <div class="skeleton skeleton-card" />
        <div class="skeleton skeleton-card" />
      </div>
    </div>
  );
}

/**
 * Code-split page loader: the page's chunk is only downloaded when first rendered.
 * Keeps admin / landing / auth code out of the main bundle that every Mini App user loads.
 */
export function lazyPage<P extends object>(load: () => Promise<ComponentType<P>>) {
  let cached: ComponentType<P> | null = null;
  return function LazyPage(props: P) {
    const [Comp, setComp] = useState<ComponentType<P> | null>(() => cached);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      if (Comp) return;
      let alive = true;
      load()
        .then((c) => {
          cached = c;
          if (alive) setComp(() => c);
        })
        .catch(() => alive && setFailed(true));
      return () => {
        alive = false;
      };
    }, [Comp]);
    if (failed) return <LazyError />;
    if (!Comp) return <LazySkeleton />;
    return <Comp {...props} />;
  };
}
