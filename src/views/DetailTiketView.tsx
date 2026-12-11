import React, { useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useKinetiq } from '../context/KinetiqContext';
import type { TicketCategory, TicketStatus } from '../types';

const CATEGORY_ICON: Record<TicketCategory, string> = {
  Bug: 'bug_report',
  'Permintaan Fitur': 'lightbulb',
  Pertanyaan: 'help',
  'Masalah Akun': 'manage_accounts',
  'Sinkronisasi Perangkat': 'bluetooth_disabled',
};

const STATUS_STEPS: { status: TicketStatus; label: string }[] = [
  { status: 'Baru', label: 'Baru' },
  { status: 'Dalam Antrian', label: 'Antrian' },
  { status: 'Diproses', label: 'Diproses' },
  { status: 'Menunggu Pengguna', label: 'Menunggu' },
  { status: 'Selesai', label: 'Selesai' },
];

export function DetailTiketView() {
  const {
    currentUser,
    tickets,
    selectedTicketId,
    sendTicketReply,
    submitTicketRating,
    reopenTicket,
    updateTicketMeta,
    navigate,
  } = useKinetiq();

  const ticket = tickets.find((t) => t.id === selectedTicketId) ?? null;
  const [replyText, setReplyText] = useState('');
  const [attachedFile, setAttachedFile] = useState<string | null>(null);
  const [starRating, setStarRating] = useState<number>(ticket?.rating ?? 5);
  const [ratingComment, setRatingComment] = useState<string>(ticket?.ratingComment ?? '');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const threadEndRef = useRef<HTMLDivElement>(null);
  const messageCount = ticket?.messages.length ?? 0;

  // Gulir ke pesan terbaru saat ada pesan baru
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messageCount]);

  const isAdmin = currentUser?.role === 'admin';
  const isOwner = Boolean(ticket && currentUser && ticket.createdById === currentUser.id);

  const runAction = async (fn: () => Promise<void>) => {
    setActionError('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Aksi gagal. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  if (!ticket) {
    return (
      <AppShell kicker="PUSAT BANTUAN" title="Detail Tiket" backRoute="bantuan" backLabel="Kembali ke Pusat Bantuan">
        <section className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
          <span className="material-symbols-outlined text-[32px] text-light-primary dark:text-sky-blue" aria-hidden="true">search_off</span>
          <p className="font-title text-title-md">Tiket tidak ditemukan</p>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Tiket mungkin masih dimuat atau Anda tidak memiliki akses.</p>
          <button type="button" onClick={() => navigate('bantuan')} className="min-h-[44px] rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-xl font-label text-label-lg">
            Kembali ke Pusat Bantuan
          </button>
        </section>
      </AppShell>
    );
  }

  const activeStepIndex = STATUS_STEPS.findIndex((s) => s.status === ticket.status);
  const canReply = !ticket.isClosed;

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || (!replyText.trim() && !attachedFile)) return;
    const text = replyText;
    const file = attachedFile;
    setReplyText('');
    setAttachedFile(null);
    void runAction(async () => {
      try {
        await sendTicketReply(ticket.id, text, file ?? undefined);
      } catch (err) {
        setReplyText(text); // kembalikan teks agar tidak hilang
        setAttachedFile(file);
        throw err;
      }
    });
  };

  const handleQuickAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAttachedFile(file.name);
    }
  };

  const statusBadgeClass =
    ticket.status === 'Selesai'
      ? 'bg-optimal text-on-optimal'
      : 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container';

  const priorityBadgeClass =
    ticket.priority === 'Kritis'
      ? 'bg-critical text-on-critical'
      : ticket.priority === 'Tinggi'
        ? 'bg-warning text-on-warning'
        : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-sky-blue border border-sky-blue/40';

  return (
    <AppShell
      kicker={ticket.id}
      title="Detail Tiket"
      backRoute="bantuan"
      backLabel="Kembali ke Pusat Bantuan"
      hideBottomNav
    >
      <div className="pb-36 lg:pb-28 flex flex-col gap-gutter-lg">
        {/* Ticket Header Card */}
        <section aria-label="Ringkasan tiket">
          <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
              <span className="inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-xs">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  {CATEGORY_ICON[ticket.category] ?? 'help'}
                </span>
                <span className="font-label text-label-sm">{ticket.category}</span>
              </span>

              <div className="flex items-center gap-gutter-xs">
                <span className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs ${priorityBadgeClass}`}>
                  <span className="font-label text-label-sm">{ticket.priority}</span>
                </span>
                <span className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs ${statusBadgeClass}`}>
                  <span className="font-label text-label-sm">{ticket.status}</span>
                </span>
              </div>
            </div>

            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface text-pretty">
              {ticket.title}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-pre-line">
              {ticket.description}
            </p>
            {ticket.bugSteps && (
              <details className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <summary className="cursor-pointer font-label text-label-sm">Langkah reproduksi bug</summary>
                <p className="whitespace-pre-line mt-gutter-xs">{ticket.bugSteps}</p>
              </details>
            )}
          </article>
        </section>

        {/* Status Progress Stepper */}
        <section aria-label="Progres status tiket">
          <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                Progres Status
              </span>
              {ticket.status !== 'Selesai' && (isOwner || isAdmin) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(() => updateTicketMeta(ticket.id, { status: 'Selesai' }))}
                  className="font-label text-label-sm text-light-primary dark:text-sky-blue hover:underline"
                >
                  Tandai Selesai
                </button>
              )}
            </div>
            <ol className="grid grid-cols-5 gap-gutter-xs text-center">
              {STATUS_STEPS.map((step, idx) => {
                const isDone = idx < activeStepIndex || (ticket.status === 'Selesai' && idx < 4);
                const isCurrent = idx === activeStepIndex;
                return (
                  <li key={step.status} className="flex flex-col items-center gap-gutter-xs">
                    <span
                      className={`w-7 h-7 rounded-full inline-flex items-center justify-center ${
                        isCurrent
                          ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container shadow-[0_0_12px_rgba(33,150,243,0.3)]'
                          : isDone
                            ? 'bg-optimal text-on-optimal'
                            : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {isCurrent && step.status === 'Selesai'
                          ? 'check_circle'
                          : isDone
                            ? 'check'
                            : isCurrent
                              ? 'radio_button_checked'
                              : 'circle'}
                      </span>
                    </span>
                    <span
                      className={`font-label text-label-sm ${
                        isCurrent
                          ? 'text-light-primary dark:text-sky-blue'
                          : isDone
                            ? 'text-light-on-surface dark:text-dark-on-surface'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </article>
        </section>

        {/* Info Panel */}
        <section aria-label="Informasi tiket">
          <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg grid grid-cols-2 md:grid-cols-4 gap-gutter-md">
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Dibuat oleh
              </span>
              <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                {ticket.createdBy}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Ditugaskan ke
              </span>
              <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                {ticket.assignedTo}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Waktu dibuat
              </span>
              <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {ticket.createdAt}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Terakhir diperbarui
              </span>
              <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {ticket.updatedAt}
              </span>
            </div>
            <div className="col-span-2 md:col-span-4 pt-gutter-sm border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex items-center justify-between">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Target SLA
              </span>
              <span className={`font-mono text-mono-md tabular-nums ${ticket.slaBreached ? 'text-light-error dark:text-dark-error' : 'text-light-primary dark:text-sky-blue'}`}>
                {ticket.slaText}
              </span>
            </div>
          </article>
        </section>

        {/* Conversation Thread */}
        <section aria-label="Percakapan tiket" className="flex flex-col gap-gutter-md">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase px-gutter-xs">
            Riwayat Percakapan
          </span>

          <div className="flex flex-col gap-gutter-md">
            {ticket.messages.length === 0 && (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs">Belum ada pesan.</p>
            )}
            {ticket.messages.map((msg) => {
              // Pesan milik akun yang sedang masuk selalu di kanan
              const isUser = msg.senderName === 'Anda';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-gutter-xs ${
                    isUser ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-sm md:max-w-md rounded-lg p-gutter-md flex flex-col gap-gutter-sm ${
                      isUser
                        ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container'
                        : 'bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {msg.text && <p className="font-body text-body-md text-pretty whitespace-pre-line">{msg.text}</p>}
                    {msg.attachment && (
                      <div className="inline-flex items-center gap-gutter-xs rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface px-gutter-sm py-gutter-xs w-fit">
                        <span
                          className="material-symbols-outlined text-[16px] text-light-primary dark:text-sky-blue"
                          aria-hidden="true"
                        >
                          {msg.attachment.type === 'image' ? 'image' : 'description'}
                        </span>
                        <span className="font-mono text-mono-md">{msg.attachment.name}</span>
                      </div>
                    )}
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {msg.senderName} · {msg.timestamp}
                  </span>
                </div>
              );
            })}
            <div ref={threadEndRef} className="scroll-mb-40" aria-hidden="true" />
          </div>
        </section>

        {actionError && (
          <p role="alert" className="rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-md py-gutter-sm font-body text-body-sm">
            {actionError}
          </p>
        )}

        {/* Resolved Rating Card */}
        {ticket.status === 'Selesai' && (
          <section aria-label="Penilaian layanan">
            {!ticket.isClosed && !isOwner ? (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tiket ditandai selesai. Menunggu pelapor memberi penilaian dan menutup tiket.
              </div>
            ) : ticket.isClosed ? (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-optimal p-gutter-lg flex flex-col sm:flex-row items-center justify-between gap-gutter-md text-center sm:text-left">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Terima kasih atas penilaian Anda ({ticket.rating ?? starRating}/5). Tiket telah ditutup.
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(() => reopenTicket(ticket.id))}
                  className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-xs hover:border-sky-blue/60 whitespace-nowrap"
                >
                  <span className="font-label text-label-sm">Buka Kembali Tiket</span>
                </button>
              </div>
            ) : (
              <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Bagaimana layanan kami?
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Beri nilai penanganan tim support untuk tiket ini
                  </p>
                </div>

                {/* 1-5 Star Rating */}
                <div role="radiogroup" aria-label="Penilaian bintang 1 sampai 5" className="flex items-center gap-gutter-sm">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= starRating;
                    return (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={star === starRating}
                        aria-label={`${star} bintang`}
                        onClick={() => setStarRating(star)}
                        className={`p-gutter-xs transition-transform duration-state-change hover:scale-110 ${
                          active ? 'text-warning' : 'text-light-outline dark:text-dark-outline'
                        }`}
                      >
                        <span
                          className={`material-symbols-outlined text-[28px] ${
                            active ? 'material-symbols-filled' : ''
                          }`}
                          aria-hidden="true"
                        >
                          star
                        </span>
                      </button>
                    );
                  })}
                </div>

                <textarea
                  rows={2}
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  placeholder="Tulis komentar tambahan (opsional)..."
                  aria-label="Komentar penilaian"
                  className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction(() => submitTicketRating(ticket.id, starRating, ratingComment))}
                    className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-lg py-gutter-sm hover:brightness-110 transition-colors duration-state-change"
                  >
                    <span className="font-label text-label-lg">Tutup Tiket</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction(() => reopenTicket(ticket.id))}
                    className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-sm hover:border-sky-blue/60 transition-colors duration-state-change"
                  >
                    <span className="font-label text-label-lg">Buka Kembali Tiket</span>
                  </button>
                </div>
              </article>
            )}
          </section>
        )}
      </div>

      {/* Bottom Reply Composer */}
      <form
        onSubmit={handleSendReply}
        className="fixed bottom-0 left-0 lg:left-[264px] right-0 z-20 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md border-t border-light-outline-variant dark:border-dark-outline-variant px-page-margin py-gutter-sm"
      >
        <div className="max-w-6xl mx-auto flex flex-col gap-gutter-xs">
          {!canReply && (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-xs">
              Tiket sudah ditutup. Buka kembali tiket untuk melanjutkan percakapan.
            </p>
          )}
          {canReply && attachedFile && (
            <div className="flex items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-xs rounded-md bg-light-secondary-container/60 dark:bg-dark-secondary-container/60 w-fit">
              <span className="font-mono text-body-sm text-light-on-secondary-container dark:text-dark-on-secondary-container">
                {attachedFile}
              </span>
              <button
                type="button"
                onClick={() => setAttachedFile(null)}
                aria-label="Hapus lampiran"
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          )}

          {canReply && (
          <div className="flex items-center gap-gutter-sm">
            <label
              aria-label="Lampirkan file"
              className="inline-flex items-center justify-center w-10 h-10 min-w-[44px] min-h-[44px] rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant shrink-0 hover:border-sky-blue/60 transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                attach_file
              </span>
              <input type="file" onChange={(e) => { handleQuickAttach(e); e.target.value = ''; }} className="sr-only" />
            </label>

            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={isAdmin ? 'Tulis balasan resmi untuk pelapor...' : 'Tulis balasan...'}
              aria-label="Tulis balasan"
              className="w-full min-h-[44px] rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
            />

            <button
              type="submit"
              disabled={busy || (!replyText.trim() && !attachedFile)}
              className="min-h-[44px] disabled:opacity-60 inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-lg py-gutter-sm shrink-0 hover:brightness-110 transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="font-label text-label-lg">{busy ? 'Mengirim…' : 'Kirim'}</span>
            </button>
          </div>
          )}
        </div>
      </form>
    </AppShell>
  );
}
