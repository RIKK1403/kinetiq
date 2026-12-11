import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useKinetiq } from '../context/KinetiqContext';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  ERROR_BOX,
  INFO_CARD,
  INPUT_CLASS,
  LABEL_CLASS,
} from '../components/formStyles';
import {
  CALCULATOR_TESTS,
  PERFORMANCE_TESTS,
  RATING_TONE_CLASS,
  TEST_CATEGORIES,
  categoryOf,
  type Gender,
  type PerformanceTest,
  type TestCategoryId,
  type TestOutcome,
} from '../data/performanceTests';
import type { TestResult } from '../types';
import { toLocalISODate } from '../utils/week';

type Tab = 'katalog' | 'riwayat';

const CARD =
  'rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant';

function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function scoreText(r: Pick<TestResult, 'score' | 'unit' | 'displayScore'>): string {
  return r.displayScore ? r.displayScore : `${r.score} ${r.unit}`;
}

function RatingBadge({ label, tone }: { label?: string | null; tone?: TestResult['ratingTone'] }) {
  if (!label || !tone) return null;
  return (
    <span className={`inline-flex items-center rounded-full px-gutter-sm py-[2px] font-label text-label-sm whitespace-nowrap ${RATING_TONE_CLASS[tone]}`}>
      {label}
    </span>
  );
}

