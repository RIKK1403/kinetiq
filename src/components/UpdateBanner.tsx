import { useEffect, useState } from 'react';

/** Nama bundle JS yang sedang berjalan (hanya ada di build produksi). */
function currentBundle(): string | null {
  const el = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]');
  return el ? new URL(el.src).pathname : null;
}

/**
 * Memberi tahu pengguna bila ada deploy baru di Vercel, agar tab yang lama terbuka
 * tidak terus memakai kode versi lama.
 */
export function UpdateBanner() {
  const [hasUpdate, setHasUpdate] = useState(false);

  useEffect(() => {
    const running = currentBundle();
    if (!running) return; // mode dev
    let stopped = false;
    const check = async () => {
      if (stopped || document.hidden) return;
      try {
        const res = await fetch(`/?v=${Date.now()}`, { cache: 'no-store' });
        const html = await res.text();
        const latest = html.match(/\/assets\/index-[^"']+\.js/)?.[0];
        if (latest && latest !== running) setHasUpdate(true);
      } catch {
        // offline: abaikan
      }
    };
    const timer = window.setInterval(check, 60_000);
    const onVisible = () => { if (!document.hidden) void check(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    void check();
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, []);

  if (!hasUpdate) return null;
  return (
    <div
      role="status"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-md rounded-[14px] bg-light-inverse-surface dark:bg-dark-inverse-surface text-light-inverse-on-surface dark:text-dark-inverse-on-surface shadow-xl px-gutter-lg py-gutter-md flex items-center gap-gutter-md"
    >
      <span className="material-symbols-outlined text-[22px]" aria-hidden="true">system_update</span>
      <span className="flex-1 font-body text-body-sm">Versi baru KINETIQ tersedia.</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="min-h-[40px] rounded-full bg-cobalt-blue text-white px-gutter-lg font-label text-label-lg"
      >
        Muat ulang
      </button>
    </div>
  );
}
