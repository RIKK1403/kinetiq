import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useKinetiq } from '../context/KinetiqContext';
import type { TicketCategory, TicketPriority, TicketStatus } from '../types';

type CategoryFilter = 'semua' | TicketCategory;

export function PusatBantuanView() {
  const { tickets, navigate, canAccess } = useKinetiq();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('semua');

  const counts = useMemo(() => {
    const open = tickets.filter((t) => t.status === 'Baru' || t.status === 'Dalam Antrian').length;
    const inProgress = tickets.filter((t) => t.status === 'Diproses').length;
    const waiting = tickets.filter((t) => t.status === 'Menunggu Pengguna').length;
    const done = tickets.filter((t) => t.status === 'Selesai').length;
    return { open, inProgress, waiting, done };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets
      .filter((t) => {
        const matchesCat = activeCategory === 'semua' || t.category === activeCategory;
        const haystack = `${t.id} ${t.title} ${t.category} ${t.description} ${t.createdBy}`.toLowerCase();
        const matchesQuery = !q || haystack.includes(q);
        return matchesCat && matchesQuery;
      })
      // Tiket terbuka di atas, lalu berdasarkan aktivitas terakhir
      .sort((a, b) =>
        Number(a.status === 'Selesai') - Number(b.status === 'Selesai') ||
        (b.lastActivityIso ?? '').localeCompare(a.lastActivityIso ?? ''));
  }, [tickets, activeCategory, searchQuery]);

  const categories: { key: CategoryFilter; label: string }[] = [
    { key: 'semua', label: 'Semua' },
    { key: 'Bug', label: 'Bug' },
    { key: 'Permintaan Fitur', label: 'Permintaan Fitur' },
    { key: 'Pertanyaan', label: 'Pertanyaan' },
    { key: 'Masalah Akun', label: 'Masalah Akun' },
    { key: 'Sinkronisasi Perangkat', label: 'Sinkronisasi Perangkat' },
  ];

  const getCategoryIcon = (cat: TicketCategory) => {
    switch (cat) {
      case 'Sinkronisasi Perangkat':
        return 'bluetooth_disabled';
      case 'Masalah Akun':
        return 'manage_accounts';
      case 'Pertanyaan':
        return 'help';
      case 'Permintaan Fitur':
        return 'lightbulb';
      case 'Bug':
      default:
        return 'bug_report';
    }
  };

  const getPriorityBadgeClass = (priority: TicketPriority) => {
    switch (priority) {
      case 'Kritis':
        return 'bg-critical text-on-critical';
      case 'Tinggi':
        return 'bg-warning text-on-warning';
      case 'Sedang':
        return 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-sky-blue border border-sky-blue/40';
      case 'Rendah':
      default:
        return 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant';
    }
  };

  const getStatusBadgeClass = (status: TicketStatus) => {
    if (status === 'Selesai') {
      return 'bg-optimal text-on-optimal';
    }
    if (status === 'Menunggu Pengguna') {
      return 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant';
    }
    return 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container';
  };

  return (
    <AppShell kicker="KINETIQ · DUKUNGAN" title="Pusat Bantuan">
      {/* Top Search Bar & Primary Action */}
      <section aria-label="Pencarian dan buat tiket" className="flex flex-col md:flex-row gap-gutter-md">
        <div className="relative flex-1">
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
            placeholder="Cari tiket atau artikel bantuan"
            aria-label="Cari tiket atau artikel bantuan"
            className="w-full min-h-[44px] rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant pl-10 pr-gutter-lg py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
          />
        </div>

        {canAccess('buat-tiket') ? (
          <button
            type="button"
            onClick={() => navigate('buat-tiket')}
            className="w-full md:w-auto min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-xl py-gutter-md shadow-[0_0_20px_rgba(33,150,243,0.2)] hover:brightness-110 transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
          >
            <span className="font-label text-label-lg">+ Buat Tiket Baru</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('admin-desk')}
            className="w-full md:w-auto min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-xl py-gutter-md shadow-[0_0_20px_rgba(33,150,243,0.2)] hover:brightness-110 transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
          >
            <span className="font-label text-label-lg">Buka Admin Service Desk</span>
          </button>
        )}
      </section>

      {/* Summary Row of 4 Stat Cards */}
      <section aria-label="Ringkasan status tiket" className="grid grid-cols-2 md:grid-cols-4 gap-gutter-sm items-stretch">
        <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Terbuka
          </span>
          <span className="font-headline text-headline-md text-light-primary dark:text-sky-blue tabular-nums">
            {counts.open}
          </span>
        </article>

        <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Diproses
          </span>
          <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {counts.inProgress}
          </span>
        </article>

        <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Menunggu Balasan
          </span>
          <span className="font-headline text-headline-md text-light-on-surface dark:text-warning tabular-nums">
            {counts.waiting}
          </span>
        </article>

        <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Selesai
          </span>
          <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {counts.done}
          </span>
        </article>
      </section>

      {/* Filter Chips */}
      <section aria-label="Filter kategori tiket">
        <div role="tablist" aria-label="Kategori tiket bantuan" className="flex flex-wrap items-center gap-gutter-xs">
          {categories.map((cat) => {
            const isSelected = activeCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveCategory(cat.key)}
                className={`min-h-[36px] rounded-full px-gutter-md py-gutter-xs transition-colors duration-state-change whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue ${
                  isSelected
                    ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container'
                    : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span className="font-label text-label-sm">{cat.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Ticket Cards List */}
      <section aria-label="Daftar tiket bantuan" className="flex flex-col gap-gutter-md">
        {filteredTickets.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {filteredTickets.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                onClick={() => navigate('detail-tiket', { ticketId: ticket.id })}
                className="text-left rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-sm hover:border-sky-blue/70 transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-blue"
              >
                <div className="flex items-center justify-between gap-gutter-sm w-full">
                  <div className="flex items-center gap-gutter-xs">
                    <span
                      className="material-symbols-outlined text-[18px] text-light-primary dark:text-sky-blue"
                      aria-hidden="true"
                    >
                      {getCategoryIcon(ticket.category)}
                    </span>
                    <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {ticket.id}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {ticket.messages.length} pesan · {ticket.relativeTime}
                  </span>
                </div>

                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface text-pretty">
                  {ticket.title}
                </h2>

                <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs w-full">
                  <span
                    className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs whitespace-nowrap ${getPriorityBadgeClass(
                      ticket.priority
                    )}`}
                  >
                    <span className="font-label text-label-sm">{ticket.priority}</span>
                  </span>

                  <span
                    className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs whitespace-nowrap ${getStatusBadgeClass(
                      ticket.status
                    )}`}
                  >
                    <span className="font-label text-label-sm">{ticket.status}</span>
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          /* Empty State Illustration */
          <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
            <svg viewBox="0 0 120 96" className="w-28 h-24" aria-hidden="true">
              <rect
                x="16"
                y="18"
                width="88"
                height="60"
                rx="12"
                fill="currentColor"
                className="text-ice-blue dark:text-dark-surface-container-high"
              />
              <rect
                x="28"
                y="32"
                width="44"
                height="8"
                rx="4"
                fill="currentColor"
                className="text-sky-blue dark:text-dark-outline"
              />
              <rect
                x="28"
                y="48"
                width="64"
                height="6"
                rx="3"
                fill="currentColor"
                className="text-light-outline-variant dark:text-dark-outline-variant"
              />
              <circle cx="92" cy="64" r="16" fill="currentColor" className="text-cobalt-blue" />
              <path
                d="M86 64 L90 68 L98 60"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Belum ada tiket
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs">
                {tickets.length === 0
                  ? 'Anda belum pernah membuat tiket. Buat tiket baru jika membutuhkan bantuan tim dukungan.'
                  : 'Tidak ada tiket yang cocok dengan filter atau pencarian ini.'}
              </p>
            </div>
          </div>
        )}
      </section>
    </AppShell>
  );
}
