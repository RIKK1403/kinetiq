import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useKinetiq } from '../context/KinetiqContext';
import { BTN_PRIMARY, BTN_SECONDARY, ERROR_BOX, INFO_CARD, INPUT_CLASS, LABEL_CLASS } from '../components/formStyles';
import type { CoachLink, FeedbackCategory, FeedbackMessage } from '../types';

const CATEGORIES: { key: FeedbackCategory; label: string; icon: string }[] = [
  { key: 'umum', label: 'Umum', icon: 'chat' },
  { key: 'latihan', label: 'Latihan', icon: 'directions_run' },
  { key: 'teknik', label: 'Teknik', icon: 'sports' },
  { key: 'pemulihan', label: 'Pemulihan', icon: 'self_improvement' },
  { key: 'mental', label: 'Mental', icon: 'psychology' },
  { key: 'nutrisi', label: 'Nutrisi', icon: 'restaurant' },
];
const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.key, c])) as Record<FeedbackCategory, (typeof CATEGORIES)[number]>;

const CARD = 'rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant';
const MUTED = 'text-light-on-surface-variant dark:text-dark-on-surface-variant';
const CHIP_BASE = 'min-h-[36px] rounded-full px-gutter-md py-gutter-xs inline-flex items-center gap-gutter-xs whitespace-nowrap shrink-0 transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue';
const CHIP_ON = 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container';
const CHIP_OFF = 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface';

function formatTime(iso: string) {
  return new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : name.slice(0, 2)).toUpperCase();
}

function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center" aria-label={`Penilaian ${value} dari 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          aria-hidden="true"
          style={{ fontSize: size }}
          className={`material-symbols-outlined ${n <= value ? 'material-symbols-filled text-warning' : 'opacity-30'}`}
        >
          star
        </span>
      ))}
    </span>
  );
}

interface Party {
  athleteId: string;
  coachId: string;
  /** nama pihak lawan bicara */
  partnerName: string;
}

