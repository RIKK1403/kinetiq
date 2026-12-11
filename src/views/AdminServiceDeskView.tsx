import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useKinetiq } from '../context/KinetiqContext';
import type { SupportTicket, TicketCategory, TicketPriority, TicketStatus } from '../types';

const STATUSES: { status: TicketStatus; label: string }[] = [
  { status: 'Baru', label: 'Baru' },
  { status: 'Dalam Antrian', label: 'Antrian' },
  { status: 'Diproses', label: 'Diproses' },
  { status: 'Menunggu Pengguna', label: 'Menunggu' },
  { status: 'Selesai', label: 'Selesai' },
];

const PRIORITIES: TicketPriority[] = ['Rendah', 'Sedang', 'Tinggi', 'Kritis'];
const PRIORITY_RANK: Record<TicketPriority, number> = { Kritis: 0, Tinggi: 1, Sedang: 2, Rendah: 3 };

const CATEGORY_ICON: Record<TicketCategory, string> = {
  Bug: 'bug_report',
  'Permintaan Fitur': 'lightbulb',
  Pertanyaan: 'help',
  'Masalah Akun': 'manage_accounts',
  'Sinkronisasi Perangkat': 'bluetooth_disabled',
};

const CARD = 'rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant';
const FIELD =
  'w-full min-h-[44px] rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none disabled:opacity-60';
const LABEL = 'font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant';

const priorityStripe = (p: TicketPriority) =>
  p === 'Kritis' ? 'bg-critical' : p === 'Tinggi' ? 'bg-warning' : p === 'Sedang' ? 'bg-cobalt-blue' : 'bg-optimal';

const priorityPill = (p: TicketPriority) =>
  p === 'Kritis'
    ? 'bg-critical text-on-critical'
    : p === 'Tinggi'
      ? 'bg-warning text-on-warning'
      : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant';

const statusPill = (s: TicketStatus) =>
  s === 'Selesai'
    ? 'bg-optimal/20 text-light-on-surface dark:text-dark-on-surface ring-1 ring-inset ring-optimal/60'
    : s === 'Menunggu Pengguna'
      ? 'bg-warning/20 text-light-on-surface dark:text-dark-on-surface ring-1 ring-inset ring-warning/60'
      : s === 'Baru'
        ? 'bg-cobalt-blue/12 text-light-primary dark:text-sky-blue ring-1 ring-inset ring-cobalt-blue/40'
        : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface';

