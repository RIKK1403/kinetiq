import React, { useEffect, useState } from 'react';
import { useKinetiq } from '../context/KinetiqContext';
import type { TicketPriority, TicketStatus } from '../types';

const KANBAN_COLUMNS: { status: TicketStatus; label: string }[] = [
  { status: 'Baru', label: 'Baru' },
  { status: 'Dalam Antrian', label: 'Antrian' },
  { status: 'Diproses', label: 'Diproses' },
  { status: 'Menunggu Pengguna', label: 'Menunggu' },
  { status: 'Selesai', label: 'Selesai' },
];

export function AdminServiceDeskView() {
  const {
    currentUser,
    tickets,
    navigate,
    logout,
    isDark,
    toggleTheme,
    updateTicketMeta,
    sendTicketReply,
    listSupportAdmins,
  } = useKinetiq();

  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [selectedId, setSelectedId] = useState<string>('');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TicketStatus | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [replyDraft, setReplyDraft] = useState<string>('');
  const [feedbackToast, setFeedbackToast] = useState<{ msg: string; error?: boolean } | null>(null);
  const [admins, setAdmins] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);

  const selectedTicket = tickets.find((t) => t.id === selectedId) ?? tickets[0];

  useEffect(() => {
    void listSupportAdmins().then(setAdmins);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Draf catatan mengikuti tiket yang dipilih (tidak tertimpa saat data diperbarui berkala)
  useEffect(() => {
    setNoteDraft(selectedTicket?.internalNote ?? '');
    setReplyDraft('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTicket?.id]);

  const triggerToast = (msg: string, error = false) => {
    setFeedbackToast({ msg, error });
    window.setTimeout(() => setFeedbackToast(null), error ? 4500 : 2400);
  };

  const runAction = async (fn: () => Promise<void>, successMsg: string) => {
    setBusy(true);
    try {
      await fn();
      triggerToast(successMsg);
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Aksi gagal. Coba lagi.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSelectTicket = (ticketId: string) => {
    setSelectedId(ticketId);
  };

  const handleDropOnColumn = (colStatus: TicketStatus) => {
    const id = draggedId;
    setDraggedId(null);
    setDragOverCol(null);
    const t = tickets.find((x) => x.id === id);
    if (!id || !t || t.status === colStatus) return;
    void runAction(() => updateTicketMeta(id, { status: colStatus }), `Tiket ${id} dipindahkan ke ${colStatus}`);
  };

  const handleSaveNote = () => {
    if (!selectedTicket) return;
    void runAction(() => updateTicketMeta(selectedTicket.id, { internalNote: noteDraft }), 'Catatan internal disimpan');
  };

  const handleSendOfficialReply = () => {
    if (!selectedTicket || !replyDraft.trim() || busy) return;
    const text = replyDraft;
    setReplyDraft('');
    void runAction(async () => {
      try {
        await sendTicketReply(selectedTicket.id, text);
      } catch (err) {
        setReplyDraft(text);
        throw err;
      }
    }, `Balasan resmi terkirim ke ${selectedTicket.createdBy}`);
  };

  const getPriorityStripeClass = (priority: TicketPriority) => {
    switch (priority) {
      case 'Kritis':
        return 'bg-critical';
      case 'Tinggi':
        return 'bg-warning';
      case 'Sedang':
        return 'bg-cobalt-blue';
      case 'Rendah':
      default:
        return 'bg-optimal';
    }
  };

  const getPriorityPillClass = (priority: TicketPriority) => {
    switch (priority) {
      case 'Kritis':
        return 'bg-critical text-on-critical';
      case 'Tinggi':
        return 'bg-warning text-on-warning';
      default:
        return 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container';
    }
  };

  const slaBreachedCount = tickets.filter(
    (t) => t.slaBreached && t.status !== 'Selesai'
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Top Navigation Header */}
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-md border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 px-gutter-lg lg:px-gutter-xl py-gutter-md">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md min-w-0">
            <div className="w-10 h-10 rounded-md bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                support_agent
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-sm text-light-primary dark:text-sky-blue uppercase tracking-wider truncate">
                KINETIQ · OPERASIONAL DUKUNGAN{currentUser ? ` · ${currentUser.name}` : ''}
              </span>
              <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                Admin Service Desk
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={() => navigate('bantuan')}
              className="min-h-[40px] inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs hover:border-sky-blue/60 transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                help_center
              </span>
              <span className="font-label text-label-sm">Pusat Bantuan</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('profil')}
              className="min-h-[40px] inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs hover:border-sky-blue/60 transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                person
              </span>
              <span className="font-label text-label-sm">Profil</span>
            </button>

            {/* View Toggle: Kanban vs Table */}
            <div
              role="tablist"
              aria-label="Mode tampilan tiket"
              className="inline-flex items-center rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xs gap-gutter-xs shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'kanban'}
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs transition-colors duration-state-change whitespace-nowrap ${
                  viewMode === 'kanban'
                    ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  view_kanban
                </span>
                <span className="font-label text-label-sm">Kanban</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'table'}
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs transition-colors duration-state-change whitespace-nowrap ${
                  viewMode === 'table'
                    ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  table_rows
                </span>
                <span className="font-label text-label-sm">Tabel</span>
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Ubah mode tampilan"
              className="inline-flex items-center justify-center w-10 h-10 min-w-[44px] min-h-[44px] rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-sky-blue/60 transition-colors duration-state-change shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {isDark ? 'light_mode' : 'dark_mode'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[40px] inline-flex items-center gap-gutter-xs rounded-full bg-light-error-container/60 dark:bg-dark-error-container/50 text-light-error dark:text-dark-error border border-light-error/30 dark:border-dark-error/30 px-gutter-md py-gutter-xs hover:brightness-95 transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                logout
              </span>
              <span className="font-label text-label-sm">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Dashboard Container */}
      <main className="max-w-7xl w-full mx-auto px-gutter-lg lg:px-gutter-xl py-gutter-xl flex flex-col gap-gutter-xl">
        {/* Top KPI Cards */}
        <section
          aria-label="Indikator kinerja utama"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch"
        >
          <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tiket Baru Hari Ini
              </span>
              <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-sky-blue" aria-hidden="true">
                inbox
              </span>
            </div>
            <div className="flex items-baseline gap-gutter-sm">
              <span className="font-display text-display-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {10 + tickets.filter((t) => t.status === 'Baru').length}
              </span>
              <span className="font-body text-body-sm text-light-primary dark:text-sky-blue tabular-nums">
                +3 dari kemarin
              </span>
            </div>
          </article>

          <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Rata-rata Waktu Respons
              </span>
              <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-sky-blue" aria-hidden="true">
                schedule
              </span>
            </div>
            <div className="flex items-baseline gap-gutter-sm">
              <span className="font-display text-display-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                18 mnt
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Target &lt; 30 mnt
              </span>
            </div>
          </article>

          <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-critical/60 p-gutter-lg flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tiket Melewati SLA
              </span>
              <span className="material-symbols-outlined text-[20px] text-critical" aria-hidden="true">
                warning
              </span>
            </div>
            <div className="flex items-baseline gap-gutter-sm">
              <span className="font-display text-display-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {slaBreachedCount}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Perlu eskalasi
              </span>
            </div>
          </article>

          <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Skor Kepuasan
              </span>
              <span
                className="material-symbols-outlined material-symbols-filled text-[20px] text-warning"
                aria-hidden="true"
              >
                star
              </span>
            </div>
            <div className="flex items-baseline gap-gutter-sm">
              <span className="font-display text-display-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                4.8
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                / 5.0 (96 ulasan)
              </span>
            </div>
          </article>
        </section>

        {/* Workspace Split: Left (Kanban / Table + Analytics) & Right (Detail Drawer) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left Workspace (8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-gutter-xl min-w-0">
            {viewMode === 'kanban' ? (
              <section
                aria-label="Papan Kanban Tiket"
                className="grid grid-cols-1 md:grid-cols-5 gap-gutter-sm items-start"
              >
                {KANBAN_COLUMNS.map((col) => {
                  const colTickets = tickets.filter((t) => t.status === col.status);
                  const isDragTarget = dragOverCol === col.status;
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
                        handleDropOnColumn(col.status);
                      }}
                      className={`rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border p-gutter-sm flex flex-col gap-gutter-sm min-h-48 transition-colors duration-state-change ${
                        isDragTarget
                          ? 'border-cobalt-blue ring-2 ring-cobalt-blue/30'
                          : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60'
                      }`}
                    >
                      <div className="flex items-center justify-between px-gutter-xs">
                        <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                          {col.label}
                        </span>
                        <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {colTickets.length}
                        </span>
                      </div>

                      {colTickets.map((ticket) => {
                        const isSelected = selectedTicket?.id === ticket.id;
                        return (
                          <article
                            key={ticket.id}
                            draggable
                            onDragStart={() => setDraggedId(ticket.id)}
                            onClick={() => handleSelectTicket(ticket.id)}
                            className={`cursor-grab active:cursor-grabbing rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border p-gutter-sm flex flex-col gap-gutter-xs transition-colors duration-state-change ${
                              isSelected
                                ? 'border-cobalt-blue shadow-[0_0_12px_rgba(33,150,243,0.18)]'
                                : 'border-light-outline-variant dark:border-dark-outline-variant hover:border-sky-blue/60'
                            }`}
                          >
                            <div
                              className={`h-1 w-full rounded-full ${getPriorityStripeClass(
                                ticket.priority
                              )}`}
                            />
                            <span className="font-mono text-mono-md text-light-primary dark:text-sky-blue tabular-nums">
                              {ticket.id}
                            </span>
                            <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface line-clamp-2">
                              {ticket.title}
                            </p>
                            <div className="flex items-center justify-between pt-gutter-xs">
                              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {ticket.priority}
                              </span>
                              <span className="w-6 h-6 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container inline-flex items-center justify-center">
                                <span className="font-label text-label-sm">
                                  {ticket.agentInitials}
                                </span>
                              </span>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  );
                })}
              </section>
            ) : (
              /* Alternative Table View */
              <section
                aria-label="Tabel daftar tiket"
                className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant overflow-x-auto"
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high">
                      <th className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-md py-gutter-sm">
                        ID
                      </th>
                      <th className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-md py-gutter-sm">
                        Judul
                      </th>
                      <th className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-md py-gutter-sm">
                        Kategori
                      </th>
                      <th className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-md py-gutter-sm">
                        Prioritas
                      </th>
                      <th className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-md py-gutter-sm">
                        Status
                      </th>
                      <th className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-md py-gutter-sm">
                        Penanggung Jawab
                      </th>
                      <th className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-md py-gutter-sm">
                        Dibuat
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
                    {tickets.map((ticket) => (
                      <tr
                        key={ticket.id}
                        onClick={() => handleSelectTicket(ticket.id)}
                        className={`cursor-pointer transition-colors ${
                          selectedTicket?.id === ticket.id
                            ? 'bg-light-secondary-container/25 dark:bg-dark-secondary-container/25'
                            : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
                        }`}
                      >
                        <td className="font-mono text-mono-md text-light-primary dark:text-sky-blue px-gutter-md py-gutter-sm tabular-nums whitespace-nowrap">
                          {ticket.id}
                        </td>
                        <td className="font-body text-body-sm px-gutter-md py-gutter-sm">
                          {ticket.title}
                        </td>
                        <td className="font-body text-body-sm px-gutter-md py-gutter-sm whitespace-nowrap">
                          {ticket.category}
                        </td>
                        <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                          <span
                            className={`font-label text-label-sm rounded-full px-gutter-sm py-gutter-xs ${getPriorityPillClass(
                              ticket.priority
                            )}`}
                          >
                            {ticket.priority}
                          </span>
                        </td>
                        <td className="font-body text-body-sm px-gutter-md py-gutter-sm whitespace-nowrap">
                          {ticket.status}
                        </td>
                        <td className="font-body text-body-sm px-gutter-md py-gutter-sm whitespace-nowrap">
                          {ticket.assignedTo}
                        </td>
                        <td className="font-mono text-mono-md px-gutter-md py-gutter-sm tabular-nums whitespace-nowrap">
                          {ticket.createdAt}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            {/* Analytics Charts Row */}
            <section
              aria-label="Analitik tiket"
              className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch"
            >
              {/* Jumlah Tiket per Kategori */}
              <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Jumlah Tiket per Kategori
                </h2>
                <div className="flex flex-col gap-gutter-sm">
                  {[
                    { label: 'Sinkronisasi Perangkat', count: 38, width: '82%', color: 'bg-cobalt-blue' },
                    { label: 'Bug Aplikasi', count: 24, width: '54%', color: 'bg-cobalt-blue' },
                    { label: 'Masalah Akun', count: 19, width: '42%', color: 'bg-sky-blue' },
                    { label: 'Pertanyaan & Fitur', count: 15, width: '32%', color: 'bg-sky-blue' },
                  ].map((item) => (
                    <div key={item.label} className="flex flex-col gap-gutter-xs">
                      <div className="flex justify-between">
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {item.label}
                        </span>
                        <span className="font-mono text-mono-md tabular-nums">{item.count}</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest">
                        <div className={`h-2 rounded-full ${item.color}`} style={{ width: item.width }} />
                      </div>
                    </div>
                  ))}
                </div>
              </article>

              {/* Tren Tiket 30 Hari */}
              <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md">
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Tren Tiket 30 Hari
                  </h2>
                  <span className="font-mono text-mono-md text-light-primary dark:text-sky-blue tabular-nums">
                    Total {90 + tickets.length}
                  </span>
                </div>
                <svg viewBox="0 0 280 90" className="w-full h-24 overflow-visible" aria-hidden="true">
                  <polyline
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-cobalt-blue"
                    points="4,72 32,64 60,68 88,48 116,55 144,36 172,44 200,28 228,34 256,18 276,22"
                  />
                  <circle cx="276" cy="22" r="4" fill="currentColor" className="text-cobalt-blue" />
                </svg>
                <div className="flex justify-between">
                  <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    3 Nov
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    18 Nov
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    3 Des
                  </span>
                </div>
              </article>
            </section>
          </div>

          {/* Right-Side Detail Drawer (4 cols) */}
          {selectedTicket && (
            <aside
              aria-label="Panel detail tiket"
              className="lg:col-span-4 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex items-start justify-between gap-gutter-sm border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 pb-gutter-md">
                <div>
                  <span className="font-mono text-mono-md text-light-primary dark:text-sky-blue tabular-nums">
                    {selectedTicket.id}
                  </span>
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {selectedTicket.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('detail-tiket', { ticketId: selectedTicket.id })}
                  title="Buka percakapan penuh"
                  aria-label="Buka halaman detail tiket"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-primary dark:text-sky-blue border border-light-outline-variant dark:border-dark-outline-variant hover:border-sky-blue"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    open_in_new
                  </span>
                </button>
              </div>

              {/* Change Status */}
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="drawer-status"
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Ubah Status
                </label>
                <select
                  id="drawer-status"
                  value={selectedTicket.status}
                  disabled={busy}
                  onChange={(e) => {
                    const status = e.target.value as TicketStatus;
                    void runAction(() => updateTicketMeta(selectedTicket.id, { status }), `Status ${selectedTicket.id} diperbarui`);
                  }}
                  className="w-full min-h-[40px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
                >
                  <option value="Baru">Baru</option>
                  <option value="Dalam Antrian">Dalam Antrian</option>
                  <option value="Diproses">Diproses</option>
                  <option value="Menunggu Pengguna">Menunggu Pengguna</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>

              {/* Change Priority */}
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="drawer-priority"
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Ubah Prioritas
                </label>
                <select
                  id="drawer-priority"
                  value={selectedTicket.priority}
                  disabled={busy}
                  onChange={(e) => {
                    const priority = e.target.value as TicketPriority;
                    void runAction(() => updateTicketMeta(selectedTicket.id, { priority }), `Prioritas ${selectedTicket.id} diperbarui`);
                  }}
                  className="w-full min-h-[40px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
                >
                  <option value="Rendah">Rendah</option>
                  <option value="Sedang">Sedang</option>
                  <option value="Tinggi">Tinggi</option>
                  <option value="Kritis">Kritis</option>
                </select>
              </div>

              {/* Assign to Agent */}
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="drawer-agent"
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Tugaskan ke Agen
                </label>
                <select
                  id="drawer-agent"
                  value={selectedTicket.assignedAdminId ?? ''}
                  disabled={busy}
                  onChange={(e) => {
                    const id = e.target.value || null;
                    const name = admins.find((a) => a.id === id)?.name ?? null;
                    void runAction(
                      () => updateTicketMeta(selectedTicket.id, { assignedAdminId: id, assignedName: name }),
                      id ? `Tiket ditugaskan ke ${name}` : 'Penugasan dikosongkan',
                    );
                  }}
                  className="w-full min-h-[40px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
                >
                  <option value="">Tim Support (belum ditugaskan)</option>
                  {admins.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}{a.id === currentUser?.id ? ' (Anda)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Internal Note */}
              <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-warning/60 p-gutter-md flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    Catatan Internal
                  </span>
                  <span className="inline-flex items-center gap-gutter-xs rounded-full bg-warning text-on-warning px-gutter-sm py-gutter-xs">
                    <span className="font-label text-label-sm">Tersembunyi dari pengguna</span>
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Tambahkan catatan tim internal..."
                  aria-label="Catatan internal"
                  className="w-full rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
                />
                <button
                  type="button"
                  onClick={handleSaveNote}
                  disabled={busy || noteDraft === (selectedTicket.internalNote ?? '')}
                  className="disabled:opacity-60 self-end min-h-[40px] rounded-full bg-light-surface-container-high dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs hover:border-sky-blue/60"
                >
                  <span className="font-label text-label-sm">Simpan Catatan</span>
                </button>
              </div>

              {/* Reply to User */}
              <div className="flex flex-col gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                <label
                  htmlFor="drawer-reply-input"
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Balas ke Pengguna
                </label>
                <textarea
                  id="drawer-reply-input"
                  rows={3}
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  placeholder="Tulis balasan resmi untuk pelapor..."
                  className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
                />
                <button
                  type="button"
                  onClick={handleSendOfficialReply}
                  disabled={busy || !replyDraft.trim() || selectedTicket.isClosed}
                  className="disabled:opacity-60 w-full min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-lg py-gutter-sm hover:brightness-110 transition-colors duration-state-change"
                >
                  <span className="font-label text-label-lg">Kirim Balasan</span>
                </button>
              </div>
            </aside>
          )}
        </div>
      </main>

      {/* Feedback Toast */}
      {feedbackToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 rounded-full bg-light-inverse-surface dark:bg-dark-inverse-surface text-light-inverse-on-surface dark:text-dark-inverse-on-surface px-gutter-lg py-gutter-sm shadow-lg flex items-center gap-gutter-sm"
        >
          <span className={`material-symbols-outlined text-[18px] ${feedbackToast.error ? 'text-critical' : 'text-optimal'}`} aria-hidden="true">
            {feedbackToast.error ? 'error' : 'check_circle'}
          </span>
          <span className="font-body text-body-sm max-w-[80vw]">{feedbackToast.msg}</span>
        </div>
      )}
    </div>
  );
}
