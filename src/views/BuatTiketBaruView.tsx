import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useKinetiq } from '../context/KinetiqContext';
import type { TicketCategory, TicketPriority } from '../types';

const PRIORITIES: TicketPriority[] = ['Rendah', 'Sedang', 'Tinggi', 'Kritis'];

export function BuatTiketBaruView() {
  const { createTicket, navigate } = useKinetiq();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TicketCategory>('Bug');
  const [priority, setPriority] = useState<TicketPriority>('Sedang');
  const [description, setDescription] = useState('');
  const [bugSteps, setBugSteps] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [telemetryConsent, setTelemetryConsent] = useState(true);
  const [createdTicketId, setCreatedTicketId] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    setScreenshots(files.map((f) => f.name));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!title.trim() || !description.trim()) {
      setSubmitError('Judul dan deskripsi wajib diisi.');
      return;
    }
    setSubmitError('');
    setSubmitting(true);
    try {
    const created = await createTicket({
      title: title.trim(),
      category,
      priority,
      description: description.trim(),
      bugSteps: category === 'Bug' && bugSteps.trim() ? bugSteps.trim() : undefined,
      screenshots,
      telemetryConsent,
    });

    setCreatedTicketId(created.id);
    setTimeout(() => {
      navigate('detail-tiket', { ticketId: created.id });
    }, 1100);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Gagal membuat tiket.');
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      kicker="PUSAT BANTUAN"
      title="Buat Tiket Baru"
      backRoute="bantuan"
      backLabel="Kembali ke Pusat Bantuan"
      hideBottomNav
    >
      {/* Success Toast */}
      {createdTicketId && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-30 w-full max-w-sm px-page-margin"
        >
          <div className="rounded-full bg-optimal text-on-optimal px-gutter-lg py-gutter-md shadow-[0_8px_24px_rgba(0,0,0,0.16)] flex items-center justify-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              check_circle
            </span>
            <span className="font-label text-label-lg">
              Tiket {createdTicketId} berhasil dibuat
            </span>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-2xl flex flex-col gap-gutter-lg">
        {/* Judul masalah */}
        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="ticket-title"
            className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
          >
            Judul masalah
          </label>
          <input
            id="ticket-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Grafik HRV tidak muncul setelah sinkronisasi"
            className="w-full min-h-[44px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
          />
        </div>

        {/* Kategori */}
        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="ticket-category"
            className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
          >
            Kategori
          </label>
          <select
            id="ticket-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as TicketCategory)}
            className="w-full min-h-[44px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
          >
            <option value="Bug">Bug</option>
            <option value="Permintaan Fitur">Permintaan Fitur</option>
            <option value="Pertanyaan">Pertanyaan</option>
            <option value="Masalah Akun">Masalah Akun</option>
            <option value="Sinkronisasi Perangkat">Masalah Sinkronisasi Perangkat</option>
          </select>
        </div>

        {/* Prioritas (Segmented Control) */}
        <fieldset className="flex flex-col gap-gutter-xs">
          <legend className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface mb-gutter-xs">
            Prioritas
          </legend>
          <div
            role="radiogroup"
            aria-label="Tingkat prioritas"
            className="grid grid-cols-4 gap-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xs"
          >
            {PRIORITIES.map((p) => {
              const isSelected = priority === p;
              return (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setPriority(p)}
                  className={`min-h-[40px] rounded-sm py-gutter-sm transition-colors duration-state-change whitespace-nowrap ${
                    isSelected
                      ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span className="font-label text-label-sm">{p}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Deskripsi */}
        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="ticket-description"
            className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
          >
            Deskripsi
          </label>
          <textarea
            id="ticket-description"
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Jelaskan kendala yang dialami serta hasil yang diharapkan..."
            className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
          />
        </div>

        {/* Langkah untuk mereproduksi bug (shown when category is Bug) */}
        {category === 'Bug' && (
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="bug-steps"
              className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Langkah untuk mereproduksi bug
            </label>
            <textarea
              id="bug-steps"
              rows={4}
              value={bugSteps}
              onChange={(e) => setBugSteps(e.target.value)}
              placeholder={'1. Buka menu ...\n2. Ketuk ...\n3. Muncul error ...'}
              className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue"
            />
          </div>
        )}

        {/* Unggah screenshot (max 3 images) */}
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              Unggah screenshot
            </span>
            <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {screenshots.length} / 3
            </span>
          </div>
          <label
            htmlFor="screenshot-upload"
            className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-dashed border-light-outline dark:border-dark-outline p-gutter-lg flex flex-col items-center justify-center text-center gap-gutter-xs cursor-pointer hover:border-cobalt-blue transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[24px] text-light-primary dark:text-sky-blue" aria-hidden="true">
              cloud_upload
            </span>
            <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              Seret gambar ke sini atau ketuk untuk memilih
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              PNG atau JPG · Maksimal 3 gambar
            </span>
            <input
              id="screenshot-upload"
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
          {screenshots.length > 0 && (
            <div className="flex flex-wrap gap-gutter-xs pt-gutter-xs">
              {screenshots.map((fileName) => (
                <span
                  key={fileName}
                  className="inline-flex items-center gap-gutter-xs rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container px-gutter-sm py-gutter-xs font-body text-body-sm"
                >
                  {fileName}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Info perangkat otomatis */}
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
            Info perangkat otomatis
          </span>
          <div className="inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs w-fit">
            <span className="material-symbols-outlined text-[16px] text-light-primary dark:text-sky-blue" aria-hidden="true">
              devices
            </span>
            <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Chrome 131 · Android 15 · KINETIQ v2.4.1
            </span>
          </div>
        </div>

        {/* Consent Checkbox */}
        <label className="flex items-start gap-gutter-md cursor-pointer pt-gutter-xs">
          <input
            type="checkbox"
            checked={telemetryConsent}
            onChange={(e) => setTelemetryConsent(e.target.checked)}
            className="mt-0.5 h-5 w-5 rounded-sm border-light-outline dark:border-dark-outline text-light-primary dark:text-cobalt-blue bg-light-surface-container-lowest dark:bg-dark-surface-container focus-visible:ring-2 focus-visible:ring-cobalt-blue"
          />
          <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
            Izinkan tim support melihat log telemetri saya
          </span>
        </label>

        {submitError && (
          <p role="alert" className="rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-md py-gutter-sm font-body text-body-sm">
            {submitError}
          </p>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm pt-gutter-sm">
          <button
            type="submit"
            disabled={Boolean(createdTicketId) || submitting}
            className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-xl py-gutter-md shadow-[0_0_20px_rgba(33,150,243,0.2)] hover:brightness-110 transition-colors duration-state-change ease-state-change disabled:opacity-60"
          >
            <span className="font-label text-label-lg">{submitting ? 'Mengirim…' : 'Kirim Tiket'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('bantuan')}
            className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-gutter-xl py-gutter-md hover:border-sky-blue/60 transition-colors duration-state-change ease-state-change"
          >
            <span className="font-label text-label-lg">Batal</span>
          </button>
        </div>
      </form>
    </AppShell>
  );
}
