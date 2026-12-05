import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useKinetiq } from '../context/KinetiqContext';
import type { ProfileState } from '../types';

import { ROLE_LABELS } from '../utils/rbac';

export function ProfilView() {
  const {
    currentUser,
    canAccess,
    logout,
    profile,
    syncSensors,
    updateProfile,
    togglePreference,
    navigate,
    tickets,
  } = useKinetiq();

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);

  const [editName, setEditName] = useState(profile.name);
  const [editRole, setEditRole] = useState(profile.roleTitle);
  const [editDistance, setEditDistance] = useState(profile.weeklyDistanceTarget);
  const [editSleep, setEditSleep] = useState(profile.sleepDurationTarget);
  const [editMaxHr, setEditMaxHr] = useState(profile.maxHr);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2600);
  };

  const handleSync = () => {
    syncSensors();
    showToast('Sensor Garmin Forerunner 965 & Polar H10 tersinkron.');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      name: editName.trim() || profile.name,
      roleTitle: editRole.trim() || profile.roleTitle,
      weeklyDistanceTarget: editDistance.trim() || profile.weeklyDistanceTarget,
      sleepDurationTarget: editSleep.trim() || profile.sleepDurationTarget,
      maxHr: editMaxHr.trim() || profile.maxHr,
    });
    setIsEditOpen(false);
    showToast('Profil & target latihan berhasil diperbarui.');
  };

  const handleDownloadCsv = () => {
    const csvContent = [
      'Tanggal,Atlet,VO2Max,HR_Istirahat,HRV_Dasar,Target_Jarak,Status',
      `2026-12-03,"${profile.name}",${profile.vo2Max},"${profile.restingHr}","${profile.baselineHrv}","${profile.weeklyDistanceTarget}","${profile.statusLabel}"`,
    ].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kinetiq-telemetri-30-hari.csv';
    link.click();
    URL.revokeObjectURL(url);
    showToast('File CSV telemetri diunduh.');
  };

  const unreadCount = tickets.filter(
    (t) => t.status === 'Menunggu Pengguna' || t.status === 'Baru'
  ).length;

  const preferenceRows: {
    key: keyof ProfileState['preferences'];
    title: string;
    subtitle: string;
  }[] = [
    {
      key: 'autoAdaptPlan',
      title: 'Penyesuaian Rencana Otomatis',
      subtitle: 'Ubah intensitas sesuai skor kesiapan harian',
    },
    {
      key: 'acwrRiskAlert',
      title: 'Peringatan Risiko ACWR',
      subtitle: 'Notifikasi saat beban latihan mendekati zona bahaya',
    },
    {
      key: 'shareTelemetryCoach',
      title: 'Berbagi Telemetri ke Pelatih',
      subtitle: 'Izinkan Coach Dimas memantau HRV dan DOMS',
    },
    {
      key: 'dailyRecoveryReminder',
      title: 'Pengingat Pemulihan Harian',
      subtitle: 'Pengingat hidrasi dan peregangan pukul 20:00',
    },
  ];

  const accountKicker = currentUser
    ? `KINETIQ · AKUN ${ROLE_LABELS[currentUser.role].toUpperCase()}`
    : 'KINETIQ · AKUN ATLET';

  return (
    <AppShell kicker={accountKicker} title="Profil">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left column: Identity + Devices + Targets */}
        <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
          {/* Identity Block */}
          <section
            aria-label="Identitas akun"
            className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-lg shadow-[0_8px_20px_rgba(13,71,161,0.06)] dark:shadow-none"
          >
            <div className="flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-md min-w-0">
                <div className="w-14 h-14 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container flex items-center justify-center shrink-0 border border-sky-blue/40">
                  <span className="font-headline text-headline-sm">{profile.initials}</span>
                </div>
                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <div className="flex items-center gap-gutter-sm flex-wrap">
                    <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                      {profile.name}
                    </h2>
                    <span className="inline-flex items-center gap-gutter-xs rounded-full bg-optimal text-on-optimal px-gutter-sm py-gutter-xs">
                      <span className="font-label text-label-sm">{profile.statusLabel}</span>
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {profile.roleTitle} · {profile.handle}
                    {currentUser?.email ? ` · ${currentUser.email}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditName(profile.name);
                  setEditRole(profile.roleTitle);
                  setEditDistance(profile.weeklyDistanceTarget);
                  setEditSleep(profile.sleepDurationTarget);
                  setEditMaxHr(profile.maxHr);
                  setIsEditOpen(true);
                }}
                aria-label="Edit profil"
                className="inline-flex items-center justify-center w-10 h-10 min-w-[44px] min-h-[44px] rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-primary dark:text-sky-blue border border-light-outline-variant dark:border-dark-outline-variant hover:border-sky-blue transition-colors duration-state-change shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  edit
                </span>
              </button>
            </div>

            {/* Biometric Summary Strip */}
            <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-md border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
              <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low px-gutter-sm py-gutter-sm flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  VO2 Max
                </span>
                <span className="font-headline text-headline-sm text-light-primary dark:text-sky-blue tabular-nums">
                  {profile.vo2Max}
                </span>
              </div>
              <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low px-gutter-sm py-gutter-sm flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  HR Istirahat
                </span>
                <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {profile.restingHr}
                </span>
              </div>
              <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low px-gutter-sm py-gutter-sm flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  HRV Dasar
                </span>
                <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {profile.baselineHrv}
                </span>
              </div>
            </div>
          </section>

          {/* Perangkat & Sensor Terhubung */}
          <section aria-label="Perangkat dan sensor terhubung" className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Perangkat &amp; Sensor
              </h2>
              <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                2 aktif
              </span>
            </div>

            <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              {/* Device 1 */}
              <div className="flex items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md min-w-0">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      watch
                    </span>
                  </span>
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                      Garmin Forerunner 965
                    </span>
                    <div className="flex items-center gap-gutter-xs">
                      <span className="w-2 h-2 rounded-full bg-optimal shrink-0" aria-hidden="true" />
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {profile.garminSyncLabel}
                      </span>
                    </div>
                  </div>
                </div>
                <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                  {profile.garminBattery}
                </span>
              </div>

              <div className="border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40" />

              {/* Device 2 */}
              <div className="flex items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md min-w-0">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-primary dark:text-sky-blue shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      monitor_heart
                    </span>
                  </span>
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                      Polar H10 Chest Strap
                    </span>
                    <div className="flex items-center gap-gutter-xs">
                      <span className="w-2 h-2 rounded-full bg-cobalt-blue shrink-0" aria-hidden="true" />
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {profile.polarStatusLabel}
                      </span>
                    </div>
                  </div>
                </div>
                <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                  {profile.polarBattery}
                </span>
              </div>

              {/* Sync Button */}
              <button
                type="button"
                onClick={handleSync}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-lg py-gutter-md shadow-[0_8px_20px_rgba(13,71,161,0.14)] hover:brightness-110 transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  sync
                </span>
                <span className="font-label text-label-lg">Sinkronkan Sensor</span>
              </button>
            </article>
          </section>

          {/* Target Latihan */}
          <section aria-label="Target latihan" className="flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Target Latihan
            </h2>

            <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg grid grid-cols-3 gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Jarak Mingguan
                </span>
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {profile.weeklyDistanceTarget}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Durasi Tidur
                </span>
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {profile.sleepDurationTarget}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  HR Maksimal
                </span>
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {profile.maxHr}
                </span>
              </div>
            </article>
          </section>
        </div>

        {/* Right column: Preferensi & Akun */}
        <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
          {/* Preferensi & Notifikasi */}
          <section aria-label="Preferensi aplikasi" className="flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Preferensi &amp; Notifikasi
            </h2>

            <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              {preferenceRows.map((row, idx) => {
                const isChecked = profile.preferences[row.key];
                return (
                  <React.Fragment key={row.key}>
                    {idx > 0 && (
                      <div className="border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40" />
                    )}
                    <div className="flex items-center justify-between gap-gutter-md">
                      <div className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                          {row.title}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {row.subtitle}
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isChecked}
                        aria-label={row.title}
                        onClick={() => togglePreference(row.key)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue ${
                          isChecked
                            ? 'bg-light-primary dark:bg-dark-primary-container'
                            : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full transition-transform duration-state-change ${
                            isChecked
                              ? 'translate-x-6 bg-light-on-primary'
                              : 'translate-x-1 bg-light-on-surface-variant dark:bg-dark-on-surface-variant'
                          }`}
                        />
                      </button>
                    </div>
                  </React.Fragment>
                );
              })}
            </article>
          </section>

          {/* Akun & Data */}
          <section aria-label="Akun dan bantuan" className="flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Akun &amp; Data
            </h2>

            <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden flex flex-col">
              <button
                type="button"
                onClick={() => navigate('bantuan')}
                className="w-full min-h-[48px] px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
              >
                <div className="flex items-center gap-gutter-md">
                  <span
                    className="material-symbols-outlined text-[20px] text-light-primary dark:text-sky-blue"
                    aria-hidden="true"
                  >
                    support_agent
                  </span>
                  <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    Pusat Bantuan
                  </span>
                </div>
                <div className="flex items-center gap-gutter-sm">
                  {unreadCount > 0 && (
                    <span className="inline-flex items-center gap-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-sm py-gutter-xs">
                      <span className="font-label text-label-sm tabular-nums">
                        {unreadCount} aktif
                      </span>
                    </span>
                  )}
                  <span
                    className="material-symbols-outlined text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    aria-hidden="true"
                  >
                    chevron_right
                  </span>
                </div>
              </button>

              {canAccess('admin-desk') && (
                <>
                  <div className="border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40" />

                  <button
                    type="button"
                    onClick={() => navigate('admin-desk')}
                    className="w-full min-h-[48px] px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
                  >
                    <div className="flex items-center gap-gutter-md">
                      <span
                        className="material-symbols-outlined text-[20px] text-light-primary dark:text-sky-blue"
                        aria-hidden="true"
                      >
                        view_kanban
                      </span>
                      <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                        Admin Service Desk
                      </span>
                    </div>
                    <span
                      className="material-symbols-outlined text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      aria-hidden="true"
                    >
                      chevron_right
                    </span>
                  </button>
                </>
              )}

              <div className="border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40" />

              <button
                type="button"
                onClick={() => setIsSummaryOpen(true)}
                className="w-full min-h-[48px] px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
              >
                <div className="flex items-center gap-gutter-md">
                  <span
                    className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    aria-hidden="true"
                  >
                    analytics
                  </span>
                  <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    Ringkasan Data Telemetri
                  </span>
                </div>
                <span
                  className="material-symbols-outlined text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  aria-hidden="true"
                >
                  chevron_right
                </span>
              </button>

              <div className="border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40" />

              <button
                type="button"
                onClick={() => setIsLogoutOpen(true)}
                className="w-full min-h-[48px] px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md text-left hover:bg-light-error-container/30 dark:hover:bg-dark-error-container/20 transition-colors duration-state-change"
              >
                <div className="flex items-center gap-gutter-md">
                  <span
                    className="material-symbols-outlined text-[20px] text-light-error dark:text-dark-error"
                    aria-hidden="true"
                  >
                    logout
                  </span>
                  <span className="font-label text-label-lg text-light-error dark:text-dark-error">
                    Keluar Akun
                  </span>
                </div>
                <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  v2.4.1
                </span>
              </button>
            </article>
          </section>
        </div>
      </div>

      {/* Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 lg:bottom-8 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-32px)] max-w-sm rounded-lg bg-light-inverse-surface dark:bg-dark-inverse-surface text-light-inverse-on-surface dark:text-dark-inverse-on-surface px-gutter-lg py-gutter-md shadow-[0_8px_24px_rgba(0,0,0,0.2)] flex items-center gap-gutter-sm"
        >
          <span className="material-symbols-outlined text-[20px] text-optimal shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-sm">{toastMessage}</span>
        </div>
      )}

      {/* Edit Profile Modal */}
      {isEditOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-heading"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsEditOpen(false);
          }}
          className="fixed inset-0 z-30 bg-black/50 dark:bg-black/70 flex items-end sm:items-center justify-center p-gutter-md"
        >
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-md rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2
                id="edit-profile-heading"
                className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface"
              >
                Edit Profil &amp; Target
              </h2>
              <button
                type="button"
                onClick={() => setIsEditOpen(false)}
                aria-label="Tutup modal edit profil"
                className="w-10 h-10 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high inline-flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nama Lengkap
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Spesialisasi Olahraga
              </label>
              <input
                type="text"
                value={editRole}
                onChange={(e) => setEditRole(e.target.value)}
                className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </div>

            <div className="grid grid-cols-3 gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Jarak
                </label>
                <input
                  type="text"
                  value={editDistance}
                  onChange={(e) => setEditDistance(e.target.value)}
                  className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-sm font-mono text-mono-md"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Tidur
                </label>
                <input
                  type="text"
                  value={editSleep}
                  onChange={(e) => setEditSleep(e.target.value)}
                  className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-sm font-mono text-mono-md"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  HR Maks
                </label>
                <input
                  type="text"
                  value={editMaxHr}
                  onChange={(e) => setEditMaxHr(e.target.value)}
                  className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-sm font-mono text-mono-md"
                />
              </div>
            </div>

            <button
              type="submit"
              className="min-h-[44px] rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-label text-label-lg"
            >
              Simpan Perubahan
            </button>
          </form>
        </div>
      )}

      {/* Telemetry Summary Modal */}
      {isSummaryOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="summary-heading"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsSummaryOpen(false);
          }}
          className="fixed inset-0 z-30 bg-black/50 dark:bg-black/70 flex items-end sm:items-center justify-center p-gutter-md"
        >
          <div className="w-full max-w-md rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="summary-heading"
                className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface"
              >
                Ringkasan Telemetri 30 Hari
              </h2>
              <button
                type="button"
                onClick={() => setIsSummaryOpen(false)}
                aria-label="Tutup ringkasan"
                className="w-10 h-10 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high inline-flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Ringkasan metrik VO2 Max ({profile.vo2Max}), HR istirahat ({profile.restingHr}), dan HRV dasar ({profile.baselineHrv}) siap diekspor sebagai laporan CSV.
            </p>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="min-h-[44px] rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-label text-label-lg"
              >
                Unduh CSV
              </button>
              <button
                type="button"
                onClick={() => setIsSummaryOpen(false)}
                className="min-h-[44px] rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logout Confirmation Modal */}
      {isLogoutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-heading"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsLogoutOpen(false);
          }}
          className="fixed inset-0 z-30 bg-black/50 dark:bg-black/70 flex items-end sm:items-center justify-center p-gutter-md"
        >
          <div className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md shadow-xl">
            <h2
              id="logout-heading"
              className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface"
            >
              Keluar dari KINETIQ?
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Sesi akun Anda akan diakhiri dan Anda harus masuk kembali untuk mengakses halaman sesuai role.
            </p>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setIsLogoutOpen(false);
                  void logout();
                }}
                className="min-h-[44px] rounded-full bg-critical text-on-critical font-label text-label-lg"
              >
                Keluar
              </button>
              <button
                type="button"
                onClick={() => setIsLogoutOpen(false)}
                className="min-h-[44px] rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