export function FeedbackView() {
  const {
    currentUser, athletes, selectedTrendAthleteId, setSelectedTrendAthleteId, myCoaches,
    feedback, feedbackError, isDataLoading, respondCoachRequest, leaveCoach, navigate,
  } = useKinetiq();
  const isCoach = currentUser?.role === 'pelatih' || currentUser?.role === 'admin';
  const [selectedCoachId, setSelectedCoachId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [busyCoachId, setBusyCoachId] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState<string | null>(null);

  const myAthlete = !isCoach ? athletes[0] ?? null : null;
  const acceptedCoaches = myCoaches.filter((c) => c.status === 'accepted');
  const pendingCoaches = myCoaches.filter((c) => c.status === 'pending');

  // Atlet: pilih pelatih pertama secara otomatis.
  useEffect(() => {
    if (isCoach) return;
    if (!selectedCoachId || !acceptedCoaches.some((c) => c.coachId === selectedCoachId)) {
      setSelectedCoachId(acceptedCoaches[0]?.coachId ?? null);
    }
  }, [isCoach, acceptedCoaches, selectedCoachId]);

  const unreadFor = (athleteId: string, coachId: string) =>
    feedback.filter((f) => f.athleteId === athleteId && f.coachId === coachId && f.authorId !== currentUser?.id && !f.readAt).length;
  const lastFor = (athleteId: string, coachId: string) => {
    const thread = feedback.filter((f) => f.athleteId === athleteId && f.coachId === coachId);
    return thread[thread.length - 1] ?? null;
  };

  const party: Party | null = useMemo(() => {
    if (!currentUser) return null;
    if (isCoach) {
      const a = athletes.find((x) => x.id === selectedTrendAthleteId);
      return a ? { athleteId: a.id, coachId: currentUser.id, partnerName: a.name } : null;
    }
    const c = acceptedCoaches.find((x) => x.coachId === selectedCoachId);
    return c && myAthlete ? { athleteId: myAthlete.id, coachId: c.coachId, partnerName: c.name } : null;
  }, [currentUser, isCoach, athletes, selectedTrendAthleteId, acceptedCoaches, selectedCoachId, myAthlete]);

  const handleRespond = async (coach: CoachLink, accept: boolean) => {
    setActionError('');
    setBusyCoachId(coach.coachId);
    try {
      await respondCoachRequest(coach.coachId, accept);
      if (accept) setSelectedCoachId(coach.coachId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Permintaan gagal diproses.');
    } finally {
      setBusyCoachId(null);
    }
  };

  const handleLeave = async (coachId: string) => {
    setActionError('');
    setBusyCoachId(coachId);
    try {
      await leaveCoach(coachId);
      setConfirmLeave(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal keluar dari pelatih.');
    } finally {
      setBusyCoachId(null);
    }
  };

  const totalUnread = isCoach
    ? athletes.reduce((sum, a) => sum + unreadFor(a.id, currentUser?.id ?? ''), 0)
    : acceptedCoaches.reduce((sum, c) => sum + (myAthlete ? unreadFor(myAthlete.id, c.coachId) : 0), 0);

  return (
    <AppShell kicker={isCoach ? 'KINETIQ · PELATIH & ATLET' : 'KINETIQ · PELATIH SAYA'} title="Feedback">
      {feedbackError && <p role="alert" className={ERROR_BOX}>{feedbackError}</p>}
      {actionError && <p role="alert" className={ERROR_BOX}>{actionError}</p>}

      {/* Atlet: permintaan pelatih yang menunggu persetujuan */}
      {!isCoach && pendingCoaches.length > 0 && (
        <section aria-label="Permintaan pelatih" className={`${CARD} border-cobalt-blue/50 p-gutter-lg flex flex-col gap-gutter-md`}>
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[22px] text-light-primary dark:text-sky-blue" aria-hidden="true">person_add</span>
            <div className="flex flex-col">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Permintaan Pelatih</h2>
              <p className={`font-body text-body-sm ${MUTED}`}>
                Pelatih ini ingin melatih Anda. Setelah diterima, ia bisa melihat check-in, rencana latihan, dan hasil tes Anda.
              </p>
            </div>
          </div>
          <ul className="flex flex-col gap-gutter-sm">
            {pendingCoaches.map((c) => (
              <li key={c.coachId} className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-md">
                <span className="flex items-center gap-gutter-md min-w-0">
                  <span className="w-10 h-10 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container inline-flex items-center justify-center font-label text-label-lg shrink-0">
                    {initials(c.name)}
                  </span>
                  <span className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">{c.name}</span>
                    <span className={`font-body text-body-sm ${MUTED}`}>Dikirim {formatTime(c.createdAt)}</span>
                  </span>
                </span>
                <span className="grid grid-cols-2 gap-gutter-sm shrink-0">
                  <button type="button" disabled={busyCoachId === c.coachId} onClick={() => void handleRespond(c, true)} className={BTN_PRIMARY}>
                    <span className="font-label text-label-lg">Terima</span>
                  </button>
                  <button type="button" disabled={busyCoachId === c.coachId} onClick={() => void handleRespond(c, false)} className={BTN_SECONDARY}>
                    <span className="font-label text-label-lg">Tolak</span>
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Kosong */}
      {!isDataLoading && isCoach && athletes.length === 0 && (
        <section className={INFO_CARD}>
          <span className="material-symbols-outlined text-[32px] text-light-primary dark:text-sky-blue" aria-hidden="true">rate_review</span>
          <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Belum ada atlet untuk diberi feedback</p>
          <p className={`font-body text-body-sm ${MUTED} max-w-md`}>
            Pilih atlet di Dashboard Pelatih. Feedback bisa dikirim setelah atlet menerima permintaan Anda.
          </p>
          <button type="button" onClick={() => navigate('kesiapan')} className={BTN_PRIMARY}>
            <span className="font-label text-label-lg">Ke Dashboard Pelatih</span>
          </button>
        </section>
      )}
      {!isDataLoading && !isCoach && acceptedCoaches.length === 0 && pendingCoaches.length === 0 && (
        <section className={INFO_CARD}>
          <span className="material-symbols-outlined text-[32px] text-light-primary dark:text-sky-blue" aria-hidden="true">sports</span>
          <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Belum ada pelatih</p>
          <p className={`font-body text-body-sm ${MUTED} max-w-md`}>
            Pelatih dapat memilih akun Anda dari daftar atlet KINETIQ. Permintaannya akan muncul di halaman ini, dan Anda boleh menerima lebih dari satu pelatih.
          </p>
        </section>
      )}

      {((isCoach && athletes.length > 0) || (!isCoach && acceptedCoaches.length > 0)) && (
        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-gutter-lg items-start">
          {/* Daftar lawan bicara */}
          <aside aria-label={isCoach ? 'Daftar atlet' : 'Pelatih saya'} className={`${CARD} p-gutter-sm flex flex-col gap-gutter-xs`}>
            <div className="flex items-center justify-between px-gutter-sm pt-gutter-xs pb-gutter-sm">
              <span className={`font-label text-label-sm uppercase ${MUTED}`}>
                {isCoach ? `Atlet (${athletes.length})` : `Pelatih Saya (${acceptedCoaches.length})`}
              </span>
              {totalUnread > 0 && (
                <span className="rounded-full bg-critical text-on-critical px-gutter-sm font-label text-label-sm tabular-nums">{totalUnread} baru</span>
              )}
            </div>
            <ul className="flex lg:flex-col gap-gutter-xs overflow-x-auto lg:overflow-visible pb-gutter-xs lg:pb-0">
              {(isCoach
                ? athletes.map((a) => ({ key: a.id, name: a.name, sub: a.sport, athleteId: a.id, coachId: currentUser?.id ?? '', active: a.id === selectedTrendAthleteId, onSelect: () => setSelectedTrendAthleteId(a.id) }))
                : acceptedCoaches.map((c) => ({ key: c.coachId, name: c.name, sub: 'Pelatih', athleteId: myAthlete?.id ?? '', coachId: c.coachId, active: c.coachId === selectedCoachId, onSelect: () => setSelectedCoachId(c.coachId) }))
              ).map((item) => {
                const unread = unreadFor(item.athleteId, item.coachId);
                const last = lastFor(item.athleteId, item.coachId);
                return (
                  <li key={item.key} className="shrink-0 lg:shrink min-w-[200px] lg:min-w-0">
                    <button
                      type="button"
                      onClick={item.onSelect}
                      aria-current={item.active ? 'true' : undefined}
                      className={`w-full text-left rounded-md px-gutter-sm py-gutter-sm flex items-center gap-gutter-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue ${
                        item.active
                          ? 'bg-cobalt-blue/12 dark:bg-sky-blue/15'
                          : 'hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                      }`}
                    >
                      <span className="w-10 h-10 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container inline-flex items-center justify-center font-label text-label-lg shrink-0">
                        {initials(item.name)}
                      </span>
                      <span className="flex flex-col min-w-0 flex-1">
                        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">{item.name}</span>
                        <span className={`font-body text-body-sm ${MUTED} truncate`}>
                          {last ? last.body : item.sub}
                        </span>
                      </span>
                      {unread > 0 && (
                        <span className="min-w-[22px] h-[22px] rounded-full bg-critical text-on-critical inline-flex items-center justify-center font-label text-label-sm tabular-nums shrink-0" aria-label={`${unread} feedback belum dibaca`}>
                          {unread}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {party ? (
            <FeedbackThread
              key={`${party.athleteId}-${party.coachId}`}
              party={party}
              isCoach={isCoach}
              headerAction={!isCoach ? (
                confirmLeave === party.coachId ? (
                  <span className="flex items-center gap-gutter-xs">
                    <button type="button" disabled={busyCoachId === party.coachId} onClick={() => void handleLeave(party.coachId)} className="min-h-[36px] px-gutter-md rounded-full bg-critical text-on-critical font-label text-label-sm disabled:opacity-60">
                      Ya, berhenti
                    </button>
                    <button type="button" onClick={() => setConfirmLeave(null)} className={`min-h-[36px] px-gutter-md font-label text-label-sm ${MUTED}`}>
                      Batal
                    </button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setConfirmLeave(party.coachId)} className="min-h-[36px] px-gutter-sm font-label text-label-sm text-critical hover:underline">
                    Berhenti dilatih
                  </button>
                )
              ) : null}
            />
          ) : (
            <section className={INFO_CARD}>
              <p className={`font-body text-body-md ${MUTED}`}>Pilih {isCoach ? 'atlet' : 'pelatih'} untuk membuka feedback.</p>
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
}

function FeedbackThread({ party, isCoach, headerAction }: { party: Party; isCoach: boolean; headerAction: React.ReactNode }) {
  const { currentUser, feedback, weekSessions, sendFeedback, deleteFeedback, markFeedbackRead } = useKinetiq();
  const [filter, setFilter] = useState<'semua' | FeedbackCategory>('semua');
  const [category, setCategory] = useState<FeedbackCategory>('latihan');
  const [rating, setRating] = useState<number | null>(null);
  const [sessionId, setSessionId] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  const thread = useMemo(
    () => feedback.filter((f) => f.athleteId === party.athleteId && f.coachId === party.coachId),
    [feedback, party.athleteId, party.coachId],
  );
  const visible = filter === 'semua' ? thread : thread.filter((f) => f.category === filter);
  const sessions = weekSessions.filter((s) => s.athlete_id === party.athleteId);
  const sessionLabel = (id: string | null) => {
    if (!id) return null;
    const s = weekSessions.find((x) => x.id === id);
    return s ? `${s.title} · ${new Date(`${s.session_date}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}` : 'Sesi latihan';
  };

  // Tandai pesan lawan bicara sebagai dibaca saat percakapan terbuka.
  useEffect(() => {
    void markFeedbackRead(party.athleteId, party.coachId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread.length, party.athleteId, party.coachId]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [visible.length]);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!body.trim() || sending) return;
    setError('');
    setSending(true);
    try {
      await sendFeedback({ athleteId: party.athleteId, coachId: party.coachId, category, body, rating, sessionId: sessionId || null });
      setBody(''); setRating(null); setSessionId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Feedback gagal dikirim.');
    } finally {
      setSending(false);
    }
  };

  const remove = async (f: FeedbackMessage) => {
    try {
      await deleteFeedback(f.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Feedback gagal dihapus.');
    }
  };

  const ratingPrompt = isCoach ? 'Nilai performa atlet' : 'Nilai sesi / arahan pelatih';

  return (
    <section aria-label={`Feedback dengan ${party.partnerName}`} className={`${CARD} flex flex-col min-h-[420px]`}>
      <header className="flex items-center justify-between gap-gutter-sm px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div className="flex flex-col min-w-0">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">{party.partnerName}</h2>
          <span className={`font-body text-body-sm ${MUTED}`}>
            {thread.length ? `${thread.length} feedback` : 'Belum ada feedback'}
          </span>
        </div>
        {headerAction}
      </header>

      <div role="tablist" aria-label="Filter kategori feedback" className="flex gap-gutter-xs overflow-x-auto px-gutter-lg py-gutter-sm">
        {[{ key: 'semua' as const, label: 'Semua', icon: 'apps' }, ...CATEGORIES].map((c) => (
          <button
            key={c.key}
            type="button"
            role="tab"
            aria-selected={filter === c.key}
            onClick={() => setFilter(c.key)}
            className={`${CHIP_BASE} ${filter === c.key ? CHIP_ON : CHIP_OFF}`}
          >
            <span className="font-label text-label-sm">{c.label}</span>
          </button>
        ))}
      </div>

      <div ref={listRef} className="flex-1 max-h-[55vh] overflow-y-auto px-gutter-lg py-gutter-md flex flex-col gap-gutter-md" aria-live="polite">
        {visible.length === 0 && (
          <p className={`font-body text-body-sm ${MUTED} text-center py-gutter-xl`}>
            {thread.length
              ? 'Tidak ada feedback di kategori ini.'
              : isCoach
                ? `Mulai beri feedback untuk ${party.partnerName}: evaluasi sesi, teknik, atau pemulihan.`
                : `Kirim feedback ke ${party.partnerName}: bagaimana rasanya sesi latihan Anda?`}
          </p>
        )}
        {visible.map((f) => {
          const mine = f.authorId === currentUser?.id;
          const cat = CATEGORY_MAP[f.category] ?? CATEGORY_MAP.umum;
          const linked = sessionLabel(f.sessionId);
          return (
            <article key={f.id} className={`flex flex-col gap-gutter-xs max-w-[85%] ${mine ? 'self-end items-end' : 'self-start items-start'}`}>
              <div className={`flex items-center gap-gutter-xs font-label text-label-sm ${MUTED}`}>
                <span>{mine ? 'Anda' : party.partnerName}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={f.createdAt}>{formatTime(f.createdAt)}</time>
              </div>
              <div
                className={`rounded-lg px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs ${
                  mine
                    ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container rounded-br-sm'
                    : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface rounded-bl-sm'
                }`}
              >
                <div className="flex items-center gap-gutter-sm flex-wrap">
                  <span className="inline-flex items-center gap-[2px] font-label text-label-sm opacity-90">
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">{cat.icon}</span>
                    {cat.label}
                  </span>
                  {f.rating != null && <Stars value={f.rating} size={14} />}
                </div>
                {linked && (
                  <span className="inline-flex items-center gap-[2px] font-label text-label-sm opacity-90">
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">event</span>
                    {linked}
                  </span>
                )}
                <p className="font-body text-body-md whitespace-pre-wrap break-words">{f.body}</p>
              </div>
              <div className={`flex items-center gap-gutter-sm font-label text-label-sm ${MUTED}`}>
                {mine && <span>{f.readAt ? 'Dibaca' : 'Terkirim'}</span>}
                {mine && (
                  <button type="button" onClick={() => void remove(f)} className="hover:text-critical hover:underline">
                    Hapus
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <form onSubmit={submit} className="border-t border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-md flex flex-col gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <span className={LABEL_CLASS}>Kategori</span>
          <div className="flex gap-gutter-xs overflow-x-auto pb-gutter-xs">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                aria-pressed={category === c.key}
                onClick={() => setCategory(c.key)}
                className={`${CHIP_BASE} ${category === c.key ? CHIP_ON : CHIP_OFF}`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{c.icon}</span>
                <span className="font-label text-label-sm">{c.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <span className={LABEL_CLASS}>{ratingPrompt} (opsional)</span>
            <div className="flex items-center gap-gutter-xs min-h-[40px]">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating((prev) => (prev === n ? null : n))}
                  aria-label={`Beri ${n} bintang`}
                  aria-pressed={rating != null && n <= rating}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                >
                  <span className={`material-symbols-outlined text-[22px] ${rating != null && n <= rating ? 'material-symbols-filled text-warning' : MUTED}`} aria-hidden="true">
                    star
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="feedback-session" className={LABEL_CLASS}>Terkait sesi minggu ini (opsional)</label>
            <select
              id="feedback-session"
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Tidak terkait sesi</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>{sessionLabel(s.id)}</option>
              ))}
            </select>
          </div>
        </div>

        <label htmlFor="feedback-body" className="sr-only">Isi feedback</label>
        <textarea
          id="feedback-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void submit();
          }}
          rows={3}
          maxLength={2000}
          placeholder={isCoach ? 'Contoh: Pacing interval sudah konsisten, jaga cadence di 180 spm.' : 'Contoh: Sesi tempo terasa berat di km terakhir, betis agak kaku.'}
          className={`${INPUT_CLASS} resize-y`}
        />
        {error && <p role="alert" className={ERROR_BOX}>{error}</p>}
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className={`font-body text-body-sm ${MUTED} tabular-nums`}>{body.length}/2000</span>
          <button type="submit" disabled={sending || !body.trim()} className={BTN_PRIMARY}>
            <span className="material-symbols-outlined text-[18px] mr-gutter-xs" aria-hidden="true">send</span>
            <span className="font-label text-label-lg">{sending ? 'Mengirim…' : 'Kirim Feedback'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
