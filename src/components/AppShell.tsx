import React from 'react';
import { useKinetiq } from '../context/KinetiqContext';
import type { AppRoute } from '../types';
import { ROLE_DEFAULT_ROUTE, ROLE_LABELS } from '../utils/rbac';

interface AppShellProps {
  kicker: string;
  title: string;
  backRoute?: AppRoute;
  backLabel?: string;
  hideBottomNav?: boolean;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
}

const ALL_NAV_ITEMS: { id: AppRoute; label: string; icon: string }[] = [
  { id: 'kesiapan', label: 'Kesiapan', icon: 'dashboard' },
  { id: 'rencana', label: 'Rencana', icon: 'directions_run' },
  { id: 'tren', label: 'Tren', icon: 'monitoring' },
  { id: 'admin-desk', label: 'Service Desk', icon: 'view_kanban' },
  { id: 'bantuan', label: 'Bantuan', icon: 'support_agent' },
  { id: 'profil', label: 'Profil', icon: 'person' },
];

export function AppShell({
  kicker,
  title,
  backRoute,
  backLabel,
  hideBottomNav = false,
  headerExtra,
  children,
}: AppShellProps) {
  const {
    route,
    navigate,
    isDark,
    toggleTheme,
    tickets,
    profile,
    currentUser,
    canAccess,
    deniedRoute,
    clearDeniedRoute,
    logout,
  } = useKinetiq();

  const activeNavId: AppRoute =
    route === 'buat-tiket' || route === 'detail-tiket' ? 'bantuan' : route;

  const visibleNavItems = ALL_NAV_ITEMS.filter((item) => canAccess(item.id));

  const hasUnreadTicketAlert = tickets.some(
    (t) => t.status === 'Menunggu Pengguna' || t.status === 'Baru'
  );

  const bottomGridColsClass =
    visibleNavItems.length === 3
      ? 'grid-cols-3'
      : visibleNavItems.length === 4
        ? 'grid-cols-4'
        : 'grid-cols-5';

  const isRouteDenied = Boolean(deniedRoute) || (currentUser ? !canAccess(route) : false);
  const blockedTarget = deniedRoute ?? route;

  return (
    <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col lg:flex-row">
      {/* Desktop Sidebar Rail */}
      <aside
        aria-label="Navigasi desktop KINETIQ"
        className="hidden lg:flex lg:flex-col lg:justify-between lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-light-surface-container-low/70 dark:bg-dark-surface-container-low border-r border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-gutter-xl"
      >
        <div className="flex flex-col gap-gutter-xl">
          <div className="flex items-center gap-gutter-md">
            <div className="w-10 h-10 rounded-md bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                bolt
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface tracking-tight whitespace-nowrap">
                KINETIQ
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {currentUser ? `Role: ${ROLE_LABELS[currentUser.role]}` : 'Kesiapan & Telemetri'}
              </span>
            </div>
          </div>

          <nav aria-label="Menu utama" className="flex flex-col gap-gutter-xs">
            {visibleNavItems.map((item) => {
              const isActive = activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-lg flex items-center justify-between gap-gutter-sm text-left transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue ${
                    isActive
                      ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-gutter-md min-w-0">
                    <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="font-label text-label-lg whitespace-nowrap">{item.label}</span>
                  </span>
                  {item.id === 'bantuan' && hasUnreadTicketAlert && (
                    <span
                      className="w-2 h-2 rounded-full bg-critical shrink-0"
                      aria-label="Ada tiket aktif"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Footer + Logout */}
        <div className="flex flex-col gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate('profil')}
            className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center gap-gutter-md text-left hover:border-sky-blue/60 transition-colors duration-state-change"
          >
            <span className="w-10 h-10 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container flex items-center justify-center font-label text-label-lg shrink-0">
              {profile.initials}
            </span>
            <span className="flex flex-col min-w-0">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                {profile.name}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {currentUser ? ROLE_LABELS[currentUser.role] : profile.roleTitle}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => void logout()}
            className="w-full min-h-[40px] px-gutter-md py-gutter-xs rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-light-error dark:text-dark-error hover:bg-light-error-container/30 dark:hover:bg-dark-error-container/20 flex items-center justify-center gap-gutter-xs transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              logout
            </span>
            <span className="font-label text-label-sm">Keluar Akun</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col relative pb-24 lg:pb-12">
        {/* Sticky Header */}
        <header className="sticky top-0 z-20 bg-light-surface/90 dark:bg-dark-surface/90 backdrop-blur-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 px-page-margin lg:px-gutter-xl pt-gutter-lg pb-gutter-md">
          <div className="max-w-5xl mx-auto flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-md min-w-0">
                {backRoute && (
                  <button
                    type="button"
                    onClick={() => navigate(backRoute)}
                    aria-label={backLabel || 'Kembali'}
                    className="inline-flex items-center justify-center w-10 h-10 min-w-[44px] min-h-[44px] rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-sky-blue/60 transition-colors duration-state-change ease-state-change shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      arrow_back
                    </span>
                  </button>
                )}
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-sm text-light-primary dark:text-sky-blue uppercase tracking-wider truncate">
                    {kicker}
                  </span>
                  <h1 className="font-headline text-headline-md sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface truncate">
                    {title}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-gutter-sm shrink-0">
                {currentUser && (
                  <span className="hidden sm:inline-flex items-center rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                    {ROLE_LABELS[currentUser.role]}
                  </span>
                )}
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Ubah mode tampilan"
                  className="inline-flex items-center justify-center w-10 h-10 min-w-[44px] min-h-[44px] rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-sky-blue/60 transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {isDark ? 'light_mode' : 'dark_mode'}
                  </span>
                </button>
              </div>
            </div>

            {headerExtra}
          </div>
        </header>

        {/* Scrollable Content or Role Guard */}
        <main className="w-full max-w-5xl mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-gutter-xl flex flex-col gap-gutter-lg">
          {isRouteDenied && currentUser ? (
            <section
              aria-label="Akses ditolak"
              className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-critical/60 p-gutter-xl flex flex-col items-center text-center gap-gutter-md max-w-lg mx-auto my-gutter-xl"
            >
              <span className="w-12 h-12 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container inline-flex items-center justify-center">
                <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
                  lock
                </span>
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Akses Halaman Dibatasi
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Akun Anda masuk sebagai <strong>{ROLE_LABELS[currentUser.role]}</strong> sehingga tidak memiliki izin untuk membuka halaman{' '}
                  <span className="font-mono">{blockedTarget}</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearDeniedRoute();
                  navigate(ROLE_DEFAULT_ROUTE[currentUser.role]);
                }}
                className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-xl py-gutter-sm font-label text-label-lg"
              >
                Kembali ke Halaman Utama
              </button>
            </section>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Role-Filtered) */}
      {!hideBottomNav && visibleNavItems.length > 0 && (
        <nav
          aria-label="Navigasi utama"
          className={`lg:hidden fixed bottom-0 left-0 right-0 z-20 bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 backdrop-blur-md border-t border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-xs grid ${bottomGridColsClass} gap-gutter-xs shadow-[0_8px_24px_rgba(0,0,0,0.12)] dark:shadow-[0_0_24px_rgba(0,0,0,0.45)]`}
        >
          {visibleNavItems.map((item) => {
            const isActive = activeNavId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs rounded-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue ${
                  isActive
                    ? 'text-light-primary dark:text-sky-blue'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span
                  className={`relative inline-flex items-center justify-center w-11 h-7 rounded-full ${
                    isActive
                      ? 'bg-light-secondary-container dark:bg-dark-secondary-container shadow-[0_0_12px_rgba(33,150,243,0.2)]'
                      : ''
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {item.icon}
                  </span>
                  {item.id === 'bantuan' && hasUnreadTicketAlert && (
                    <span
                      className="absolute top-0.5 right-2 w-2 h-2 rounded-full bg-critical"
                      aria-label="Balasan tiket baru"
                    />
                  )}
                </span>
                <span className="font-label text-label-sm whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
