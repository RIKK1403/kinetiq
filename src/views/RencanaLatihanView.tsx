import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useKinetiq } from '../context/KinetiqContext';
import { BTN_PRIMARY, BTN_SECONDARY, ERROR_BOX, INFO_CARD, INPUT_CLASS, LABEL_CLASS } from '../components/formStyles';
import { isoWeekNumber, todayDayKey } from '../utils/week';
import type { Athlete, DayKey, IntensityLevel } from '../types';

const STATUS_LABEL: Record<Athlete['status'], string> = { optimal: 'Optimal', moderat: 'Moderat', berisiko: 'Berisiko' };

function DailyCheckInCard({ athlete, onSubmit }: { athlete: Athlete; onSubmit: (v: { readiness: number; hrv: number | null; rhr: number | null; doms: number | null }) => Promise<void> }) {
  const [editing, setEditing] = useState(!athlete.checkedInToday);
  const [readiness, setReadiness] = useState(athlete.checkedInToday ? athlete.readiness : 75);
  const [hrv, setHrv] = useState('');
  const [rhr, setRhr] = useState('');
  const [doms, setDoms] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toNumber = (v: string) => (v.trim() === '' ? null : Number(v));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const hrvValue = toNumber(hrv);
    const rhrValue = toNumber(rhr);
    if ((hrvValue !== null && (!Number.isFinite(hrvValue) || hrvValue < 10 || hrvValue > 250)) ||
        (rhrValue !== null && (!Number.isFinite(rhrValue) || rhrValue < 25 || rhrValue > 150))) {
      setError('Nilai HRV (10–250 ms) atau detak jantung istirahat (25–150 bpm) tidak wajar.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ readiness, hrv: hrvValue, rhr: rhrValue, doms });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in gagal disimpan.');
    } finally {
      setSaving(false);
    }
  };

  if (!editing && athlete.checkedInToday) {
    return (
      <section aria-label="Check-in harian" className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-optimal/60 px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex flex-col">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">Check-in hari ini selesai</span>
          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            Kesiapan {athlete.readiness}% · {STATUS_LABEL[athlete.status]} · ACWR {athlete.acwr.toFixed(2)}
          </span>
        </div>
        <button type="button" onClick={() => setEditing(true)} className={BTN_SECONDARY}>
          <span className="font-label text-label-lg">Perbarui</span>
        </button>
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} aria-label="Check-in harian" className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
      <div>
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Check-in Harian</h2>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Isi kondisi tubuh hari ini. Pelatih melihat hasilnya di dashboard dan jadwal latihan disesuaikan dengan skor ini.
        </p>
      </div>
      <div className="flex flex-col gap-gutter-xs">
        <label htmlFor="checkin-readiness" className={LABEL_CLASS}>
          Skor kesiapan: <span className="tabular-nums">{readiness}%</span>
        </label>
        <input id="checkin-readiness" type="range" min={0} max={100} step={1} value={readiness}
          onChange={(e) => setReadiness(Number(e.target.value))} className="w-full" />
      </div>
      <div className="grid grid-cols-2 gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="checkin-hrv" className={LABEL_CLASS}>HRV (ms, opsional)</label>
          <input id="checkin-hrv" type="number" inputMode="numeric" value={hrv} onChange={(e) => setHrv(e.target.value)} placeholder="65" className={INPUT_CLASS} />
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="checkin-rhr" className={LABEL_CLASS}>Detak istirahat (bpm, opsional)</label>
          <input id="checkin-rhr" type="number" inputMode="numeric" value={rhr} onChange={(e) => setRhr(e.target.value)} placeholder="52" className={INPUT_CLASS} />
        </div>
      </div>
      <div className="flex flex-col gap-gutter-xs">
        <span className={LABEL_CLASS}>Nyeri otot (DOMS), 1 ringan sampai 5 berat</span>
        <div role="radiogroup" aria-label="Level DOMS" className="grid grid-cols-5 gap-gutter-xs">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={doms === n} onClick={() => setDoms(doms === n ? null : n)}
              className={`min-h-[40px] rounded-md font-mono text-mono-md border ${doms === n
                ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container border-transparent'
                : 'bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant'}`}>
              {n}
            </button>
          ))}
        </div>
      </div>
      {error && <p role="alert" className={ERROR_BOX}>{error}</p>}
      <div className="flex gap-gutter-sm flex-wrap">
        <button type="submit" disabled={saving} className={BTN_PRIMARY}>
          <span className="font-label text-label-lg">{saving ? 'Menyimpan…' : 'Simpan Check-in'}</span>
        </button>
        {athlete.checkedInToday && (
          <button type="button" disabled={saving} onClick={() => setEditing(false)} className={BTN_SECONDARY}>
            <span className="font-label text-label-lg">Batal</span>
          </button>
        )}
      </div>
    </form>
  );
}

