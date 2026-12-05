import React from 'react';
import { AppShell } from '../components/AppShell';
import { useKinetiq } from '../context/KinetiqContext';
import { INFO_CARD } from '../components/formStyles';

const WEEKDAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/** Label 7 hari terakhir: indeks 0 = 6 hari lalu, indeks 6 = hari ini. */
const last7Labels = (): string[] =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return WEEKDAY_SHORT[d.getDay()];
  });

function getGaugePoint(acwr: number): { cx: number; cy: number } {
  // Semi-circle center (120, 116), radius 96, angle from 180 deg (acwr=0.6) to 0 deg (acwr=1.6)
  const clamped = Math.max(0.6, Math.min(1.6, acwr));
  const t = (clamped - 0.6) / 1.0; // 0..1
  const angleRad = Math.PI * (1 - t);
  const cx = 120 + 96 * Math.cos(angleRad);
  const cy = 116 - 96 * Math.sin(angleRad);
  return { cx: Number(cx.toFixed(1)), cy: Number(cy.toFixed(1)) };
}

export function RisikoCederaView() {
  const {
    athletes,
    selectedTrendAthleteId,
    setSelectedTrendAthleteId,
    acwrValue,
    acwrReductionApplied,
    applyAcwrReduction,
    recoveryChecklist,
    toggleRecoveryItem,
    doms7Days,
    updateDomsDay,
  } = useKinetiq();

  const checkedCount = recoveryChecklist.filter((item) => item.checked).length;
  const domsFilled = doms7Days.filter((v) => v > 0);
  const domsAverage = domsFilled.length
    ? (domsFilled.reduce((acc, v) => acc + v, 0) / domsFilled.length).toFixed(1)
    : '—';
  const dayLabels = last7Labels();

  const acwrZone: 'aman' | 'waspada' | 'bahaya' =
    acwrValue <= 1.0 ? 'aman' : acwrValue <= 1.3 ? 'waspada' : 'bahaya';

  const zoneBadge =
    acwrZone === 'aman'
      ? { label: 'AMAN', bg: 'bg-optimal text-on-optimal', icon: 'check_circle', dot: 'text-optimal' }
      : acwrZone === 'waspada'
        ? { label: 'WASPADA', bg: 'bg-warning text-on-warning', icon: 'warning', dot: 'text-warning' }
        : { label: 'BAHAYA', bg: 'bg-critical text-on-critical', icon: 'error', dot: 'text-critical' };

  const gaugeDot = getGaugePoint(acwrValue);

  const selectedAthlete = athletes.find((a) => a.id === selectedTrendAthleteId) ?? null;
  const { currentUser } = useKinetiq();
  const isAthleteRole = currentUser?.role === 'atlet';

  return (
    <AppShell kicker="KINETIQ · TELEMETRI" title="Risiko Cedera & Pemulihan">
      {/* Athlete Context Selector */}
      <section aria-label="Pilih profil telemetri" className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-sky-blue shrink-0" aria-hidden="true">
            person_pin
          </span>
          <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Menampilkan telemetri:
          </span>
          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
            {isAthleteRole
              ? `${currentUser.name} (Telemetri Pribadi)`
              : selectedAthlete
                ? `${selectedAthlete.name} (${selectedAthlete.sport})`
                : 'Belum ada atlet'}
          </span>
        </div>

        {!isAthleteRole && (
          <select
            aria-label="Pilih atlet untuk telemetri"
            value={selectedTrendAthleteId ?? ''}
            onChange={(e) => setSelectedTrendAthleteId(e.target.value || null)}
            className="min-h-[40px] rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none"
          >
            {athletes.length === 0 && <option value="">Belum ada atlet</option>}
            {athletes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · ACWR {a.acwr.toFixed(2)}
              </option>
            ))}
          </select>
        )}
      </section>

      {!selectedAthlete && (
        <section className={INFO_CARD}>
          <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            {isAthleteRole ? 'Akun Anda belum terhubung ke pelatih' : 'Belum ada atlet untuk ditampilkan'}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
            {isAthleteRole
              ? 'Minta pelatih menambahkan Anda memakai email akun ini. Setelah itu telemetri Anda muncul di sini.'
              : 'Tambahkan atlet di Dashboard Pelatih untuk melihat telemetri dan risiko cederanya.'}
          </p>
        </section>
      )}
      {selectedAthlete && !selectedAthlete.checkedInToday && (
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs">
          {isAthleteRole ? 'Anda' : 'Atlet ini'} belum check-in hari ini. Nilai ACWR dan DOMS berasal dari data terakhir; lengkapi check-in di halaman Rencana.
        </p>
      )}

      {selectedAthlete && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left column: ACWR Gauge & Alert */}
        <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
          {/* ACWR Semi-Circular Gauge Card */}
          <section aria-label="Rasio Beban Kerja Akut dan Kronis">
            <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl shadow-[0_8px_24px_rgba(13,71,161,0.08)] dark:shadow-[0_0_28px_rgba(33,150,243,0.08)] flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between gap-gutter-md">
                <div>
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Rasio ACWR
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Beban Akut vs Kronis (7:28 hari)
                  </p>
                </div>
                <span
                  role="status"
                  className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs whitespace-nowrap ${zoneBadge.bg}`}
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    {zoneBadge.icon}
                  </span>
                  <span className="font-label text-label-sm">{zoneBadge.label}</span>
                </span>
              </header>

              {/* Semi-Circular Gauge SVG */}
              <div className="relative flex flex-col items-center pt-gutter-sm">
                <svg viewBox="0 0 240 135" className="w-full max-w-xs overflow-visible" aria-hidden="true">
                  {/* Zone 1: Aman (0.6 - 1.0) */}
                  <path
                    d="M 24 116 A 96 96 0 0 1 88 26"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="16"
                    strokeLinecap="round"
                    className="text-optimal"
                  />
                  {/* Zone 2: Waspada (1.0 - 1.3) */}
                  <path
                    d="M 96 23 A 96 96 0 0 1 168 33"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="16"
                    strokeLinecap="round"
                    className="text-warning"
                  />
                  {/* Zone 3: Bahaya (> 1.3) */}
                  <path
                    d="M 176 38 A 96 96 0 0 1 216 116"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="16"
                    strokeLinecap="round"
                    className="text-critical"
                  />

                  {/* Dynamic Indicator Dot */}
                  <circle
                    cx={gaugeDot.cx}
                    cy={gaugeDot.cy}
                    r="8"
                    fill="currentColor"
                    className="text-light-on-surface dark:text-dark-on-surface transition-all duration-gauge-fill"
                  />
                  <circle
                    cx={gaugeDot.cx}
                    cy={gaugeDot.cy}
                    r="4"
                    fill="currentColor"
                    className={`${zoneBadge.dot} transition-all duration-gauge-fill`}
                  />
                </svg>

                <div className="-mt-12 flex flex-col items-center">
                  <span className="font-display text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {acwrValue.toFixed(2)}
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Zona Optimal: 0.80 – 1.00
                  </span>
                </div>
              </div>

              {/* Zone Legend */}
              <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                <div className="flex items-center justify-center gap-gutter-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-optimal shrink-0" aria-hidden="true" />
                  <span
                    className={`font-label text-label-sm ${
                      acwrZone === 'aman'
                        ? 'text-light-on-surface dark:text-dark-on-surface'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    Aman
                  </span>
                </div>
                <div className="flex items-center justify-center gap-gutter-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-warning shrink-0" aria-hidden="true" />
                  <span
                    className={`font-label text-label-sm ${
                      acwrZone === 'waspada'
                        ? 'text-light-on-surface dark:text-dark-on-surface'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    Waspada
                  </span>
                </div>
                <div className="flex items-center justify-center gap-gutter-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-critical shrink-0" aria-hidden="true" />
                  <span
                    className={`font-label text-label-sm ${
                      acwrZone === 'bahaya'
                        ? 'text-light-on-surface dark:text-dark-on-surface'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    Bahaya
                  </span>
                </div>
              </div>
            </article>
          </section>

          {/* Alert Card */}
          <section aria-label="Peringatan risiko cedera">
            <article
              className={`rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high border p-gutter-lg flex flex-col gap-gutter-md ${
                acwrReductionApplied ? 'border-optimal' : 'border-warning'
              }`}
            >
              <div className="flex items-start gap-gutter-md">
                <span
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-full shrink-0 ${
                    acwrReductionApplied
                      ? 'bg-optimal text-on-optimal'
                      : 'bg-warning text-on-warning'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {acwrReductionApplied ? 'check_circle' : 'error'}
                  </span>
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {acwrReductionApplied
                      ? 'Penyesuaian beban aktif'
                      : acwrZone === 'bahaya'
                        ? 'ACWR memasuki zona bahaya'
                        : 'ACWR mendekati zona berisiko'}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                    {acwrReductionApplied
                      ? 'Penyesuaian diterapkan: volume latihan intensitas tinggi dikurangi 20% selama 48 jam.'
                      : 'Kurangi volume latihan intensitas tinggi sebesar 20% dalam 48 jam ke depan dan fokus pada pemulihan aktif.'}
                  </p>
                </div>
              </div>
              {!acwrReductionApplied && (
                <footer className="flex items-center justify-end gap-gutter-sm">
                  <button
                    type="button"
                    onClick={applyAcwrReduction}
                    className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-lg py-gutter-sm hover:brightness-110 transition-colors duration-state-change ease-state-change whitespace-nowrap"
                  >
                    <span className="font-label text-label-lg">Terapkan Penyesuaian</span>
                  </button>
                </footer>
              )}
            </article>
          </section>
        </div>

        {/* Right column: Checklist Pemulihan & DOMS Chart */}
        <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
          {/* Checklist Pemulihan */}
          <section aria-label="Checklist Pemulihan">
            <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between gap-gutter-md">
                <div>
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Checklist Pemulihan
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Target harian pasca-latihan
                  </p>
                </div>
                <span className="font-mono text-mono-md text-light-primary dark:text-sky-blue tabular-nums">
                  {checkedCount} / {recoveryChecklist.length}
                </span>
              </header>

              <div className="flex flex-col divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
                {recoveryChecklist.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`${
                      idx === recoveryChecklist.length - 1 ? 'pt-gutter-md' : 'py-gutter-md'
                    } flex items-center justify-between gap-gutter-md`}
                  >
                    <div className="flex items-center gap-gutter-md">
                      <span
                        className={`material-symbols-outlined text-[20px] ${
                          item.checked
                            ? 'text-light-primary dark:text-sky-blue'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                        aria-hidden="true"
                      >
                        {item.icon}
                      </span>
                      <div>
                        <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface block">
                          {item.label}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {item.subtitle}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.checked}
                      aria-label={item.label}
                      onClick={() => toggleRecoveryItem(item.id)}
                      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue ${
                        item.checked
                          ? 'bg-light-primary dark:bg-dark-primary-container'
                          : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-6 w-6 rounded-full transition-transform duration-state-change ${
                          item.checked
                            ? 'translate-x-5 bg-light-on-primary dark:bg-dark-on-primary-container'
                            : 'translate-x-0 bg-light-surface-container-lowest dark:bg-dark-on-surface'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </article>
          </section>

          {/* 7-Day Mini Bar Chart of DOMS Levels */}
          <section aria-label="Grafik tingkat nyeri otot DOMS 7 hari">
            <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between gap-gutter-md">
                <div>
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Tingkat DOMS (7 Hari)
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Skala nyeri otot tertunda (1–5) · Ketuk batang untuk ubah
                  </p>
                </div>
                <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Rata-rata {domsAverage}
                </span>
              </header>

              <div className="grid grid-cols-7 gap-gutter-sm items-end pt-gutter-sm">
                {doms7Days.map((score, index) => {
                  const isToday = index === 6;
                  const barColor =
                    score <= 2 ? 'bg-optimal' : score === 3 ? 'bg-cobalt-blue' : 'bg-warning';
                  const heightPercent = `${score * 20}%`;
                  return (
                    <button
                      key={`${dayLabels[index]}-${index}`}
                      type="button"
                      onClick={() => {
                        // Hanya hari yang punya check-in (skor > 0) yang bisa diubah.
                        if (selectedAthlete && score > 0) {
                          void updateDomsDay(index, score >= 5 ? 1 : score + 1);
                        }
                      }}
                      aria-label={score > 0 ? `${dayLabels[index]}: DOMS ${score} dari 5` : `${dayLabels[index]}: belum ada data DOMS`}
                      className="flex flex-col items-center gap-gutter-xs group focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue rounded-sm"
                    >
                      <span
                        className={`font-mono text-mono-md tabular-nums ${
                          isToday
                            ? 'text-light-on-surface dark:text-dark-on-surface'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {score > 0 ? score : '–'}
                      </span>
                      <div className="w-full h-24 rounded-sm bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-end p-0.5 group-hover:ring-1 group-hover:ring-sky-blue/60">
                        <div
                          className={`w-full rounded-sm transition-all duration-state-change ${barColor}`}
                          style={{ height: heightPercent }}
                        />
                      </div>
                      <span
                        className={`font-label text-label-sm ${
                          isToday
                            ? 'text-light-primary dark:text-sky-blue'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {dayLabels[index]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </article>
          </section>
        </div>
      </div>
      )}
    </AppShell>
  );
}
