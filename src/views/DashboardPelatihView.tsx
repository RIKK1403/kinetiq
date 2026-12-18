import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useKinetiq } from '../context/KinetiqContext';
import { BTN_PRIMARY, BTN_SECONDARY, ERROR_BOX, INFO_CARD, INPUT_CLASS, LABEL_CLASS, MODAL_OVERLAY, MODAL_PANEL } from '../components/formStyles';
import type { Athlete, AthleteAccountOption, ReadinessStatus } from '../types';

type FilterStatus = 'semua' | ReadinessStatus;
type SortMode = 'acwr' | 'readiness';

export function DashboardPelatihView() {
  const { athletes, navigate, isDataLoading, addAthlete, removeAthlete, pendingAthletes } = useKinetiq();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addMode, setAddMode] = useState<'pilih' | 'manual'>('pilih');
  const [addNotice, setAddNotice] = useState('');
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newSport, setNewSport] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const openAdd = () => {
    setNewName(''); setNewSport(''); setNewEmail(''); setFormError(''); setAddMode('pilih'); setIsAddOpen(true);
  };

  const handleAddAthlete = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!newName.trim() && !newEmail.trim()) { setFormError('Isi nama atlet atau email akun atlet.'); return; }
    if (!newSport.trim()) { setFormError('Cabang olahraga wajib diisi.'); return; }
    setIsSaving(true);
    try {
      await addAthlete({ name: newName, sport: newSport, email: newEmail });
      setIsAddOpen(false);
      setAddNotice(newEmail.trim()
        ? 'Permintaan terkirim. Atlet akan masuk tim setelah menerima permintaan Anda di menu Feedback.'
        : 'Atlet ditambahkan ke tim.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Atlet gagal ditambahkan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelRequest = async (id: string) => {
    setCancelingId(id);
    try {
      await removeAthlete(id);
    } catch (err) {
      setAddNotice(err instanceof Error ? err.message : 'Permintaan gagal dibatalkan.');
    } finally {
      setCancelingId(null);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      await removeAthlete(id);
      setSelectedAthlete(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Atlet gagal dihapus.');
    } finally {
      setConfirmDelete(false);
    }
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterStatus>('semua');
  const [sortBy, setSortBy] = useState<SortMode>('acwr');
  const [selectedAthlete, setSelectedAthlete] = useState<Athlete | null>(null);

  const filteredAndSortedAthletes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = athletes.filter((athlete) => {
      const matchesQuery =
        !query ||
        athlete.name.toLowerCase().includes(query) ||
        athlete.sport.toLowerCase().includes(query);
      const matchesFilter = activeFilter === 'semua' || athlete.status === activeFilter;
      return matchesQuery && matchesFilter;
    });

    return [...list].sort((a, b) => {
      const aRisk = a.status === 'berisiko' ? 0 : 1;
      const bRisk = b.status === 'berisiko' ? 0 : 1;
      if (aRisk !== bRisk) return aRisk - bRisk;
      if (sortBy === 'acwr') {
        return b.acwr - a.acwr;
      }
      return b.readiness - a.readiness;
    });
  }, [athletes, searchQuery, activeFilter, sortBy]);

  const checkedInAthletes = athletes.filter((a) => a.checkedInToday);
  const atRiskCount = checkedInAthletes.filter((a) => a.status === 'berisiko').length;
  const teamAverage = checkedInAthletes.length
    ? `${Math.round(checkedInAthletes.reduce((sum, a) => sum + a.readiness, 0) / checkedInAthletes.length)}%`
    : '—';

  const filterChips: { key: FilterStatus; label: string }[] = [
    { key: 'semua', label: 'Semua' },
    { key: 'optimal', label: 'Optimal' },
    { key: 'moderat', label: 'Moderat' },
    { key: 'berisiko', label: 'Berisiko' },
  ];

  const getBadgeStyle = (athlete: Athlete) => {
    if (!athlete.checkedInToday) {
      return 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant';
    }
    if (athlete.status === 'berisiko') {
      return 'bg-critical text-on-critical';
    }
    if (athlete.status === 'optimal') {
      return 'bg-optimal text-on-optimal';
    }
    return 'bg-warning text-on-warning';
  };

  const getStatusLabel = (athlete: Athlete) => {
    if (!athlete.checkedInToday) return 'Belum check-in';
    if (athlete.status === 'berisiko') return `${athlete.readiness}% · Recovery`;
    if (athlete.status === 'optimal') return `${athlete.readiness}% · Optimal`;
    return `${athlete.readiness}% · Moderat`;
  };

  return (
    <AppShell kicker="KINETIQ · TIM & PELATIH" title="Dashboard Pelatih">
      {/* Summary Cards */}
      <section aria-label="Ringkasan tim" className="grid grid-cols-3 gap-gutter-sm sm:gap-gutter-md items-stretch">
        <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Total Atlet
          </span>
          <span className="font-headline text-headline-md sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {athletes.length}
          </span>
        </article>

        <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Rata-rata Tim
          </span>
          <span className="font-headline text-headline-md sm:text-headline-lg text-light-primary dark:text-sky-blue tabular-nums">
            {teamAverage}
          </span>
        </article>

        <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-critical/60 p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Atlet Berisiko
          </span>
          <div className="flex items-center gap-gutter-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-critical shrink-0" aria-hidden="true" />
            <span className="font-headline text-headline-md sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {atRiskCount}
            </span>
          </div>
        </article>
      </section>

      <section aria-label="Aksi tim" className="flex items-center justify-between gap-gutter-md flex-wrap">
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {athletes.length === 0
            ? 'Belum ada atlet di tim Anda.'
            : `${checkedInAthletes.length} dari ${athletes.length} atlet sudah check-in hari ini.`}
        </p>
        <button type="button" onClick={openAdd} className={BTN_PRIMARY}>
          <span className="font-label text-label-lg">+ Tambah Atlet</span>
        </button>
      </section>

      {addNotice && (
        <p role="status" className="rounded-md bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container px-gutter-md py-gutter-sm font-body text-body-sm flex items-start justify-between gap-gutter-sm">
          <span>{addNotice}</span>
          <button type="button" onClick={() => setAddNotice('')} aria-label="Tutup pemberitahuan" className="material-symbols-outlined text-[18px] shrink-0">close</button>
        </p>
      )}

      {pendingAthletes.length > 0 && (
        <section aria-label="Menunggu persetujuan atlet" className="rounded-lg border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs">
            <span className="material-symbols-outlined text-[18px] text-warning" aria-hidden="true">hourglass_top</span>
            <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Menunggu persetujuan atlet ({pendingAthletes.length})
            </span>
          </div>
          <ul className="flex flex-col gap-gutter-xs">
            {pendingAthletes.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-md py-gutter-sm">
                <span className="flex flex-col min-w-0">
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">{p.name}</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {p.sport} · dikirim {new Date(p.requestedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={cancelingId === p.id}
                  onClick={() => void handleCancelRequest(p.id)}
                  className="min-h-[40px] px-gutter-md font-label text-label-lg text-critical hover:underline disabled:opacity-60 shrink-0"
                >
                  {cancelingId === p.id ? 'Membatalkan…' : 'Batalkan'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Search Bar & Filter Chips */}
      <section aria-label="Pencarian dan filter atlet" className="flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-md">
        <div className="relative flex-1 md:max-w-md">
          <span
            className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau cabang olahraga..."
            aria-label="Cari atlet"
            className="w-full min-h-[44px] rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant pl-10 pr-gutter-lg py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
          />
        </div>

        <div className="flex items-center justify-between gap-gutter-sm">
          <div role="tablist" aria-label="Filter status kesiapan" className="flex flex-wrap items-center gap-gutter-xs">
            {filterChips.map((chip) => {
              const isSelected = activeFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveFilter(chip.key)}
                  className={`min-h-[36px] rounded-full px-gutter-md py-gutter-xs transition-colors duration-state-change whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue ${
                    isSelected
                      ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container'
                      : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span className="font-label text-label-sm">{chip.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSortBy((prev) => (prev === 'acwr' ? 'readiness' : 'acwr'))}
            aria-label="Urutkan daftar atlet"
            className="inline-flex items-center gap-gutter-xs min-h-[36px] rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0 hover:border-sky-blue/60 transition-colors duration-state-change whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              swap_vert
            </span>
            <span className="font-label text-label-sm">
              {sortBy === 'acwr' ? 'ACWR' : 'Skor'}
            </span>
          </button>
        </div>
      </section>

      {/* Sortable Athlete List (Pinned Risk Athletes First) */}
      <section aria-label="Daftar atlet" className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between px-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
            Atlet &amp; Kesiapan
          </span>
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
            Skor · ACWR
          </span>
        </div>

        {isDataLoading ? (
          <div className={INFO_CARD}>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Memuat data atlet…</p>
          </div>
        ) : athletes.length === 0 ? (
          <div className={INFO_CARD}>
            <span className="material-symbols-outlined text-[32px] text-light-primary dark:text-sky-blue" aria-hidden="true">group_add</span>
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Belum ada atlet</p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
              Pilih atlet dari daftar akun yang sudah terdaftar di KINETIQ. Setelah atlet menerima permintaan Anda, rencana latihan dan check-in hariannya muncul di sini.
            </p>
            <button type="button" onClick={openAdd} className={BTN_PRIMARY}>
              <span className="font-label text-label-lg">+ Tambah Atlet</span>
            </button>
          </div>
        ) : filteredAndSortedAthletes.length === 0 ? (
          <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[28px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">
              person_search
            </span>
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Atlet tidak ditemukan
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Coba ubah kata kunci pencarian atau pilih filter status kesiapan lainnya.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
            {filteredAndSortedAthletes.map((athlete) => {
              const isRisk = athlete.status === 'berisiko' && Boolean(athlete.checkedInToday);
              return (
                <button
                  key={athlete.id}
                  type="button"
                  onClick={() => { setFormError(''); setConfirmDelete(false); setSelectedAthlete(athlete); }}
                  className={`w-full text-left rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border p-gutter-md flex items-center justify-between gap-gutter-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue ${
                    isRisk
                      ? 'border-critical/70 hover:border-critical'
                      : 'border-light-outline-variant dark:border-dark-outline-variant hover:border-sky-blue/70'
                  }`}
                >
                  <div className="flex items-center gap-gutter-md min-w-0">
                    <div
                      className={`relative w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
                        isRisk
                          ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                          : 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                      }`}
                    >
                      <span className="font-label text-label-lg">{athlete.initials}</span>
                      {isRisk && (
                        <span
                          className="w-3 h-3 rounded-full bg-critical border-2 border-light-surface dark:border-dark-surface absolute -top-0.5 -right-0.5"
                          aria-label="Atlet berisiko"
                        />
                      )}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-gutter-xs">
                        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {athlete.name}
                        </span>
                        {athlete.pinned && (
                          <span
                            className="material-symbols-outlined text-[16px] text-critical shrink-0"
                            aria-hidden="true"
                          >
                            push_pin
                          </span>
                        )}
                      </div>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {athlete.sport}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-gutter-xs shrink-0">
                    <span
                      className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs whitespace-nowrap ${getBadgeStyle(athlete)}`}
                    >
                      <span className="font-label text-label-sm tabular-nums">
                        {getStatusLabel(athlete)}
                      </span>
                    </span>
                    <span
                      className={`font-mono text-mono-md tabular-nums ${
                        isRisk
                          ? 'text-light-on-surface dark:text-dark-on-surface'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      ACWR {athlete.acwr.toFixed(2)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Athlete Detail Modal */}
      {selectedAthlete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-athlete-name"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedAthlete(null);
          }}
          className="fixed inset-0 z-30 bg-black/50 dark:bg-black/70 flex items-end sm:items-center justify-center p-gutter-md"
        >
          <div className="w-full max-w-md rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md shadow-xl">
            <div className="flex items-start justify-between gap-gutter-md">
              <div>
                <h2
                  id="modal-athlete-name"
                  className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface"
                >
                  {selectedAthlete.name}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {selectedAthlete.sport} · RHR {selectedAthlete.rhr}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAthlete(null)}
                aria-label="Tutup detail atlet"
                className="inline-flex items-center justify-center w-10 h-10 min-w-[44px] min-h-[44px] rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-sky-blue/60"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-gutter-sm">
              <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-sm flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Kesiapan
                </span>
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {selectedAthlete.checkedInToday ? `${selectedAthlete.readiness}%` : '—'}
                </span>
              </div>
              <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-sm flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  ACWR
                </span>
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {selectedAthlete.acwr.toFixed(2)}
                </span>
              </div>
              <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-sm flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  HRV
                </span>
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {selectedAthlete.hrv}
                </span>
              </div>
            </div>

            <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-md flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Sesi Terakhir
              </span>
              <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums text-right">
                {selectedAthlete.lastSession}
              </span>
            </div>

            <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-md flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Akun atlet
              </span>
              <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface text-right">
                {selectedAthlete.linked ? 'Terhubung' : 'Belum ditautkan'}
              </span>
            </div>
            {!selectedAthlete.checkedInToday && (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Atlet belum check-in hari ini, jadi skor kesiapan belum tersedia.
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                const athleteId = selectedAthlete.id;
                setSelectedAthlete(null);
                navigate('rencana', { athleteId });
              }}
              className={BTN_SECONDARY}
            >
              <span className="font-label text-label-lg">Lihat Rencana Latihan</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const athleteId = selectedAthlete.id;
                setSelectedAthlete(null);
                navigate('feedback', { athleteId });
              }}
              className={BTN_SECONDARY}
            >
              <span className="font-label text-label-lg">Beri Feedback</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const athleteId = selectedAthlete.id;
                setSelectedAthlete(null);
                navigate('tren', { athleteId });
              }}
              className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-xl py-gutter-md hover:brightness-110 transition-colors duration-state-change"
            >
              <span className="font-label text-label-lg">Buka Risiko Cedera &amp; Pemulihan</span>
            </button>

            {formError && <p role="alert" className={ERROR_BOX}>{formError}</p>}
            {confirmDelete ? (
              <div className="flex flex-col gap-gutter-sm">
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {selectedAthlete.linked
                  ? 'Hanya hubungan Anda dengan atlet ini yang dihapus. Akun, data, dan pelatih lain atlet tetap ada.'
                  : 'Atlet tanpa akun ini beserta datanya akan dihapus bila tidak ada pelatih lain.'}
              </p>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <button type="button" onClick={() => void handleRemove(selectedAthlete.id)} className={BTN_PRIMARY}>
                  <span className="font-label text-label-lg">Ya, hapus</span>
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} className={BTN_SECONDARY}>
                  <span className="font-label text-label-lg">Batal</span>
                </button>
              </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className="min-h-[40px] font-label text-label-lg text-critical hover:underline">
                Hapus atlet dari tim
              </button>
            )}
          </div>
        </div>
      )}

      {/* Add Athlete Modal */}
      {isAddOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-athlete-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSaving) setIsAddOpen(false);
          }}
          className={MODAL_OVERLAY}
        >
          <div className={`${MODAL_PANEL} max-h-[90vh] overflow-y-auto`}>
            <h2 id="add-athlete-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              Tambah Atlet
            </h2>
            <div role="tablist" aria-label="Cara menambah atlet" className="grid grid-cols-2 gap-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high p-gutter-xs">
              {([['pilih', 'Pilih dari Akun'], ['manual', 'Input Manual']] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={addMode === key}
                  onClick={() => { setFormError(''); setAddMode(key); }}
                  className={`min-h-[40px] rounded-full font-label text-label-lg transition-colors duration-state-change ${
                    addMode === key
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {addMode === 'pilih' ? (
              <AthletePicker
                onDone={(message) => { setIsAddOpen(false); setAddNotice(message); }}
                onCancel={() => setIsAddOpen(false)}
              />
            ) : (
              <form onSubmit={handleAddAthlete} className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="athlete-email" className={LABEL_CLASS}>Email akun atlet (opsional)</label>
                  <input
                    id="athlete-email"
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="atlet@email.com"
                    className={INPUT_CLASS}
                  />
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Kosongkan untuk atlet yang tidak punya akun. Jika diisi, atlet perlu menerima permintaan Anda terlebih dahulu.
                  </p>
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="athlete-name" className={LABEL_CLASS}>Nama atlet</label>
                  <input
                    id="athlete-name"
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Kosongkan untuk memakai nama akun"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="athlete-sport" className={LABEL_CLASS}>Cabang olahraga</label>
                  <input
                    id="athlete-sport"
                    type="text"
                    required
                    value={newSport}
                    onChange={(e) => setNewSport(e.target.value)}
                    placeholder="Contoh: Lari Jarak Jauh"
                    className={INPUT_CLASS}
                  />
                </div>
                {formError && <p role="alert" className={ERROR_BOX}>{formError}</p>}
                <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
                  <button type="submit" disabled={isSaving} className={BTN_PRIMARY}>
                    <span className="font-label text-label-lg">{isSaving ? 'Menyimpan…' : 'Simpan Atlet'}</span>
                  </button>
                  <button type="button" disabled={isSaving} onClick={() => setIsAddOpen(false)} className={BTN_SECONDARY}>
                    <span className="font-label text-label-lg">Batal</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}

/** Pelatih memilih satu atau banyak akun atlet yang sudah terdaftar, tanpa mengetik data atlet satu per satu. */
function AthletePicker({ onDone, onCancel }: { onDone: (message: string) => void; onCancel: () => void }) {
  const { searchAthleteAccounts, addAthletesFromAccounts } = useKinetiq();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AthleteAccountOption[]>([]);
  const [selected, setSelected] = useState<Record<string, AthleteAccountOption>>({});
  const [sport, setSport] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      searchAthleteAccounts(query)
        .then((rows) => { if (!cancelled) { setResults(rows); setError(''); } })
        .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Daftar atlet gagal dimuat.'); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const selectedList = Object.values(selected);
  const needsSport = selectedList.some((a) => !a.athleteId);

  const toggle = (a: AthleteAccountOption) => {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[a.userId]) delete next[a.userId];
      else next[a.userId] = a;
      return next;
    });
  };

  const submit = async () => {
    setError('');
    setSaving(true);
    try {
      const { added, errors } = await addAthletesFromAccounts(selectedList.map((a) => a.userId), sport);
      if (errors.length && !added) {
        setError(errors.join(' '));
        return;
      }
      const base = `${added} permintaan terkirim. Atlet masuk tim setelah menerima permintaan di menu Feedback.`;
      onDone(errors.length ? `${base} Gagal: ${errors.join(' ')}` : base);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Atlet gagal ditambahkan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="relative">
        <span className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">
          search
        </span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama, cabang olahraga, atau email lengkap"
          aria-label="Cari akun atlet"
          className={`${INPUT_CLASS} pl-10`}
        />
      </div>

      <ul aria-label="Akun atlet terdaftar" aria-busy={loading} className="flex flex-col gap-gutter-xs max-h-[40vh] overflow-y-auto -mx-gutter-xs px-gutter-xs">
        {loading && results.length === 0 && (
          <li className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-md text-center">Memuat akun atlet…</li>
        )}
        {!loading && results.length === 0 && !error && (
          <li className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-md text-center">
            {query.trim() ? 'Tidak ada akun atlet yang cocok.' : 'Belum ada akun atlet yang terdaftar.'}
          </li>
        )}
        {results.map((a) => {
          const disabled = a.myStatus !== null;
          const checked = Boolean(selected[a.userId]);
          return (
            <li key={a.userId}>
              <label
                className={`flex items-center gap-gutter-md rounded-md border px-gutter-md py-gutter-sm transition-colors duration-state-change ${
                  disabled
                    ? 'opacity-60 cursor-not-allowed border-light-outline-variant dark:border-dark-outline-variant'
                    : checked
                      ? 'cursor-pointer border-cobalt-blue bg-cobalt-blue/10'
                      : 'cursor-pointer border-light-outline-variant dark:border-dark-outline-variant hover:border-sky-blue/60'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked || a.myStatus === 'accepted'}
                  disabled={disabled}
                  onChange={() => toggle(a)}
                  className="w-5 h-5 accent-cobalt-blue shrink-0"
                />
                <span className="flex flex-col min-w-0 flex-1">
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">{a.name}</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {a.sport ?? 'Cabang belum diisi'} · {a.emailMasked}
                  </span>
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap shrink-0">
                  {a.myStatus === 'accepted'
                    ? 'Di tim Anda'
                    : a.myStatus === 'pending'
                      ? 'Menunggu'
                      : a.coachCount > 0
                        ? `${a.coachCount} pelatih`
                        : ''}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {needsSport && (
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="picker-sport" className={LABEL_CLASS}>Cabang olahraga untuk atlet yang belum punya</label>
          <input
            id="picker-sport"
            type="text"
            value={sport}
            onChange={(e) => setSport(e.target.value)}
            placeholder="Contoh: Lari Jarak Jauh (kosong = Umum)"
            className={INPUT_CLASS}
          />
        </div>
      )}

      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Atlet boleh dilatih lebih dari satu pelatih. Data atlet baru terbuka untuk Anda setelah atlet menerima permintaan.
      </p>

      {error && <p role="alert" className={ERROR_BOX}>{error}</p>}

      <div className="grid grid-cols-2 gap-gutter-sm">
        <button type="button" disabled={saving || selectedList.length === 0} onClick={() => void submit()} className={BTN_PRIMARY}>
          <span className="font-label text-label-lg">
            {saving ? 'Mengirim…' : selectedList.length ? `Tambahkan (${selectedList.length})` : 'Pilih atlet'}
          </span>
        </button>
        <button type="button" disabled={saving} onClick={onCancel} className={BTN_SECONDARY}>
          <span className="font-label text-label-lg">Batal</span>
        </button>
      </div>
    </div>
  );
}