function Pill({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-gutter-sm py-[2px] font-label text-label-sm whitespace-nowrap ${className}`}>
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Kartu tiket (dipakai di daftar mobile & kolom kanban)               */
/* ------------------------------------------------------------------ */
function TicketCard({
  ticket,
  selected,
  compact,
  onSelect,
  draggable,
  onDragStart,
}: {
  ticket: SupportTicket;
  selected: boolean;
  compact?: boolean;
  onSelect: () => void;
  draggable?: boolean;
  onDragStart?: () => void;
}) {
  const lastMsg = ticket.messages[ticket.messages.length - 1];
  const waitingAdmin = lastMsg?.sender === 'user' && ticket.status !== 'Selesai';
  return (
    <button
      type="button"
      onClick={onSelect}
      draggable={draggable}
      onDragStart={onDragStart}
      aria-pressed={selected}
      className={`relative w-full text-left overflow-hidden ${CARD} ${compact ? 'p-gutter-md' : 'p-gutter-lg'} pl-[18px] flex flex-col gap-gutter-sm transition-[border-color,box-shadow] duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-cobalt-blue ${
        selected ? 'border-cobalt-blue shadow-[0_0_0_1px_var(--color-cobalt-blue)]' : 'hover:border-light-outline dark:hover:border-dark-outline'
      } ${draggable ? 'cursor-grab active:cursor-grabbing' : ''}`}
    >
      <span className={`absolute left-0 top-0 bottom-0 w-[5px] ${priorityStripe(ticket.priority)}`} aria-hidden="true" />
      <span className="flex items-center justify-between gap-gutter-sm">
        <span className="inline-flex items-center gap-gutter-xs font-mono text-[12px] text-light-primary dark:text-sky-blue">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{CATEGORY_ICON[ticket.category]}</span>
          {ticket.id}
        </span>
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
          {ticket.relativeTime}
        </span>
      </span>
      <span className={`font-title text-title-md text-light-on-surface dark:text-dark-on-surface ${compact ? 'line-clamp-2 text-[14px] leading-5' : 'line-clamp-2'}`}>
        {ticket.title}
      </span>
      {!compact && lastMsg && (
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-1">
          <strong className="font-label">{lastMsg.senderName}:</strong> {lastMsg.text || lastMsg.attachment?.name}
        </span>
      )}
      <span className="flex items-center gap-gutter-xs flex-wrap">
        {!compact && <Pill className={statusPill(ticket.status)}>{ticket.status}</Pill>}
        <Pill className={priorityPill(ticket.priority)}>{ticket.priority}</Pill>
        {ticket.slaBreached && <Pill className="bg-critical text-on-critical">Lewat SLA</Pill>}
        {waitingAdmin && (
          <span className="inline-flex items-center gap-[2px] font-label text-label-sm text-light-primary dark:text-sky-blue">
            <span className="w-2 h-2 rounded-full bg-cobalt-blue" aria-hidden="true" />
            Perlu dibalas
          </span>
        )}
      </span>
      {!compact && (
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
          {ticket.createdBy} · {ticket.assignedTo}
        </span>
      )}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Panel kelola tiket                                                  */
/* ------------------------------------------------------------------ */
function TicketPanel({
  ticket,
  admins,
  busy,
  onAction,
  onOpenChat,
  onClose,
  asSheet,
}: {
  ticket: SupportTicket;
  admins: { id: string; name: string }[];
  busy: boolean;
  onAction: (fn: () => Promise<void>, ok: string) => Promise<boolean>;
  onOpenChat: () => void;
  onClose?: () => void;
  asSheet?: boolean;
}) {
  const { updateTicketMeta, sendTicketReply, currentUser } = useKinetiq();
  const [noteDraft, setNoteDraft] = useState(ticket.internalNote ?? '');
  const [replyDraft, setReplyDraft] = useState('');
  const recent = ticket.messages.slice(-3);

  useEffect(() => {
    setNoteDraft(ticket.internalNote ?? '');
    setReplyDraft('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket.id]);

  const sendReply = async () => {
    const text = replyDraft.trim();
    if (!text) return;
    setReplyDraft('');
    const ok = await onAction(() => sendTicketReply(ticket.id, text), `Balasan terkirim ke ${ticket.createdBy}`);
    if (!ok) setReplyDraft(text);
  };

  return (
    <div className={`flex flex-col gap-gutter-lg ${asSheet ? '' : `${CARD} p-gutter-lg`}`}>
      {/* Kepala */}
      <div className="flex items-start gap-gutter-md">
        <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
          <span className="font-mono text-[12px] text-light-primary dark:text-sky-blue">{ticket.id} · {ticket.category}</span>
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">{ticket.title}</h2>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            oleh <strong className="font-label">{ticket.createdBy}</strong> · {ticket.createdAt}
          </span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            className="w-11 h-11 rounded-full inline-flex items-center justify-center shrink-0 bg-light-surface-container dark:bg-dark-surface-container-high"
          >
            <span className="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-gutter-xs">
        <Pill className={statusPill(ticket.status)}>{ticket.status}</Pill>
        <Pill className={priorityPill(ticket.priority)}>{ticket.priority}</Pill>
        <Pill className={ticket.slaBreached ? 'bg-critical text-on-critical' : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'}>
          SLA: {ticket.slaText}
        </Pill>
      </div>

      <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface whitespace-pre-line rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container-high p-gutter-md">
        {ticket.description}
      </p>

      {/* Kontrol */}
      <div className="grid grid-cols-2 gap-gutter-md">
        <label className="flex flex-col gap-gutter-xs">
          <span className={LABEL}>Status</span>
          <select
            value={ticket.status}
            disabled={busy}
            onChange={(e) => {
              const status = e.target.value as TicketStatus;
              void onAction(() => updateTicketMeta(ticket.id, { status }), `Status diubah ke ${status}`);
            }}
            className={FIELD}
          >
            {STATUSES.map((s) => <option key={s.status} value={s.status}>{s.status}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-gutter-xs">
          <span className={LABEL}>Prioritas</span>
          <select
            value={ticket.priority}
            disabled={busy}
            onChange={(e) => {
              const priority = e.target.value as TicketPriority;
              void onAction(() => updateTicketMeta(ticket.id, { priority }), `Prioritas diubah ke ${priority}`);
            }}
            className={FIELD}
          >
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-gutter-xs col-span-2">
          <span className={LABEL}>Ditugaskan ke</span>
          <select
            value={ticket.assignedAdminId ?? ''}
            disabled={busy}
            onChange={(e) => {
              const id = e.target.value || null;
              const name = admins.find((a) => a.id === id)?.name ?? null;
              void onAction(() => updateTicketMeta(ticket.id, { assignedAdminId: id, assignedName: name }), id ? `Ditugaskan ke ${name}` : 'Penugasan dikosongkan');
            }}
            className={FIELD}
          >
            <option value="">Tim Support (belum ditugaskan)</option>
            {admins.map((a) => (
              <option key={a.id} value={a.id}>{a.name}{a.id === currentUser?.id ? ' (Anda)' : ''}</option>
            ))}
          </select>
        </label>
      </div>

      {/* Percakapan singkat */}
      <section className="flex flex-col gap-gutter-sm" aria-label="Pesan terakhir">
        <div className="flex items-center justify-between">
          <span className={LABEL}>Percakapan ({ticket.messages.length})</span>
          <button type="button" onClick={onOpenChat} className="min-h-[36px] inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary dark:text-sky-blue">
            Buka percakapan penuh
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
          </button>
        </div>
        {recent.length === 0 && <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Belum ada pesan.</p>}
        {recent.map((m) => {
          const mine = m.senderName === 'Anda';
          return (
            <div key={m.id} className={`flex flex-col gap-[2px] ${mine ? 'items-end' : 'items-start'}`}>
              <p className={`max-w-[85%] rounded-[14px] px-gutter-md py-gutter-sm font-body text-body-md whitespace-pre-line ${mine ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container' : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'}`}>
                {m.text || m.attachment?.name}
              </p>
              <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{m.senderName} · {m.timestamp}</span>
            </div>
          );
        })}
        {ticket.isClosed ? (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Tiket sudah ditutup oleh pelapor.</p>
        ) : (
          <form
            className="flex items-end gap-gutter-sm"
            onSubmit={(e) => {
              e.preventDefault();
              void sendReply();
            }}
          >
            <label className="flex-1">
              <span className="sr-only">Balasan untuk pelapor</span>
              <textarea
                rows={2}
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                placeholder="Tulis balasan untuk pelapor…"
                className={`${FIELD} py-gutter-sm resize-none`}
              />
            </label>
            <button
              type="submit"
              disabled={busy || !replyDraft.trim()}
              aria-label="Kirim balasan"
              className="w-12 h-12 rounded-full inline-flex items-center justify-center shrink-0 bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container disabled:opacity-50"
            >
              <span className="material-symbols-outlined material-symbols-filled" aria-hidden="true">send</span>
            </button>
          </form>
        )}
      </section>

      {/* Catatan internal */}
      <section className="rounded-[12px] border border-warning/60 bg-warning/5 p-gutter-md flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">Catatan internal</span>
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-[2px]">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">visibility_off</span>
            Tidak terlihat pelapor
          </span>
        </div>
        <textarea
          rows={2}
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          placeholder="Catatan untuk tim support…"
          aria-label="Catatan internal"
          className={`${FIELD} py-gutter-sm resize-none`}
        />
        <button
          type="button"
          disabled={busy || noteDraft === (ticket.internalNote ?? '')}
          onClick={() => void onAction(() => updateTicketMeta(ticket.id, { internalNote: noteDraft }), 'Catatan internal disimpan')}
          className="self-end min-h-[40px] rounded-full px-gutter-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg disabled:opacity-50"
        >
          Simpan catatan
        </button>
      </section>

      {ticket.rating != null && (
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-gutter-xs">
          <span className="material-symbols-outlined material-symbols-filled text-[18px] text-warning" aria-hidden="true">star</span>
          Penilaian pelapor: {ticket.rating}/5{ticket.ratingComment ? ` — “${ticket.ratingComment}”` : ''}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Halaman                                                             */
/* ------------------------------------------------------------------ */
export function AdminServiceDeskView() {
  const { tickets, navigate, updateTicketMeta, listSupportAdmins } = useKinetiq();

  const [viewMode, setViewMode] = useState<'kanban' | 'tabel'>('kanban');
  const [statusFilter, setStatusFilter] = useState<TicketStatus | 'aktif' | 'semua'>('aktif');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TicketStatus | null>(null);
  const [admins, setAdmins] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ msg: string; error?: boolean } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    void listSupportAdmins().then(setAdmins);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Kunci scroll halaman saat panel mobile terbuka
  useEffect(() => {
    if (!sheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSheetOpen(false);
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [sheetOpen]);

  const showToast = (msg: string, error = false) => {
    window.clearTimeout(toastTimer.current);
    setToast({ msg, error });
    toastTimer.current = window.setTimeout(() => setToast(null), error ? 4500 : 2400);
  };

  const runAction = async (fn: () => Promise<void>, ok: string): Promise<boolean> => {
    setBusy(true);
    try {
      await fn();
      showToast(ok);
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Aksi gagal. Coba lagi.', true);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const sorted = useMemo(
    () =>
      [...tickets].sort(
        (a, b) =>
          Number(a.status === 'Selesai') - Number(b.status === 'Selesai') ||
          PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
          (b.lastActivityIso ?? '').localeCompare(a.lastActivityIso ?? ''),
      ),
    [tickets],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sorted.filter((t) => {
      const okStatus = statusFilter === 'semua' ? true : statusFilter === 'aktif' ? t.status !== 'Selesai' : t.status === statusFilter;
      const okQuery = !q || `${t.id} ${t.title} ${t.createdBy} ${t.category}`.toLowerCase().includes(q);
      return okStatus && okQuery;
    });
  }, [sorted, statusFilter, query]);

  const selected = tickets.find((t) => t.id === selectedId) ?? null;
  const desktopSelected = selected ?? filtered[0] ?? null;

  // KPI dari data nyata
  const kpi = useMemo(() => {
    const open = tickets.filter((t) => t.status === 'Baru' || t.status === 'Dalam Antrian').length;
    const needReply = tickets.filter((t) => t.status !== 'Selesai' && t.messages[t.messages.length - 1]?.sender === 'user').length;
    const breached = tickets.filter((t) => t.slaBreached && t.status !== 'Selesai').length;
    const rated = tickets.filter((t) => t.rating != null);
    const avg = rated.length ? (rated.reduce((s, t) => s + (t.rating ?? 0), 0) / rated.length).toFixed(1) : '—';
    return { open, needReply, breached, avg, ratedCount: rated.length };
  }, [tickets]);

  const categoryStats = useMemo(() => {
    const counts = new Map<TicketCategory, number>();
    tickets.forEach((t) => counts.set(t.category, (counts.get(t.category) ?? 0) + 1));
    const max = Math.max(1, ...counts.values());
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([cat, n]) => ({ cat, n, pct: (n / max) * 100 }));
  }, [tickets]);

  const statusCount = (s: TicketStatus) => tickets.filter((t) => t.status === s).length;

  const selectTicket = (id: string) => {
    setSelectedId(id);
    if (window.matchMedia('(max-width: 1023px)').matches) setSheetOpen(true);
  };

  const dropOn = (status: TicketStatus) => {
    const id = draggedId;
    setDraggedId(null);
    setDragOverCol(null);
    const t = tickets.find((x) => x.id === id);
    if (!id || !t || t.status === status) return;
    void runAction(() => updateTicketMeta(id, { status }), `${id} dipindah ke ${status}`);
  };

  const openChat = (id: string) => navigate('detail-tiket', { ticketId: id });

  const filterChips: { id: TicketStatus | 'aktif' | 'semua'; label: string; count: number }[] = [
    { id: 'aktif', label: 'Aktif', count: tickets.filter((t) => t.status !== 'Selesai').length },
    ...STATUSES.map((s) => ({ id: s.status, label: s.label, count: statusCount(s.status) })),
    { id: 'semua', label: 'Semua', count: tickets.length },
  ];

  return (
    <AppShell kicker="KINETIQ · OPERASIONAL DUKUNGAN" title="Service Desk">
      {/* KPI */}
      <section aria-label="Ringkasan tiket" className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        {[
          { label: 'Tiket terbuka', value: kpi.open, icon: 'inbox', tone: 'text-light-primary dark:text-sky-blue' },
          { label: 'Perlu dibalas', value: kpi.needReply, icon: 'mark_chat_unread', tone: 'text-light-primary dark:text-sky-blue' },
          { label: 'Lewat SLA', value: kpi.breached, icon: 'timer_off', tone: kpi.breached ? 'text-critical' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant' },
          { label: kpi.ratedCount ? `Kepuasan (${kpi.ratedCount} ulasan)` : 'Kepuasan', value: kpi.avg, icon: 'star', tone: 'text-warning' },
        ].map((k) => (
          <article key={k.label} className={`${CARD} p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-xs`}>
            <span className={`material-symbols-outlined text-[20px] ${k.tone}`} aria-hidden="true">{k.icon}</span>
            <span className="font-display text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">{k.value}</span>
            <span className={LABEL}>{k.label}</span>
          </article>
        ))}
      </section>

      {/* Toolbar */}
      <section aria-label="Filter tiket" className="flex flex-col gap-gutter-md">
        <div className="flex gap-gutter-sm items-center">
          <label className="relative flex-1">
            <span className="sr-only">Cari tiket</span>
            <span className="material-symbols-outlined absolute left-gutter-md top-1/2 -translate-y-1/2 text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">search</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari ID, judul, atau pelapor"
              className={`${FIELD} rounded-full pl-[44px]`}
            />
          </label>
          <div role="tablist" aria-label="Mode tampilan" className="hidden lg:inline-flex rounded-full bg-light-surface-container dark:bg-dark-surface-container p-gutter-xs gap-gutter-xs">
            {(['kanban', 'tabel'] as const).map((m) => (
              <button
                key={m}
                role="tab"
                type="button"
                aria-selected={viewMode === m}
                onClick={() => setViewMode(m)}
                className={`min-h-[36px] px-gutter-md rounded-full inline-flex items-center gap-gutter-xs font-label text-label-lg ${viewMode === m ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-highest shadow-sm text-light-on-surface dark:text-dark-on-surface' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{m === 'kanban' ? 'view_kanban' : 'table_rows'}</span>
                {m === 'kanban' ? 'Kanban' : 'Tabel'}
              </button>
            ))}
          </div>
        </div>
        <div
          role="group"
          aria-label="Filter status"
          className={`flex gap-gutter-xs overflow-x-auto pb-gutter-xs -mx-page-margin px-page-margin [scrollbar-width:none] ${viewMode === 'kanban' ? 'lg:hidden' : 'lg:mx-0 lg:px-0'}`}
        >
          {filterChips.map((c) => {
            const active = statusFilter === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(c.id)}
                className={`min-h-[40px] shrink-0 px-gutter-md rounded-full border inline-flex items-center gap-gutter-xs font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ${active ? 'bg-light-on-surface dark:bg-dark-on-surface text-light-surface dark:text-dark-surface border-transparent' : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}
              >
                {c.label}
                <span className={`font-mono text-[12px] ${active ? 'opacity-80' : ''}`}>{c.count}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mobile & tablet: daftar kartu */}
      <section aria-label="Daftar tiket" className="lg:hidden flex flex-col gap-gutter-md">
        {filtered.length === 0 ? (
          <p className={`${CARD} p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant`}>
            Tidak ada tiket {statusFilter === 'aktif' ? 'aktif' : 'pada filter ini'}.
          </p>
        ) : (
          filtered.map((t) => <TicketCard key={t.id} ticket={t} selected={sheetOpen && selected?.id === t.id} onSelect={() => selectTicket(t.id)} />)
        )}
      </section>

      {/* Desktop: kanban / tabel + panel */}
      <div className="hidden lg:grid grid-cols-12 gap-gutter-lg items-start">
        <div className="col-span-8 flex flex-col gap-gutter-lg min-w-0">
          {viewMode === 'kanban' ? (
            <section aria-label="Papan kanban" className="grid grid-cols-5 gap-gutter-sm items-start">
              {STATUSES.map((col) => {
                const colTickets = sorted.filter(
                  (t) => t.status === col.status && (!query.trim() || `${t.id} ${t.title} ${t.createdBy}`.toLowerCase().includes(query.trim().toLowerCase())),
                );
                return (
                  <div
                    key={col.status}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverCol(col.status);
                    }}
                    onDragLeave={() => setDragOverCol(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      dropOn(col.status);
                    }}
                    className={`rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border p-gutter-sm flex flex-col gap-gutter-sm min-h-56 transition-colors duration-state-change ${dragOverCol === col.status ? 'border-cobalt-blue ring-2 ring-cobalt-blue/30' : 'border-transparent'}`}
                  >
                    <div className="flex items-center justify-between px-gutter-xs pt-gutter-xs">
                      <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">{col.label}</span>
                      <span className="font-mono text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{colTickets.length}</span>
                    </div>
                    {colTickets.map((t) => (
                      <TicketCard
                        key={t.id}
                        ticket={t}
                        compact
                        selected={desktopSelected?.id === t.id}
                        onSelect={() => setSelectedId(t.id)}
                        draggable
                        onDragStart={() => setDraggedId(t.id)}
                      />
                    ))}
                  </div>
                );
              })}
            </section>
          ) : (
            <section aria-label="Tabel tiket" className={`${CARD} overflow-x-auto`}>
              <table className="w-full text-left">
                <thead className="bg-light-surface-container-low dark:bg-dark-surface-container-high">
                  <tr>
                    {['ID', 'Judul', 'Pelapor', 'Prioritas', 'Status', 'Aktivitas'].map((h) => (
                      <th key={h} className={`${LABEL} px-gutter-md py-gutter-sm whitespace-nowrap`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
                  {filtered.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedId(t.id)}
                      className={`cursor-pointer ${desktopSelected?.id === t.id ? 'bg-cobalt-blue/8' : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'}`}
                    >
                      <td className="font-mono text-mono-md text-light-primary dark:text-sky-blue px-gutter-md py-gutter-sm whitespace-nowrap">{t.id}</td>
                      <td className="font-body text-body-md px-gutter-md py-gutter-sm">{t.title}</td>
                      <td className="font-body text-body-sm px-gutter-md py-gutter-sm whitespace-nowrap">{t.createdBy}</td>
                      <td className="px-gutter-md py-gutter-sm"><Pill className={priorityPill(t.priority)}>{t.priority}</Pill></td>
                      <td className="px-gutter-md py-gutter-sm"><Pill className={statusPill(t.status)}>{t.status}</Pill></td>
                      <td className="font-body text-body-sm px-gutter-md py-gutter-sm whitespace-nowrap">{t.relativeTime}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {categoryStats.length > 0 && (
            <section aria-label="Tiket per kategori" className={`${CARD} p-gutter-lg flex flex-col gap-gutter-md`}>
              <h2 className="font-title text-title-md">Tiket per kategori</h2>
              {categoryStats.map((c) => (
                <div key={c.cat} className="flex flex-col gap-gutter-xs">
                  <div className="flex justify-between font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <span>{c.cat}</span>
                    <span className="font-mono tabular-nums">{c.n}</span>
                  </div>
                  <div className="h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-highest">
                    <div className="h-2 rounded-full bg-cobalt-blue" style={{ width: `${c.pct}%` }} />
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>

        <aside className="col-span-4 sticky top-[112px]" aria-label="Detail tiket">
          {desktopSelected ? (
            <TicketPanel ticket={desktopSelected} admins={admins} busy={busy} onAction={runAction} onOpenChat={() => openChat(desktopSelected.id)} />
          ) : (
            <p className={`${CARD} p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant`}>Pilih tiket untuk melihat detail.</p>
          )}
        </aside>
      </div>

      {/* Mobile: panel layar penuh */}
      {sheetOpen && selected && (
        <div className="lg:hidden fixed inset-0 z-40 flex flex-col bg-black/50 animate-[fadeIn_160ms_ease-out]" onClick={(e) => e.target === e.currentTarget && setSheetOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Tiket ${selected.id}`}
            className="mt-auto max-h-[92vh] overflow-y-auto rounded-t-[22px] bg-light-surface dark:bg-dark-surface px-page-margin pt-gutter-sm pb-[max(24px,env(safe-area-inset-bottom))] animate-[sheetUp_240ms_cubic-bezier(0.2,0.8,0.2,1)]"
          >
            <div className="w-10 h-1.5 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant mx-auto mb-gutter-md" aria-hidden="true" />
            <TicketPanel
              ticket={selected}
              admins={admins}
              busy={busy}
              onAction={runAction}
              onOpenChat={() => {
                setSheetOpen(false);
                openChat(selected.id);
              }}
              onClose={() => setSheetOpen(false)}
              asSheet
            />
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-28 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 w-max max-w-[calc(100%-32px)] rounded-full bg-light-inverse-surface dark:bg-dark-inverse-surface text-light-inverse-on-surface dark:text-dark-inverse-on-surface px-gutter-lg py-gutter-sm shadow-lg flex items-center gap-gutter-sm"
        >
          <span className={`material-symbols-outlined text-[18px] ${toast.error ? 'text-critical' : 'text-optimal'}`} aria-hidden="true">
            {toast.error ? 'error' : 'check_circle'}
          </span>
          <span className="font-body text-body-sm">{toast.msg}</span>
        </div>
      )}
    </AppShell>
  );
}
