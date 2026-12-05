import React, { useState } from 'react';
import { useKinetiq } from '../context/KinetiqContext';
import type { UserRole } from '../types';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../utils/rbac';

const ROLE_OVERVIEW: {
  role: UserRole;
  icon: string;
  pagesSummary: string;
}[] = [
  {
    role: 'pelatih',
    icon: 'sports',
    pagesSummary: 'Dashboard Pelatih, Rencana Latihan, Risiko Cedera, Bantuan, Profil',
  },
  {
    role: 'atlet',
    icon: 'directions_run',
    pagesSummary: 'Rencana Latihan, Risiko Cedera Pribadi, Pusat Bantuan, Profil',
  },
  {
    role: 'admin',
    icon: 'support_agent',
    pagesSummary: 'Admin Service Desk (Kanban & Tabel), Detail Tiket, Bantuan, Profil — login khusus admin',
  },
];

const REGISTRABLE_ROLES: {
  role: 'pelatih' | 'atlet';
  icon: string;
}[] = [
  { role: 'pelatih', icon: 'sports' },
  { role: 'atlet', icon: 'directions_run' },
];

export function LoginView() {
  const { login, register, setupInitialAdmin, isDark, toggleTheme, authStatus } = useKinetiq();

  const [mode, setMode] = useState<'login' | 'register' | 'admin-setup'>('login');
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [adminUsername, setAdminUsername] = useState('adminerik');
  const [selectedRole, setSelectedRole] = useState<'pelatih' | 'atlet'>('pelatih');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const switchMode = (nextMode: 'login' | 'register' | 'admin-setup') => {
    setMode(nextMode);
    setErrorMessage(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (mode === 'admin-setup' && password !== confirmPassword) {
      setErrorMessage('Konfirmasi kata sandi admin tidak cocok.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        await login(identifier, password);
      } else if (mode === 'register') {
        await register({
          name,
          email: registerEmail,
          password,
          role: selectedRole,
        });
      } else {
        await setupInitialAdmin({
          username: adminUsername,
          password,
        });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Terjadi kesalahan otentikasi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 px-page-margin lg:px-gutter-xl py-gutter-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <div className="w-10 h-10 rounded-md bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                bolt
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface tracking-tight">
                KINETIQ
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Sistem Kesiapan Atlet &amp; Service Desk
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ubah mode tampilan"
            className="inline-flex items-center justify-center w-10 h-10 min-w-[44px] min-h-[44px] rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-sky-blue/60 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Auth Grid */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-page-margin lg:px-gutter-xl py-gutter-xl flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Left Column: Role Access Matrix */}
          <section
            aria-label="Informasi hak akses role"
            className="lg:col-span-6 flex flex-col gap-gutter-lg"
          >
            <div className="flex flex-col gap-gutter-sm">
              <span className="font-label text-label-sm text-light-primary dark:text-sky-blue uppercase tracking-wider">
                AKSES TERKONTROL BERBASIS ROLE
              </span>
              <h1 className="font-headline text-headline-lg sm:text-display-md text-light-on-surface dark:text-dark-on-surface text-balance">
                Masuk sesuai peran Anda di KINETIQ
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Setiap akun memiliki hak akses halaman dan operasional yang disesuaikan dengan tugas tim.
              </p>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {ROLE_OVERVIEW.map((item) => (
                <article
                  key={item.role}
                  className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-start gap-gutter-md"
                >
                  <span className="w-10 h-10 rounded-md bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container inline-flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {item.icon}
                    </span>
                  </span>
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {ROLE_LABELS[item.role]}
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.pagesSummary}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Right Column: Login / Register Form Card */}
          <section
            aria-label="Formulir otentikasi"
            className="lg:col-span-6 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl shadow-[0_8px_24px_rgba(13,71,161,0.08)] dark:shadow-[0_0_28px_rgba(33,150,243,0.08)] flex flex-col gap-gutter-lg"
          >
            {/* Mode Switcher Tabs */}
            <div
              role="tablist"
              aria-label="Pilih masuk atau daftar akun"
              className="grid grid-cols-2 gap-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login' || mode === 'admin-setup'}
                onClick={() => switchMode('login')}
                className={`min-h-[40px] rounded-full font-label text-label-lg transition-colors duration-state-change ${
                  mode === 'login' || mode === 'admin-setup'
                    ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`min-h-[40px] rounded-full font-label text-label-lg transition-colors duration-state-change ${
                  mode === 'register'
                    ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                Daftar Akun
              </button>
            </div>

            {mode === 'admin-setup' && (
              <div className="rounded-lg bg-light-secondary-container/60 dark:bg-dark-secondary-container/50 border border-sky-blue/40 px-gutter-md py-gutter-sm flex items-start gap-gutter-sm">
                <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-sky-blue shrink-0 mt-0.5" aria-hidden="true">
                  admin_panel_settings
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-secondary-container dark:text-dark-on-secondary-container">
                    Aktivasi Awal Akun Admin Support
                  </span>
                  <span className="font-body text-body-sm text-light-on-secondary-container dark:text-dark-on-secondary-container">
                    Tetapkan kata sandi pertama untuk akun administrator. Setelah aktif, form ini terkunci otomatis.
                  </span>
                </div>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg bg-light-error-container dark:bg-dark-error-container border border-critical/50 px-gutter-md py-gutter-sm flex items-start gap-gutter-sm text-light-on-error-container dark:text-dark-on-error-container"
              >
                <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
                  error
                </span>
                <span className="font-body text-body-sm">{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
              {mode === 'login' && (
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="auth-identifier"
                    className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
                  >
                    Email Supabase
                  </label>
                  <input
                    id="auth-identifier"
                    type="email"
                    required
                    autoComplete="email"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="nama@kinetiq.id"
                    className="w-full min-h-[44px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
                  />
                </div>
              )}

              {mode === 'admin-setup' && (
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="admin-username"
                    className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
                  >
                    Username Admin
                  </label>
                  <input
                    id="admin-username"
                    type="text"
                    required
                    minLength={3}
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder="adminerik"
                    className="w-full min-h-[44px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
                  />
                </div>
              )}

              {mode === 'register' && (
                <>
                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="auth-name"
                      className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
                    >
                      Nama Lengkap
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Coach Dimas / Raka Pratama"
                      className="w-full min-h-[44px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
                    />
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="auth-email"
                      className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
                    >
                      Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={registerEmail}
                      onChange={(e) => setRegisterEmail(e.target.value)}
                      placeholder="nama@kinetiq.id"
                      className="w-full min-h-[44px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
                    />
                  </div>

                  <fieldset className="flex flex-col gap-gutter-xs">
                    <legend className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface mb-gutter-xs">
                      Pilih Role Akun
                    </legend>
                    <div
                      role="radiogroup"
                      aria-label="Role pengguna"
                      className="grid grid-cols-2 gap-gutter-sm"
                    >
                      {REGISTRABLE_ROLES.map((item) => {
                        const isSelected = selectedRole === item.role;
                        return (
                          <button
                            key={item.role}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => {
                              setSelectedRole(item.role);
                              setErrorMessage(null);
                            }}
                            className={`min-h-[48px] rounded-md border p-gutter-sm flex items-center justify-center gap-gutter-sm transition-colors duration-state-change ${
                              isSelected
                                ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container border-light-primary dark:border-dark-primary-container'
                                : 'bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:border-sky-blue/60'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              {item.icon}
                            </span>
                            <span className="font-label text-label-sm whitespace-nowrap">
                              {ROLE_LABELS[item.role]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pt-gutter-xs">
                      {ROLE_DESCRIPTIONS[selectedRole]}
                    </p>
                  </fieldset>
                </>
              )}

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="auth-password"
                  className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full min-h-[44px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant pl-gutter-md pr-12 py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              {mode === 'admin-setup' && (
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="admin-confirm-password"
                    className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
                  >
                    Konfirmasi Kata Sandi
                  </label>
                  <input
                    id="admin-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi admin"
                    className="w-full min-h-[44px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] mt-gutter-xs inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-xl py-gutter-md shadow-[0_8px_20px_rgba(13,71,161,0.16)] hover:brightness-110 transition-colors duration-state-change disabled:opacity-60"
              >
                <span className="font-label text-label-lg">
                  {isSubmitting
                    ? 'Memproses...'
                    : mode === 'login'
                      ? 'Masuk ke KINETIQ'
                      : mode === 'register'
                        ? `Daftar sebagai ${ROLE_LABELS[selectedRole]}`
                        : 'Aktivasi & Masuk sebagai Admin'}
                </span>
              </button>
            </form>

            {mode === 'login' && authStatus.requiresInitialAdminSetup && (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Admin Support belum diaktivasi di server ini.
                </span>
                <button
                  type="button"
                  onClick={() => switchMode('admin-setup')}
                  className="font-label text-label-sm text-light-primary dark:text-sky-blue hover:underline whitespace-nowrap shrink-0"
                >
                  Aktivasi Admin
                </button>
              </div>
            )}

            <div className="pt-gutter-sm border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 text-center">
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {mode === 'login' ? (
                  <>
                    Belum memiliki akun Pelatih atau Atlet?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-label text-light-primary dark:text-sky-blue hover:underline"
                    >
                      Daftar Akun Baru
                    </button>
                  </>
                ) : (
                  <>
                    Sudah memiliki akun?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-label text-light-primary dark:text-sky-blue hover:underline"
                    >
                      Masuk di sini
                    </button>
                  </>
                )}
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