export function RencanaLatihanView() {
  const {
    schedule, acceptTodayAdvice, keepOriginalSchedule, addTrainingSession,
    currentUser, athletes, selectedTrendAthleteId, setSelectedTrendAthleteId,
    submitDailyCheckIn, isDataLoading, navigate, myCoaches,
  } = useKinetiq();
  const pendingCoachCount = myCoaches.filter((c) => c.status === 'pending').length;
  const isCoach = currentUser?.role === 'pelatih' || currentUser?.role === 'admin';
  const activeAthlete = athletes.find((a) => a.id === selectedTrendAthleteId) ?? null;
  const [selectedDay, setSelectedDay] = useState<DayKey>(todayDayKey());
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const [savingSession, setSavingSession] = useState(false);

  const [newDay, setNewDay] = useState<DayKey>(todayDayKey());
  const [newTitle, setNewTitle] = useState('Tempo Run');
  const [newDuration, setNewDuration] = useState('40 mnt');
  const [newIntensity, setNewIntensity] = useState<IntensityLevel>('Intensitas Sedang');

  const handleSelectDay = (day: DayKey) => {
    setSelectedDay(day);
    const el = document.getElementById(`card-${day}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setSessionError('');
    const icon =
      newIntensity === 'Intensitas Tinggi'
        ? 'directions_run'
        : newIntensity === 'Intensitas Sedang'
          ? 'fitness_center'
          : newIntensity === 'Pemulihan Penuh'
            ? 'hotel'
            : 'self_improvement';

    setSavingSession(true);
    try {
      await addTrainingSession({
        day: newDay,
        title: newTitle.trim(),
        duration: newDuration.trim() || '45 mnt',
        intensity: newIntensity,
        icon,
      });
      setSelectedDay(newDay);
      setIsAddModalOpen(false);
    } catch (err) {
      setSessionError(err instanceof Error ? err.message : 'Sesi gagal disimpan.');
    } finally {
      setSavingSession(false);
    }
  };

  const weekSelector = (
    <div role="tablist" aria-label="Pemilih hari dalam minggu" className="grid grid-cols-7 gap-gutter-xs">
      {(activeAthlete ? schedule : []).map((item) => {
        const isActive = selectedDay === item.day;
        return (
          <button
            key={item.day}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => handleSelectDay(item.day)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-gutter-xs py-gutter-sm rounded-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue ${
              isActive
                ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container shadow-[0_0_16px_rgba(33,150,243,0.3)]'
                : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
            }`}
          >
            <span className="font-label text-label-sm">{item.shortDay}</span>
            <span className="font-mono text-mono-md tabular-nums">{item.dateNumber}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <AppShell kicker={`KINETIQ · MINGGU ${isoWeekNumber(new Date())}`} title="Rencana Latihan" headerExtra={weekSelector}>
      {isCoach && athletes.length > 0 && (
        <section aria-label="Pilih atlet" className="flex items-center gap-gutter-sm flex-wrap">
          <label htmlFor="plan-athlete" className={LABEL_CLASS}>Rencana untuk:</label>
          <select
            id="plan-athlete"
            value={selectedTrendAthleteId ?? ''}
            onChange={(e) => setSelectedTrendAthleteId(e.target.value || null)}
            className="min-h-[40px] rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
          >
            {athletes.map((a) => (
              <option key={a.id} value={a.id}>{a.name} · {a.sport}</option>
            ))}
          </select>
        </section>
      )}

      {!isCoach && pendingCoachCount > 0 && (
        <section aria-label="Permintaan pelatih" className="rounded-lg border border-cobalt-blue/50 bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md flex-wrap">
          <span className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[22px] text-light-primary dark:text-sky-blue" aria-hidden="true">person_add</span>
            <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              {pendingCoachCount} pelatih ingin melatih Anda.
            </span>
          </span>
          <button type="button" onClick={() => navigate('feedback')} className={BTN_PRIMARY}>
            <span className="font-label text-label-lg">Lihat Permintaan</span>
          </button>
        </section>
      )}

      {!isDataLoading && !activeAthlete && (
        <section className={INFO_CARD}>
          <span className="material-symbols-outlined text-[32px] text-light-primary dark:text-sky-blue" aria-hidden="true">
            {isCoach ? 'group_add' : 'link_off'}
          </span>
          <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            {isCoach ? 'Belum ada atlet' : 'Akun Anda belum terhubung ke pelatih'}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
            {isCoach
              ? 'Tambahkan atlet di Dashboard Pelatih, lalu jadwalkan sesi latihannya di sini.'
              : `Pelatih dapat memilih akun Anda (${currentUser?.email ?? 'akun ini'}) dari daftar atlet. Terima permintaannya di menu Feedback, lalu rencana latihan dan check-in harian muncul di halaman ini.`}
          </p>
          {isCoach && (
            <button type="button" onClick={() => navigate('kesiapan')} className={BTN_PRIMARY}>
              <span className="font-label text-label-lg">Ke Dashboard Pelatih</span>
            </button>
          )}
        </section>
      )}

      {!isCoach && activeAthlete && (
        <DailyCheckInCard key={`${activeAthlete.id}-${activeAthlete.checkedInToday ? 'done' : 'todo'}`} athlete={activeAthlete} onSubmit={submitDailyCheckIn} />
      )}

      {/* Auto-Adaptation Banner */}
      <section
        aria-label="Status penyesuaian otomatis"
        className="rounded-lg bg-light-secondary-container dark:bg-dark-secondary-container border border-sky-blue/30 px-gutter-lg py-gutter-md flex items-center gap-gutter-md"
      >
        <span
          className="material-symbols-outlined text-[20px] text-light-on-secondary-container dark:text-dark-on-secondary-container shrink-0"
          aria-hidden="true"
        >
          auto_awesome
        </span>
        <p className="font-body text-body-sm text-light-on-secondary-container dark:text-dark-on-secondary-container text-pretty">
          Disesuaikan otomatis dengan skor kesiapan
        </p>
      </section>

      {/* Daily Schedule Cards (Senin - Minggu) */}
      <section aria-label="Jadwal latihan mingguan" className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
        {(activeAthlete ? schedule : []).map((item) => {
          const isTodayCard = item.isToday;
          const isSelected = selectedDay === item.day;

          if (isTodayCard) {
            return (
              <article
                key={item.day}
                id={`card-${item.day}`}
                className={`md:col-span-2 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high border p-gutter-lg flex flex-col gap-gutter-md ${
                  item.hasWarning ? 'border-warning shadow-[0_0_24px_rgba(245,158,11,0.14)]' : 'border-cobalt-blue shadow-[0_0_16px_rgba(33,150,243,0.12)]'
                } ${isSelected ? 'ring-2 ring-cobalt-blue/30' : ''}`}
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-label text-label-sm text-light-primary dark:text-sky-blue uppercase">
                      Hari Ini
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.dateLabel}
                    </span>
                  </div>
                  <span className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs whitespace-nowrap ${item.hasWarning ? 'bg-warning text-on-warning' : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-sky-blue'}`}>
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      {item.hasWarning ? 'warning' : 'sensors'}
                    </span>
                    <span className="font-label text-label-sm tabular-nums">
                      {item.readinessBadge}
                    </span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <span
                      className={`material-symbols-outlined text-[22px] shrink-0 ${
                        item.adaptationChoice === 'kept_original'
                          ? 'text-light-primary dark:text-sky-blue'
                          : 'text-warning'
                      }`}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {item.title}
                    </h2>
                  </div>
                  <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                    {item.duration}
                  </span>
                </div>

                <div className="flex items-center gap-gutter-sm">
                  <span className="inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high border border-warning/50 text-light-on-surface dark:text-dark-on-surface px-gutter-sm py-gutter-xs">
                    <span className="font-label text-label-sm">{item.intensity}</span>
                  </span>
                </div>

                {/* Warning Notice */}
                {item.hasWarning && (
                <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-warning/40 px-gutter-md py-gutter-sm flex items-start gap-gutter-sm">
                  <span
                    className="material-symbols-outlined text-[18px] text-warning shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    {item.adaptationChoice === 'accepted' ? 'check_circle' : 'warning'}
                  </span>
                  <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface text-pretty">
                    {item.warningMessage}
                  </p>
                </div>

                )}

                {item.hasWarning && item.adaptationChoice === 'pending' && (
                  <footer className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm pt-gutter-xs">
                    <button
                      type="button"
                      onClick={acceptTodayAdvice}
                      className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-lg py-gutter-sm shadow-[0_0_16px_rgba(33,150,243,0.22)] hover:brightness-110 transition-colors duration-state-change ease-state-change"
                    >
                      <span className="font-label text-label-lg whitespace-nowrap">
                        Terima Saran
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={keepOriginalSchedule}
                      className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-surface-container-high dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-sm hover:border-sky-blue/60 transition-colors duration-state-change ease-state-change"
                    >
                      <span className="font-label text-label-lg whitespace-nowrap">
                        Tetap Pakai Jadwal Awal
                      </span>
                    </button>
                  </footer>
                )}
              </article>
            );
          }

          const badgeClass =
            item.readinessType === 'success'
              ? 'bg-optimal text-on-optimal'
              : item.readinessType === 'projection'
                ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-sky-blue border border-sky-blue/40'
                : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant';

          const badgeIcon =
            item.readinessType === 'success'
              ? 'check_circle'
              : item.readinessType === 'projection'
                ? 'sensors'
                : 'bedtime';

          const intensityBadgeClass =
            item.intensity === 'Intensitas Tinggi'
              ? 'text-light-primary dark:text-sky-blue border border-sky-blue/40'
              : item.intensity === 'Intensitas Sedang'
                ? 'text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant';

          return (
            <article
              key={item.day}
              id={`card-${item.day}`}
              onClick={() => setSelectedDay(item.day)}
              className={`rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border p-gutter-lg flex flex-col gap-gutter-sm transition-colors duration-state-change cursor-pointer ${
                isSelected
                  ? 'border-cobalt-blue shadow-[0_0_16px_rgba(33,150,243,0.12)]'
                  : 'border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {item.dateLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs whitespace-nowrap ${badgeClass}`}
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    {badgeIcon}
                  </span>
                  <span className="font-label text-label-sm tabular-nums">
                    {item.readinessBadge}
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <span
                    className={`material-symbols-outlined text-[20px] shrink-0 ${
                      item.day === 'minggu'
                        ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        : 'text-light-primary dark:text-sky-blue'
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                    {item.title}
                  </h2>
                </div>
                <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                  {item.duration}
                </span>
              </div>

              <div className="flex items-center gap-gutter-sm">
                <span
                  className={`inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high px-gutter-sm py-gutter-xs ${intensityBadgeClass}`}
                >
                  <span className="font-label text-label-sm">{item.intensity}</span>
                </span>
              </div>
            </article>
          );
        })}
      </section>

      {/* Floating Action Button */}
      {isCoach && activeAthlete && (
      <div className="fixed bottom-24 lg:bottom-8 right-4 lg:right-8 z-20">
        <button
          type="button"
          onClick={() => { setSessionError(''); setIsAddModalOpen(true); }}
          className="min-h-[48px] inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-lg py-gutter-md shadow-[0_0_24px_rgba(33,150,243,0.35)] hover:brightness-110 transition-transform duration-state-change ease-state-change active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue whitespace-nowrap"
        >
          <span className="font-label text-label-lg">+ Tambah Sesi</span>
        </button>
      </div>
      )}

      {/* Add Session Modal */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-session-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddModalOpen(false);
          }}
          className="fixed inset-0 z-30 bg-black/50 dark:bg-black/70 flex items-end sm:items-center justify-center p-gutter-md"
        >
          <form
            onSubmit={handleCreateSession}
            className="w-full max-w-md rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md shadow-xl"
          >
            <div className="flex items-center justify-between gap-gutter-md">
              <h2
                id="add-session-title"
                className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface"
              >
                Tambah / Perbarui Sesi{activeAthlete ? ` · ${activeAthlete.name}` : ''}
              </h2>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="Tutup modal"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="session-day"
                className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Hari Target
              </label>
              <select
                id="session-day"
                value={newDay}
                onChange={(e) => setNewDay(e.target.value as DayKey)}
                className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              >
                {schedule.map((d) => (
                  <option key={d.day} value={d.day}>
                    {d.dateLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="session-name"
                className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Nama Sesi
              </label>
              <input
                id="session-name"
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Contoh: Tempo Run 10K"
                className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="session-duration"
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Durasi
                </label>
                <input
                  id="session-duration"
                  type="text"
                  required
                  value={newDuration}
                  onChange={(e) => setNewDuration(e.target.value)}
                  placeholder="45 mnt"
                  className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="session-intensity"
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Intensitas
                </label>
                <select
                  id="session-intensity"
                  value={newIntensity}
                  onChange={(e) => setNewIntensity(e.target.value as IntensityLevel)}
                  className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="Intensitas Tinggi">Intensitas Tinggi</option>
                  <option value="Intensitas Sedang">Intensitas Sedang</option>
                  <option value="Intensitas Rendah">Intensitas Rendah</option>
                  <option value="Pemulihan Penuh">Pemulihan Penuh</option>
                </select>
              </div>
            </div>

            {sessionError && <p role="alert" className={ERROR_BOX}>{sessionError}</p>}
            <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
              <button
                type="submit"
                disabled={savingSession}
                className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-lg py-gutter-sm hover:brightness-110"
              >
                <span className="font-label text-label-lg">{savingSession ? 'Menyimpan…' : 'Simpan Sesi'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-sm"
              >
                <span className="font-label text-label-lg">Batal</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