/** Grafik tren kecil (SVG) untuk riwayat satu tes. Nilai juga ditampilkan sebagai teks. */
function TrendChart({ results, higherIsBetter }: { results: TestResult[]; higherIsBetter: boolean }) {
  const points = [...results].sort((a, b) => a.testDate.localeCompare(b.testDate) || a.createdAt.localeCompare(b.createdAt));
  if (points.length < 2) return null;
  const W = 320;
  const H = 96;
  const pad = 12;
  const values = points.map((p) => p.score);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const xy = points.map((p, i) => ({
    x: pad + (i * (W - pad * 2)) / (points.length - 1),
    y: H - pad - ((p.score - min) / span) * (H - pad * 2),
  }));
  const first = values[0];
  const last = values[values.length - 1];
  const improved = higherIsBetter ? last > first : last < first;
  const delta = Math.abs(last - first);
  return (
    <figure className="flex flex-col gap-gutter-xs">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-24 text-light-primary dark:text-sky-blue"
        role="img"
        aria-label={`Tren ${points.length} hasil: dari ${first} ke ${last}`}
      >
        <line x1={pad} x2={W - pad} y1={H - pad} y2={H - pad} className="stroke-light-outline-variant dark:stroke-dark-outline-variant" strokeWidth="1" />
        <polyline points={xy.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {xy.map((p, i) => (
          <circle key={points[i].id} cx={p.x} cy={p.y} r={i === xy.length - 1 ? 4.5 : 3} fill="currentColor" />
        ))}
      </svg>
      <figcaption className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center gap-gutter-xs">
        <span className={`material-symbols-outlined text-[18px] ${improved ? 'text-optimal' : delta === 0 ? '' : 'text-critical'}`} aria-hidden="true">
          {delta === 0 ? 'trending_flat' : improved ? 'trending_up' : 'trending_down'}
        </span>
        {delta === 0 ? 'Belum ada perubahan' : `${improved ? 'Membaik' : 'Menurun'} ${Number(delta.toFixed(2))} sejak tes pertama`}
        {higherIsBetter ? ' (lebih tinggi lebih baik)' : ' (lebih rendah lebih baik)'}
      </figcaption>
    </figure>
  );
}

interface TestSheetProps {
  test: PerformanceTest;
  athleteId: string;
  athleteName: string;
  history: TestResult[];
  onClose: () => void;
}

function TestSheet({ test, athleteId, athleteName, history, onClose }: TestSheetProps) {
  const { saveTestResult, deleteTestResult } = useKinetiq();
  const calc = test.calculator;
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = `test-sheet-${test.code}`;

  // Isi otomatis jenis kelamin & usia dari hasil tes atlet sebelumnya
  const lastCtx = useMemo(() => {
    for (const r of history) {
      if (r.inputs.gender) return { gender: r.inputs.gender as Gender, age: Number(r.inputs.age) || 20 };
    }
    return null;
  }, [history]);

  const [values, setValues] = useState<Record<string, string>>({});
  const [gender, setGender] = useState<Gender>(lastCtx?.gender ?? 'L');
  const [age, setAge] = useState<string>(String(lastCtx?.age ?? 20));
  const [testDate, setTestDate] = useState(toLocalISODate(new Date()));
  const [notes, setNotes] = useState('');
  const [manualScore, setManualScore] = useState('');
  const [manualUnit, setManualUnit] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus();
    };
  }, []);

  const numeric = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(values)) {
      if (v.trim() !== '') out[k] = Number(v.replace(',', '.'));
    }
    return out;
  }, [values]);

  const ageNum = Number(age) || 0;
  const missingRequired = calc ? calc.fields.some((f) => !f.optional && (values[f.key] ?? '').trim() === '') : false;

  const outcome: TestOutcome | null = useMemo(() => {
    if (!calc || missingRequired) return null;
    if (calc.needsAge && (ageNum < 10 || ageNum > 99)) return null;
    try {
      const o = calc.compute(numeric, { gender, age: ageNum });
      return o && Number.isFinite(o.score) ? o : null;
    } catch {
      return null;
    }
  }, [calc, numeric, gender, ageNum, missingRequired]);

  const handleSave = async () => {
    setError('');
    let payload;
    if (calc) {
      if (!outcome) {
        setError('Lengkapi semua kolom wajib dengan angka yang valid terlebih dahulu.');
        return;
      }
      payload = {
        score: outcome.score,
        unit: outcome.unit,
        displayScore: outcome.display,
        ratingLabel: outcome.rating?.label ?? null,
        ratingTone: outcome.rating?.tone ?? null,
        inputs: {
          ...numeric,
          ...(calc.needsGender ? { gender } : {}),
          ...(calc.needsAge ? { age: ageNum } : {}),
        } as Record<string, number | string>,
      };
    } else {
      const s = Number(manualScore.replace(',', '.'));
      if (manualScore.trim() === '' || !Number.isFinite(s)) {
        setError('Isi nilai hasil tes dengan angka.');
        return;
      }
      payload = { score: s, unit: manualUnit.trim(), inputs: {} };
    }
    setSaving(true);
    try {
      await saveTestResult({ athleteId, testCode: test.code, testName: test.name, testDate, notes, ...payload });
      setValues({});
      setManualScore('');
      setNotes('');
      setSavedFlash(true);
      window.setTimeout(() => setSavedFlash(false), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan hasil tes.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Hapus hasil tes ini?')) return;
    try {
      await deleteTestResult(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menghapus hasil tes.');
    }
  };

  const cat = categoryOf(test.category);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/50 dark:bg-black/70 animate-[fadeIn_160ms_ease-out]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full sm:max-w-xl h-full overflow-y-auto bg-light-surface dark:bg-dark-surface border-l border-light-outline-variant dark:border-dark-outline-variant shadow-2xl flex flex-col animate-[sheetIn_240ms_cubic-bezier(0.2,0.8,0.2,1)]"
      >
        <header className="sticky top-0 z-10 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-md border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 px-gutter-xl py-gutter-lg flex items-start gap-gutter-md">
          <span className="w-11 h-11 rounded-lg bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container inline-flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">{cat.icon}</span>
          </span>
          <div className="flex-1 min-w-0">
            <p className="font-mono text-mono-md text-light-primary dark:text-sky-blue">
              TES {test.code} · {cat.label.toUpperCase()}
            </p>
            <h2 id={titleId} className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              {test.name}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Atlet: <strong className="font-label">{athleteName}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-11 h-11 rounded-full inline-flex items-center justify-center shrink-0 text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </header>

        <div className="px-gutter-xl py-gutter-lg flex flex-col gap-gutter-xl">
          {calc ? (
            <>
              <section className="flex flex-col gap-gutter-md">
                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">{calc.objective}</p>
                <div className="flex flex-wrap gap-gutter-xs" aria-label="Peralatan">
                  {calc.equipment.map((eq) => (
                    <span key={eq} className="inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container-high px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">check</span>
                      {eq}
                    </span>
                  ))}
                </div>
                <details className={`${CARD} p-gutter-lg group`} open={history.length === 0}>
                  <summary className="cursor-pointer list-none flex items-center justify-between font-title text-title-md text-light-on-surface dark:text-dark-on-surface min-h-[28px]">
                    Cara melakukan tes
                    <span className="material-symbols-outlined transition-transform duration-state-change group-open:rotate-180" aria-hidden="true">expand_more</span>
                  </summary>
                  <ol className="mt-gutter-md flex flex-col gap-gutter-sm">
                    {calc.procedure.map((step, i) => (
                      <li key={i} className="flex gap-gutter-md font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                        <span className="w-6 h-6 rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-mono text-[12px] inline-flex items-center justify-center shrink-0">{i + 1}</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </details>
              </section>

              <form
                className="flex flex-col gap-gutter-lg"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSave();
                }}
                noValidate
              >
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Catat hasil</h3>
                <div className="grid grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs col-span-2 sm:col-span-1">
                    <span className={LABEL_CLASS}>Tanggal tes</span>
                    <input type="date" value={testDate} max={toLocalISODate(new Date())} onChange={(e) => setTestDate(e.target.value)} className={INPUT_CLASS} required />
                  </label>
                  {calc.needsGender && (
                    <fieldset className="flex flex-col gap-gutter-xs col-span-2 sm:col-span-1">
                      <legend className={`${LABEL_CLASS} mb-gutter-xs`}>Jenis kelamin (untuk norma)</legend>
                      <div className="grid grid-cols-2 gap-gutter-xs">
                        {(['L', 'P'] as Gender[]).map((g) => (
                          <label key={g} className={`min-h-[44px] rounded-md border inline-flex items-center justify-center gap-gutter-xs cursor-pointer font-label text-label-lg transition-colors duration-state-change ${gender === g ? 'border-light-primary dark:border-sky-blue bg-light-secondary-container/60 dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container' : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}>
                            <input type="radio" name="gender" value={g} checked={gender === g} onChange={() => setGender(g)} className="sr-only" />
                            {g === 'L' ? 'Laki-laki' : 'Perempuan'}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}
                  {calc.needsAge && (
                    <label className="flex flex-col gap-gutter-xs">
                      <span className={LABEL_CLASS}>Usia (tahun)</span>
                      <input type="number" inputMode="numeric" min={10} max={99} value={age} onChange={(e) => setAge(e.target.value)} className={INPUT_CLASS} />
                    </label>
                  )}
                  {calc.fields.map((f) => (
                    <label key={f.key} className="flex flex-col gap-gutter-xs">
                      <span className={LABEL_CLASS}>
                        {f.label}
                        {f.unit ? ` (${f.unit})` : ''}
                        {f.optional ? ' · opsional' : ''}
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step={f.step ?? 'any'}
                        min={f.min}
                        max={f.max}
                        value={values[f.key] ?? ''}
                        onChange={(e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                        className={`${INPUT_CLASS} font-mono`}
                        required={!f.optional}
                      />
                    </label>
                  ))}
                  <label className="flex flex-col gap-gutter-xs col-span-2">
                    <span className={LABEL_CLASS}>Catatan · opsional</span>
                    <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="mis. lintasan basah, angin kencang" className={INPUT_CLASS} maxLength={200} />
                  </label>
                </div>

                {/* Pratinjau hasil langsung */}
                <section aria-live="polite" className={`${CARD} p-gutter-lg flex flex-col gap-gutter-md ${outcome ? 'border-light-primary/60 dark:border-sky-blue/50' : ''}`}>
                  <div className="flex items-center justify-between gap-gutter-md flex-wrap">
                    <div>
                      <p className={LABEL_CLASS}>Hasil terhitung</p>
                      <p className="font-display text-display-md-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {outcome ? (outcome.display ?? outcome.score) : '—'}
                        {outcome && <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant ml-gutter-xs">{outcome.unit}</span>}
                      </p>
                    </div>
                    {outcome?.rating && <RatingBadge label={outcome.rating.label} tone={outcome.rating.tone} />}
                  </div>
                  {outcome?.extras && (
                    <dl className="grid grid-cols-2 gap-gutter-sm">
                      {outcome.extras.map((x) => (
                        <div key={x.label} className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high px-gutter-md py-gutter-sm">
                          <dt className={LABEL_CLASS}>{x.label}</dt>
                          <dd className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">{x.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {!outcome && <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Isi kolom di atas; hasil dan penilaian muncul otomatis.</p>}
                  {calc.normNote && (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 pt-gutter-sm">
                      <span className="material-symbols-outlined text-[16px] mr-gutter-xs" aria-hidden="true">menu_book</span>
                      {calc.normNote} <span className="whitespace-nowrap">(Buku hal. {test.page})</span>
                    </p>
                  )}
                </section>

                {error && <p role="alert" className={ERROR_BOX}>{error}</p>}
                {savedFlash && (
                  <p role="status" className="rounded-md bg-optimal/15 text-light-on-surface dark:text-dark-on-surface px-gutter-md py-gutter-sm font-body text-body-sm flex items-center gap-gutter-xs">
                    <span className="material-symbols-outlined text-[18px] text-optimal" aria-hidden="true">check_circle</span>
                    Hasil tes tersimpan.
                  </p>
                )}
                <button type="submit" disabled={saving || !outcome} className={`${BTN_PRIMARY} w-full gap-gutter-xs font-label text-label-lg`}>
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{saving ? 'progress_activity' : 'save'}</span>
                  {saving ? 'Menyimpan…' : 'Simpan hasil tes'}
                </button>
              </form>
            </>
          ) : (
            <form
              className="flex flex-col gap-gutter-lg"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSave();
              }}
            >
              <div className={`${CARD} p-gutter-lg flex gap-gutter-md`}>
                <span className="material-symbols-outlined text-light-primary dark:text-sky-blue" aria-hidden="true">menu_book</span>
                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  Prosedur, peralatan, dan tabel norma tes ini ada di buku <em>101 Performance Evaluation Tests</em> halaman <strong>{test.page}</strong>. Catat hasilnya di sini agar progres atlet terpantau.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs col-span-2">
                  <span className={LABEL_CLASS}>Tanggal tes</span>
                  <input type="date" value={testDate} max={toLocalISODate(new Date())} onChange={(e) => setTestDate(e.target.value)} className={INPUT_CLASS} />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className={LABEL_CLASS}>Nilai hasil</span>
                  <input type="number" inputMode="decimal" step="any" value={manualScore} onChange={(e) => setManualScore(e.target.value)} className={`${INPUT_CLASS} font-mono`} required />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className={LABEL_CLASS}>Satuan</span>
                  <input type="text" value={manualUnit} onChange={(e) => setManualUnit(e.target.value)} placeholder="dtk, cm, rep…" className={INPUT_CLASS} maxLength={20} />
                </label>
                <label className="flex flex-col gap-gutter-xs col-span-2">
                  <span className={LABEL_CLASS}>Catatan · opsional</span>
                  <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className={INPUT_CLASS} maxLength={200} />
                </label>
              </div>
              {error && <p role="alert" className={ERROR_BOX}>{error}</p>}
              {savedFlash && <p role="status" className="font-body text-body-sm text-optimal">Hasil tes tersimpan.</p>}
              <button type="submit" disabled={saving} className={`${BTN_PRIMARY} w-full font-label text-label-lg`}>
                {saving ? 'Menyimpan…' : 'Simpan hasil tes'}
              </button>
            </form>
          )}

          <section className="flex flex-col gap-gutter-md pb-gutter-xl" aria-label="Riwayat tes ini">
            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Riwayat {athleteName} <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">({history.length})</span>
            </h3>
            {history.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Belum ada hasil untuk tes ini.</p>
            ) : (
              <>
                <TrendChart results={history} higherIsBetter={calc?.higherIsBetter ?? true} />
                <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
                  {history.map((r) => (
                    <li key={r.id} className="py-gutter-sm flex items-center gap-gutter-md">
                      <div className="flex-1 min-w-0">
                        <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">{scoreText(r)}</p>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {formatDate(r.testDate)}
                          {r.notes ? ` · ${r.notes}` : ''}
                        </p>
                      </div>
                      <RatingBadge label={r.ratingLabel} tone={r.ratingTone} />
                      <button type="button" onClick={() => void handleDelete(r.id)} aria-label={`Hapus hasil ${formatDate(r.testDate)}`} className="w-11 h-11 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:bg-light-error-container/40 dark:hover:bg-dark-error-container/30 transition-colors duration-state-change">
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">delete</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export function TesPerformaView() {
  const { athletes, selectedTrendAthleteId, setSelectedTrendAthleteId, currentUser, testResults, testResultsError, isDataLoading } = useKinetiq();
  const isAthleteRole = currentUser?.role === 'atlet';
  const [tab, setTab] = useState<Tab>('katalog');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<TestCategoryId | 'semua'>('semua');
  const [calcOnly, setCalcOnly] = useState(true);
  const [openCode, setOpenCode] = useState<string | null>(null);

  const athlete = athletes.find((a) => a.id === selectedTrendAthleteId) ?? null;
  const mine = useMemo(() => testResults.filter((r) => r.athleteId === athlete?.id), [testResults, athlete?.id]);
  const latestByCode = useMemo(() => {
    const m = new Map<string, TestResult>();
    for (const r of mine) if (!m.has(r.testCode)) m.set(r.testCode, r);
    return m;
  }, [mine]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PERFORMANCE_TESTS.filter(
      (t) =>
        (category === 'semua' || t.category === category) &&
        (!calcOnly || t.calculator) &&
        (!q || t.name.toLowerCase().includes(q) || t.code.startsWith(q)),
    );
  }, [query, category, calcOnly]);

  const openTest = openCode ? PERFORMANCE_TESTS.find((t) => t.code === openCode) ?? null : null;
  const goodCount = mine.filter((r) => r.ratingTone === 'top' || r.ratingTone === 'good').length;
  const lastDate = mine[0]?.testDate;

  return (
    <AppShell kicker="KINETIQ · EVALUASI" title="Tes Performa">
      {/* Pilih atlet */}
      <section aria-label="Pilih atlet" className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-sky-blue shrink-0" aria-hidden="true">person_pin</span>
          <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Atlet:</span>
          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
            {athlete ? `${athlete.name} · ${athlete.sport}` : isAthleteRole ? currentUser?.name : 'Belum ada atlet'}
          </span>
        </div>
        {!isAthleteRole && athletes.length > 0 && (
          <select
            aria-label="Pilih atlet untuk tes"
            value={selectedTrendAthleteId ?? ''}
            onChange={(e) => setSelectedTrendAthleteId(e.target.value || null)}
            className="min-h-[44px] rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg font-label text-label-lg text-light-on-surface dark:text-dark-on-surface focus:border-cobalt-blue focus:outline-none"
          >
            {athletes.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        )}
      </section>

      {testResultsError && <p role="alert" className={ERROR_BOX}>{testResultsError}</p>}

      {!athlete && !isDataLoading && (
        <section className={INFO_CARD}>
          <span className="material-symbols-outlined text-[32px] text-light-primary dark:text-sky-blue" aria-hidden="true">group_add</span>
          <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            {isAthleteRole ? 'Akun Anda belum terhubung ke pelatih' : 'Tambahkan atlet terlebih dahulu'}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
            {isAthleteRole
              ? 'Minta pelatih menambahkan Anda memakai email akun ini, lalu hasil tes Anda bisa dicatat di sini.'
              : 'Hasil tes dicatat per atlet. Tambahkan atlet di Dashboard Pelatih. Katalog tes tetap bisa Anda jelajahi di bawah.'}
          </p>
        </section>
      )}

      {/* Ringkasan */}
      {athlete && (
        <section aria-label="Ringkasan tes" className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          {[
            { label: 'Hasil tercatat', value: String(mine.length), icon: 'assignment' },
            { label: 'Jenis tes', value: String(latestByCode.size), icon: 'category' },
            { label: 'Kategori baik ke atas', value: mine.length ? `${Math.round((goodCount / mine.length) * 100)}%` : '—', icon: 'military_tech' },
            { label: 'Tes terakhir', value: lastDate ? formatDate(lastDate) : '—', icon: 'event' },
          ].map((s) => (
            <article key={s.label} className={`${CARD} p-gutter-lg flex flex-col gap-gutter-xs`}>
              <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-sky-blue" aria-hidden="true">{s.icon}</span>
              <span className="font-display text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">{s.value}</span>
              <span className={LABEL_CLASS}>{s.label}</span>
            </article>
          ))}
        </section>
      )}

      {/* Tab */}
      <div role="tablist" aria-label="Tampilan tes" className="inline-flex self-start rounded-full bg-light-surface-container dark:bg-dark-surface-container p-gutter-xs gap-gutter-xs">
        {(
          [
            { id: 'katalog', label: `Katalog (${PERFORMANCE_TESTS.length})`, icon: 'menu_book' },
            { id: 'riwayat', label: `Riwayat (${mine.length})`, icon: 'history' },
          ] as { id: Tab; label: string; icon: string }[]
        ).map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-[40px] px-gutter-lg rounded-full inline-flex items-center gap-gutter-xs font-label text-label-lg transition-colors duration-state-change ${tab === t.id ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface shadow-sm' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'}`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'katalog' && (
        <section aria-label="Katalog tes" className="flex flex-col gap-gutter-lg">
          <div className="flex flex-col sm:flex-row gap-gutter-md sm:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Cari tes</span>
              <span className="material-symbols-outlined absolute left-gutter-md top-1/2 -translate-y-1/2 text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">search</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama atau nomor tes (mis. Cooper, 5.9)" className={`${INPUT_CLASS} min-h-[44px] pl-[44px] rounded-full`} />
            </label>
            <label className="inline-flex items-center gap-gutter-sm cursor-pointer min-h-[44px] select-none">
              <input type="checkbox" checked={calcOnly} onChange={(e) => setCalcOnly(e.target.checked)} className="w-5 h-5 accent-cobalt-blue" />
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">Hanya dengan kalkulator ({CALCULATOR_TESTS.length})</span>
            </label>
          </div>

          <div className="flex gap-gutter-xs overflow-x-auto pb-gutter-xs -mx-page-margin px-page-margin lg:mx-0 lg:px-0 lg:flex-wrap" role="group" aria-label="Filter kategori">
            {[{ id: 'semua' as const, label: 'Semua', icon: 'apps' }, ...TEST_CATEGORIES].map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(c.id)}
                  className={`min-h-[40px] shrink-0 px-gutter-md rounded-full border inline-flex items-center gap-gutter-xs font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ${active ? 'bg-light-on-surface dark:bg-dark-on-surface text-light-surface dark:text-dark-surface border-transparent' : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-outline dark:hover:border-dark-outline'}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{c.icon}</span>
                  {c.label}
                </button>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Tidak ada tes yang cocok dengan pencarian.</p>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
              {filtered.map((t) => {
                const cat = categoryOf(t.category);
                const last = latestByCode.get(t.code);
                return (
                  <li key={t.code}>
                    <button
                      type="button"
                      disabled={!athlete}
                      onClick={() => setOpenCode(t.code)}
                      className={`${CARD} w-full h-full text-left p-gutter-lg flex flex-col gap-gutter-md transition-[border-color,transform,box-shadow] duration-state-change hover:border-light-primary/70 dark:hover:border-sky-blue/60 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-12px_rgba(47,75,224,0.35)] disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cobalt-blue`}
                    >
                      <div className="flex items-start justify-between gap-gutter-sm">
                        <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-sky-blue" aria-hidden="true">{cat.icon}</span>
                          {t.code}
                        </span>
                        {t.calculator ? (
                          <span className="inline-flex items-center gap-[2px] rounded-full bg-light-primary/10 dark:bg-sky-blue/15 text-light-primary dark:text-sky-blue px-gutter-sm py-[2px] font-label text-label-sm">
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">calculate</span>
                            Kalkulator
                          </span>
                        ) : (
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Hal. {t.page}</span>
                        )}
                      </div>
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">{t.name}</span>
                      <span className="mt-auto flex items-center justify-between gap-gutter-sm min-h-[24px]">
                        {last ? (
                          <>
                            <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums truncate">{scoreText(last)}</span>
                            <RatingBadge label={last.ratingLabel} tone={last.ratingTone} />
                          </>
                        ) : (
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{cat.label}</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'riwayat' && (
        <section aria-label="Riwayat hasil tes" className="flex flex-col gap-gutter-md">
          {mine.length === 0 ? (
            <div className={INFO_CARD}>
              <span className="material-symbols-outlined text-[32px] text-light-primary dark:text-sky-blue" aria-hidden="true">history</span>
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Belum ada hasil tes</p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Pilih tes dari katalog untuk mencatat hasil pertama.</p>
              <button type="button" className={`${BTN_SECONDARY} font-label text-label-lg`} onClick={() => setTab('katalog')}>Buka katalog</button>
            </div>
          ) : (
            <div className={`${CARD} overflow-hidden`}>
              <ul className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
                {mine.map((r) => {
                  const t = PERFORMANCE_TESTS.find((x) => x.code === r.testCode);
                  const cat = t ? categoryOf(t.category) : null;
                  return (
                    <li key={r.id}>
                      <button type="button" onClick={() => setOpenCode(r.testCode)} className="w-full text-left px-gutter-lg py-gutter-md flex items-center gap-gutter-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change min-h-[64px]">
                        <span className="w-10 h-10 rounded-lg bg-light-surface-container dark:bg-dark-surface-container-high inline-flex items-center justify-center shrink-0 text-light-primary dark:text-sky-blue">
                          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{cat?.icon ?? 'assignment'}</span>
                        </span>
                        <span className="flex-1 min-w-0 flex flex-col">
                          <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">{r.testName}</span>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{formatDate(r.testDate)}</span>
                        </span>
                        <span className="flex flex-col items-end gap-gutter-xs shrink-0">
                          <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">{scoreText(r)}</span>
                          <RatingBadge label={r.ratingLabel} tone={r.ratingTone} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      )}

      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Sumber tes, rumus, dan tabel norma: Brian Mackenzie, <em>101 Performance Evaluation Tests</em> (Electric Word plc, 2005). Norma sebagian besar untuk usia 16–19 tahun; gunakan terutama untuk membandingkan progres atlet dari waktu ke waktu.
      </p>

      {openTest && athlete && (
        <TestSheet
          key={`${openTest.code}-${athlete.id}`}
          test={openTest}
          athleteId={athlete.id}
          athleteName={athlete.name}
          history={mine.filter((r) => r.testCode === openTest.code)}
          onClose={() => setOpenCode(null)}
        />
      )}
    </AppShell>
  );
}
