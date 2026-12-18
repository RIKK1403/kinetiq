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

interface NavItem {
  id: AppRoute;
  label: string;
  icon: string;
  group: 'performa' | 'dukungan' | 'akun';
}

const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'kesiapan', label: 'Kesiapan', icon: 'dashboard', group: 'performa' },
  { id: 'rencana', label: 'Rencana', icon: 'directions_run', group: 'performa' },
  { id: 'tren', label: 'Tren', icon: 'monitoring', group: 'performa' },
  { id: 'tes', label: 'Tes', icon: 'timer', group: 'performa' },
  { id: 'feedback', label: 'Feedback', icon: 'rate_review', group: 'performa' },
  { id: 'admin-desk', label: 'Service Desk', icon: 'view_kanban', group: 'dukungan' },
  { id: 'bantuan', label: 'Bantuan', icon: 'support_agent', group: 'dukungan' },
  { id: 'profil', label: 'Profil', icon: 'person', group: 'akun' },
];

const NAV_GROUP_LABEL: Record<NavItem['group'], string> = {
  performa: 'Performa',
  dukungan: 'Dukungan',
  akun: 'Akun',
};

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt-blue';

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
    feedbackUnreadCount,
    myCoaches,
  } = useKinetiq();

  const activeNavId: AppRoute =
    route === 'buat-tiket' || route === 'detail-tiket' ? 'bantuan' : route;

  const visibleNavItems = ALL_NAV_ITEMS.filter((item) => canAccess(item.id));
  // Bottom nav mobile maksimal 5 item: Profil dipindah ke tombol avatar di header,
  // dan bila masih lebih dari 5, Bantuan dipindah ke tombol di header.
  const withoutProfile = visibleNavItems.filter((item) => item.id !== 'profil');
  const helpInHeader = withoutProfile.length > 5;
  const bottomNavItems = helpInHeader ? withoutProfile.filter((item) => item.id !== 'bantuan') : withoutProfile;

  // Badge Feedback: feedback belum dibaca + permintaan pelatih yang menunggu (atlet).
  const feedbackBadge = feedbackUnreadCount + (currentUser?.role === 'atlet'
    ? myCoaches.filter((c) => c.status === 'pending').length
    : 0);
  const renderFeedbackBadge = (className: string) => feedbackBadge > 0 && (
    <span
      className={`min-w-[18px] h-[18px] px-1 rounded-full bg-critical text-on-critical inline-flex items-center justify-center font-label text-[11px] leading-none tabular-nums ${className}`}
      aria-label={`${feedbackBadge} pemberitahuan feedback`}
    >
      {feedbackBadge > 9 ? '9+' : feedbackBadge}
    </span>
  );

  const hasUnreadTicketAlert = tickets.some(
    (t) => t.status === 'Menunggu Pengguna' || t.status === 'Baru'
  );

  const isRouteDenied = Boolean(deniedRoute) || (currentUser ? !canAccess(route) : false);
  const blockedTarget = deniedRoute ?? route;

  const groups = (['performa', 'dukungan', 'akun'] as const)
    .map((g) => ({ id: g, items: visibleNavItems.filter((i) => i.group === g) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col lg:flex-row">
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-light-primary focus:text-light-on-primary focus:px-gutter-lg focus:py-gutter-sm"
      >
        Lewati ke konten
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Navigasi desktop KINETIQ"
        className="hidden lg:flex lg:flex-col lg:justify-between lg:w-[264px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-light-surface-container-low dark:bg-dark-surface-container-lowest border-r border-light-outline-variant/70 dark:border-dark-outline-variant/60 px-gutter-lg py-gutter-xl"
      >
        <div className="flex flex-col gap-section">
          <div className="flex items-center gap-gutter-md px-gutter-sm">
            <div className="w-10 h-10 rounded-[12px] bg-gradient-to-br from-cobalt-blue to-deep-cobalt text-white flex items-center justify-center shrink-0 shadow-[0_8px_20px_-8px_rgba(47,75,224,0.8)]">
              <span className="material-symbols-outlined material-symbols-filled text-[22px]" aria-hidden="true">
                bolt
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-display text-[22px] leading-none font-bold tracking-[0.04em] text-light-on-surface dark:text-dark-on-surface">
                KINETIQ
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                Athlete Performance Lab
              </span>
            </div>
          </div>

          <nav aria-label="Menu utama" className="flex flex-col gap-gutter-xl">
            {groups.map((group) => (
              <div key={group.id} className="flex flex-col gap-gutter-xs">
                <span className="px-gutter-md font-label text-label-sm uppercase tracking-[0.12em] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80">
                  {NAV_GROUP_LABEL[group.id]}
                </span>
                {group.items.map((item) => {
                  const isActive = activeNavId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`relative w-full min-h-[44px] px-gutter-md rounded-[10px] flex items-center justify-between gap-gutter-sm text-left transition-colors duration-state-change ${FOCUS_RING} ${
                        isActive
                          ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-[0_1px_2px_rgba(16,24,40,0.06),0_0_0_1px_rgba(16,24,40,0.04)]'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-cobalt-blue" aria-hidden="true" />
                      )}
                      <span className="flex items-center gap-gutter-md min-w-0">
                        <span
                          className={`material-symbols-outlined text-[20px] shrink-0 ${isActive ? 'material-symbols-filled text-light-primary dark:text-sky-blue' : ''}`}
                          aria-hidden="true"
                        >
                          {item.icon}
                        </span>
                        <span className="font-label text-label-lg whitespace-nowrap">{item.label}</span>
                      </span>
                      {item.id === 'tes' && !isActive && (
                        <span className="rounded-full bg-cobalt-blue/12 text-light-primary dark:text-sky-blue px-gutter-sm font-label text-label-sm">
                          Baru
                        </span>
                      )}
                      {item.id === 'bantuan' && hasUnreadTicketAlert && (
                        <span className="w-2 h-2 rounded-full bg-critical shrink-0" aria-label="Ada tiket aktif" />
                      )}
                      {item.id === 'feedback' && renderFeedbackBadge('shrink-0')}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* User Footer + Logout */}
        <div className="flex flex-col gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate('profil')}
            className={`w-full rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/80 dark:border-dark-outline-variant p-gutter-md flex items-center gap-gutter-md text-left hover:border-cobalt-blue/60 transition-colors duration-state-change ${FOCUS_RING}`}
          >
            <span className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-blue to-cobalt-blue text-white flex items-center justify-center font-label text-label-lg shrink-0">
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
            className={`w-full min-h-[44px] px-gutter-md rounded-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:bg-light-error-container/40 dark:hover:bg-dark-error-container/20 flex items-center gap-gutter-md transition-colors duration-state-change ${FOCUS_RING}`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              logout
            </span>
            <span className="font-label text-label-lg">Keluar Akun</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col relative pb-28 lg:pb-12">
        <header className="sticky top-0 z-20 bg-light-surface/85 dark:bg-dark-surface/85 backdrop-blur-xl border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 px-page-margin lg:px-gutter-xl pt-gutter-lg pb-gutter-md">
          <div className="max-w-6xl mx-auto flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-md min-w-0">
                {backRoute && (
                  <button
                    type="button"
                    onClick={() => navigate(backRoute)}
                    aria-label={backLabel || 'Kembali'}
                    className={`inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-highest transition-colors duration-state-change shrink-0 ${FOCUS_RING}`}
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      arrow_back
                    </span>
                  </button>
                )}
                <div className="flex flex-col min-w-0">
                  <span className="font-mono text-[12px] leading-4 text-light-primary dark:text-sky-blue uppercase tracking-[0.14em] truncate">
                    {kicker}
                  </span>
                  <h1 className="font-headline text-headline-md sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface truncate">
                    {title}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-gutter-sm shrink-0">
                {currentUser && (
                  <span className="hidden sm:inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-optimal" aria-hidden="true" />
                    {ROLE_LABELS[currentUser.role]}
                  </span>
                )}
                {helpInHeader && canAccess('bantuan') && (
                  <button
                    type="button"
                    onClick={() => navigate('bantuan')}
                    aria-label="Buka Pusat Bantuan"
                    aria-current={activeNavId === 'bantuan' ? 'page' : undefined}
                    className={`lg:hidden relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-highest transition-colors duration-state-change ${activeNavId === 'bantuan' ? 'ring-2 ring-cobalt-blue' : ''} ${FOCUS_RING}`}
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      support_agent
                    </span>
                    {hasUnreadTicketAlert && (
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-critical" aria-label="Ada tiket aktif" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
                  className={`inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-highest transition-colors duration-state-change ${FOCUS_RING}`}
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {isDark ? 'light_mode' : 'dark_mode'}
                  </span>
                </button>
                {canAccess('profil') && (
                  <button
                    type="button"
                    onClick={() => navigate('profil')}
                    aria-label="Buka profil"
                    aria-current={route === 'profil' ? 'page' : undefined}
                    className={`lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full bg-gradient-to-br from-sky-blue to-cobalt-blue text-white font-label text-label-lg ${route === 'profil' ? 'ring-2 ring-offset-2 ring-cobalt-blue ring-offset-light-surface dark:ring-offset-dark-surface' : ''} ${FOCUS_RING}`}
                  >
                    {profile.initials}
                  </button>
                )}
              </div>
            </div>

            {headerExtra}
          </div>
        </header>

        <main
          id="konten-utama"
          className="w-full max-w-6xl mx-auto px-page-margin lg:px-gutter-xl pt-gutter-xl pb-gutter-xl flex flex-col gap-gutter-xl animate-[pageIn_240ms_cubic-bezier(0.2,0.8,0.2,1)]"
        >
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

      {/* Mobile Bottom Navigation (mengambang, maks. 5 item) */}
      {!hideBottomNav && bottomNavItems.length > 0 && (
        <nav
          aria-label="Navigasi utama"
          className="lg:hidden fixed bottom-0 inset-x-0 z-20 px-gutter-md pb-[max(12px,env(safe-area-inset-bottom))] pointer-events-none"
        >
          <div
            className="pointer-events-auto mx-auto max-w-md rounded-[22px] bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/90 backdrop-blur-xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.25)] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.6)] p-gutter-xs grid gap-gutter-xs"
            style={{ gridTemplateColumns: `repeat(${bottomNavItems.length}, minmax(0, 1fr))` }}
          >
            {bottomNavItems.map((item) => {
              const isActive = activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[52px] flex flex-col items-center justify-center gap-[2px] rounded-[16px] transition-colors duration-state-change ${FOCUS_RING} ${
                    isActive
                      ? 'bg-cobalt-blue/12 dark:bg-sky-blue/15 text-light-primary dark:text-sky-blue'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span className="relative inline-flex">
                    <span className={`material-symbols-outlined text-[22px] ${isActive ? 'material-symbols-filled' : ''}`} aria-hidden="true">
                      {item.icon}
                    </span>
                    {item.id === 'bantuan' && hasUnreadTicketAlert && (
                      <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-critical" aria-label="Balasan tiket baru" />
                    )}
                    {item.id === 'feedback' && renderFeedbackBadge('absolute -top-1.5 -right-2.5')}
                  </span>
                  <span className="font-label text-[12px] leading-4 whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
