/**
 * Katalog tes performa KINETIQ.
 * Sumber: Brian Mackenzie, "101 Performance Evaluation Tests" (Electric Word plc, 2005).
 * Rumus dan tabel norma disalin dari buku; nomor halaman dicantumkan pada setiap tes.
 */

export type TestCategoryId =
  | 'daya-tahan'
  | 'kelincahan'
  | 'mobilitas'
  | 'komposisi'
  | 'kekuatan'
  | 'kecepatan'
  | 'psikologi'
  | 'kesehatan';

export interface TestCategory {
  id: TestCategoryId;
  label: string;
  icon: string;
}

export const TEST_CATEGORIES: TestCategory[] = [
  { id: 'daya-tahan', label: 'Daya Tahan', icon: 'directions_run' },
  { id: 'kelincahan', label: 'Kelincahan', icon: 'swap_calls' },
  { id: 'mobilitas', label: 'Mobilitas & Keseimbangan', icon: 'accessibility_new' },
  { id: 'komposisi', label: 'Komposisi Tubuh', icon: 'monitor_weight' },
  { id: 'kekuatan', label: 'Kekuatan', icon: 'fitness_center' },
  { id: 'kecepatan', label: 'Kecepatan & Power', icon: 'bolt' },
  { id: 'psikologi', label: 'Psikologi Olahraga', icon: 'psychology' },
  { id: 'kesehatan', label: 'Kesehatan Umum', icon: 'favorite' },
];

export type Gender = 'L' | 'P';

/** Nada penilaian dipakai untuk warna badge (top = terbaik, poor = terburuk). */
export type RatingTone = 'top' | 'good' | 'mid' | 'low' | 'poor';

export interface Rating {
  label: string;
  tone: RatingTone;
}

export interface TestField {
  key: string;
  label: string;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  help?: string;
  optional?: boolean;
}

export interface TestContext {
  gender: Gender;
  age: number;
}

export interface TestOutcome {
  score: number;
  unit: string;
  /** Teks skor yang ditampilkan bila berbeda dari angka mentah (mis. mm:ss) */
  display?: string;
  rating?: Rating | null;
  extras?: { label: string; value: string }[];
}

export interface PerformanceTest {
  code: string;
  name: string;
  category: TestCategoryId;
  page: number;
  /** true jika tes punya formulir & kalkulator di KINETIQ */
  calculator?: {
    objective: string;
    equipment: string[];
    procedure: string[];
    fields: TestField[];
    needsGender?: boolean;
    needsAge?: boolean;
    higherIsBetter: boolean;
    normNote?: string;
    compute: (v: Record<string, number>, ctx: TestContext) => TestOutcome | null;
  };
}

/* ------------------------------------------------------------------ */
/* Helper penilaian                                                    */
/* ------------------------------------------------------------------ */

const FIVE_SCALE: Rating[] = [
  { label: 'Sangat Baik', tone: 'top' },
  { label: 'Di Atas Rata-rata', tone: 'good' },
  { label: 'Rata-rata', tone: 'mid' },
  { label: 'Di Bawah Rata-rata', tone: 'low' },
  { label: 'Kurang', tone: 'poor' },
];

/**
 * Nilai lebih tinggi lebih baik. cuts = [batasSangatBaik, batasDiAtas, batasRata, batasDiBawah]
 * Sangat Baik bila skor > cuts[0]; selanjutnya skor >= batas.
 */
function rateHigher(score: number, cuts: [number, number, number, number]): Rating {
  if (score > cuts[0]) return FIVE_SCALE[0];
  if (score >= cuts[1]) return FIVE_SCALE[1];
  if (score >= cuts[2]) return FIVE_SCALE[2];
  if (score >= cuts[3]) return FIVE_SCALE[3];
  return FIVE_SCALE[4];
}

/** Nilai lebih rendah lebih baik (waktu). Sangat Baik bila skor < cuts[0]; selanjutnya skor <= batas. */
function rateLower(score: number, cuts: [number, number, number, number]): Rating {
  if (score < cuts[0]) return FIVE_SCALE[0];
  if (score <= cuts[1]) return FIVE_SCALE[1];
  if (score <= cuts[2]) return FIVE_SCALE[2];
  if (score <= cuts[3]) return FIVE_SCALE[3];
  return FIVE_SCALE[4];
}

type Cuts = [number, number, number, number];
const byGender = (ctx: TestContext, male: Cuts, female: Cuts) => (ctx.gender === 'L' ? male : female);

/** Appendix A – Tabel VO2max (The Cooper Institute), batas bawah Poor, Fair, Good, Excellent, Superior(>) */
const VO2_TABLE: Record<Gender, { maxAge: number; cuts: [number, number, number, number, number] }[]> = {
  P: [
    { maxAge: 19, cuts: [25.0, 31.0, 35.0, 39.0, 41.9] },
    { maxAge: 29, cuts: [23.6, 29.0, 33.0, 37.0, 41.0] },
    { maxAge: 39, cuts: [22.8, 27.0, 31.5, 35.7, 40.0] },
    { maxAge: 49, cuts: [21.0, 24.5, 29.0, 32.9, 36.9] },
    { maxAge: 59, cuts: [20.2, 22.8, 27.0, 31.5, 35.7] },
    { maxAge: 200, cuts: [17.5, 20.2, 24.5, 30.3, 31.4] },
  ],
  L: [
    { maxAge: 19, cuts: [35.0, 38.4, 45.2, 51.0, 55.9] },
    { maxAge: 29, cuts: [33.0, 36.5, 42.5, 46.5, 52.4] },
    { maxAge: 39, cuts: [31.5, 35.5, 41.0, 45.0, 49.4] },
    { maxAge: 49, cuts: [30.2, 33.6, 39.0, 43.8, 48.0] },
    { maxAge: 59, cuts: [26.1, 31.0, 35.8, 41.0, 45.3] },
    { maxAge: 200, cuts: [20.5, 26.1, 32.3, 36.5, 44.2] },
  ],
};

export function rateVo2(vo2: number, ctx: TestContext): Rating {
  const row = VO2_TABLE[ctx.gender].find((r) => ctx.age <= r.maxAge) ?? VO2_TABLE[ctx.gender][5];
  const [poor, fair, good, exc, sup] = row.cuts;
  if (vo2 > sup) return { label: 'Superior', tone: 'top' };
  if (vo2 >= exc) return { label: 'Sangat Baik', tone: 'top' };
  if (vo2 >= good) return { label: 'Baik', tone: 'good' };
  if (vo2 >= fair) return { label: 'Cukup', tone: 'mid' };
  if (vo2 >= poor) return { label: 'Kurang', tone: 'low' };
  return { label: 'Sangat Kurang', tone: 'poor' };
}

const VO2_NOTE = 'Penilaian memakai Tabel VO2max Lampiran A (Cooper Institute) berdasarkan jenis kelamin & usia.';

const round = (n: number, d = 2) => Number(n.toFixed(d));

export function formatSeconds(totalSec: number): string {
  if (!Number.isFinite(totalSec)) return '—';
  const m = Math.floor(totalSec / 60);
  const s = totalSec - m * 60;
  return `${m}:${s.toFixed(s % 1 ? 1 : 0).padStart(s % 1 ? 4 : 2, '0')}`;
}

/** Peringkat persentil atlet kelas dunia (tabel D.A. Chu): 10 pita berurutan dari terbaik. */
function rankWorldClass(score: number, start: number, step: number): Rating {
  // Waktu lebih kecil = lebih baik; epsilon mencegah galat pembulatan (mis. 2.6 − 2.5 = 0.0999…)
  const idx = Math.floor((score - start) / step + 1e-9);
  if (idx < 0) return { label: 'Di atas tabel kelas dunia', tone: 'top' };
  if (idx > 9) return { label: 'Di bawah tabel kelas dunia', tone: 'poor' };
  const top = 100 - idx * 10;
  const tones: RatingTone[] = ['top', 'top', 'good', 'good', 'mid', 'mid', 'low', 'low', 'poor', 'poor'];
  return { label: `Persentil ${top - 9}–${top} kelas dunia`, tone: tones[idx] };
}

const MSFT_SHUTTLES = [8, 16, 24, 33, 42, 52, 62, 73, 84, 95, 107, 119, 132, 145, 158, 172, 186, 201, 216, 232, 248, 264];

/** Push-up (Pollock dkk., 1984): batas bawah Excellent(>), Good, Average, Fair per kelompok usia */
const PUSHUP_TABLE: Record<Gender, Cuts[]> = {
  L: [
    [54, 45, 35, 20],
    [44, 35, 25, 15],
    [39, 30, 20, 12],
    [34, 25, 15, 8],
    [29, 20, 10, 5],
  ],
  P: [
    [48, 34, 17, 6],
    [39, 25, 12, 4],
    [34, 20, 8, 3],
    [29, 15, 6, 2],
    [19, 5, 3, 1],
  ],
};

/* ------------------------------------------------------------------ */
/* Katalog lengkap 101 tes                                             */
/* ------------------------------------------------------------------ */

const DISTANCE_TIME_FIELDS = (label = 'Waktu tempuh'): TestField[] => [
  { key: 'menit', label: `${label} – menit`, unit: 'mnt', step: 1, min: 0, max: 120 },
  { key: 'detik', label: `${label} – detik`, unit: 'dtk', step: 0.1, min: 0, max: 59.9 },
];

export const PERFORMANCE_TESTS: PerformanceTest[] = [
  // 1 Endurance
  { code: '1.1', name: 'Astrand Treadmill Test', category: 'daya-tahan', page: 3 },
  { code: '1.2', name: 'Balke Treadmill Test', category: 'daya-tahan', page: 5 },
  { code: '1.3', name: 'Balke VO2max Test', category: 'daya-tahan', page: 7 },
  { code: '1.4', name: 'Bruce Treadmill Test', category: 'daya-tahan', page: 9 },
  {
    code: '1.5', name: 'Lari 2,4 km', category: 'daya-tahan', page: 11,
    calculator: {
      objective: 'Memantau perkembangan daya tahan aerobik atlet.',
      equipment: ['Lintasan 400 m', 'Stopwatch', 'Asisten'],
      procedure: [
        'Pemanasan 10 menit.',
        'Atlet berlari 2,4 km (6 putaran lintasan 400 m) secepat mungkin.',
        'Asisten memberi tahu sisa putaran dan mencatat total waktu.',
      ],
      fields: DISTANCE_TIME_FIELDS(),
      higherIsBetter: false,
      normNote: 'Buku tidak menyediakan tabel norma; bandingkan dengan hasil tes sebelumnya.',
      compute: (v) => {
        const sec = (v.menit || 0) * 60 + (v.detik || 0);
        if (sec <= 0) return null;
        const pace = sec / 2.4;
        return {
          score: round(sec, 1), unit: 'dtk', display: formatSeconds(sec), rating: null,
          extras: [
            { label: 'Pace rata-rata', value: `${formatSeconds(pace)} /km` },
            { label: 'Kecepatan', value: `${round(2.4 / (sec / 3600), 1)} km/jam` },
          ],
        };
      },
    },
  },
  { code: '1.6', name: 'Conconi Test', category: 'daya-tahan', page: 12 },
  {
    code: '1.7', name: 'Cooper VO2max (Lari 12 Menit)', category: 'daya-tahan', page: 15,
    calculator: {
      objective: 'Memperkirakan VO2max atlet dari jarak lari/jalan dalam 12 menit.',
      equipment: ['Lintasan 400 m bertanda tiap 50 m', 'Stopwatch', 'Asisten'],
      procedure: [
        'Atlet berlari/berjalan sejauh mungkin selama 12 menit.',
        'Asisten mencatat total jarak yang ditempuh.',
      ],
      fields: [{ key: 'jarak', label: 'Jarak tempuh 12 menit', unit: 'm', step: 10, min: 500, max: 6000 }],
      needsGender: true, needsAge: true, higherIsBetter: true,
      normNote: `VO2max = (jarak − 504,9) / 44,73. ${VO2_NOTE}`,
      compute: (v, ctx) => {
        if (!v.jarak) return null;
        const vo2 = round((v.jarak - 504.9) / 44.73);
        return { score: vo2, unit: 'ml/kg/mnt', rating: rateVo2(vo2, ctx), extras: [{ label: 'Jarak', value: `${v.jarak} m` }] };
      },
    },
  },
  { code: '1.8', name: 'Critical Swim Speed', category: 'daya-tahan', page: 17 },
  {
    code: '1.9', name: 'Harvard Step Test', category: 'daya-tahan', page: 20,
    calculator: {
      objective: 'Memantau perkembangan sistem kardiovaskular atlet.',
      equipment: ['Bangku senam setinggi 45 cm', 'Stopwatch', 'Asisten'],
      procedure: [
        'Naik-turun bangku setiap 2 detik selama 5 menit (150 langkah).',
        'Ukur denyut nadi 1, 2 dan 3 menit setelah selesai (bpm).',
      ],
      fields: [
        { key: 'p1', label: 'Denyut menit ke-1', unit: 'bpm', step: 1, min: 40, max: 220 },
        { key: 'p2', label: 'Denyut menit ke-2', unit: 'bpm', step: 1, min: 40, max: 220 },
        { key: 'p3', label: 'Denyut menit ke-3', unit: 'bpm', step: 1, min: 40, max: 220 },
      ],
      needsGender: true, higherIsBetter: true,
      normNote: 'Indeks = 30000 / (denyut1 + denyut2 + denyut3) dengan denyut dalam bpm (rumus Harvard asli: 100 × 300 dtk ÷ 2 × jumlah hitungan 30 dtk; cetakan buku tertulis "3000"). Norma untuk atlet usia 16 tahun (McArdle dkk., 2000).',
      compute: (v, ctx) => {
        const sum = (v.p1 || 0) + (v.p2 || 0) + (v.p3 || 0);
        if (!v.p1 || !v.p2 || !v.p3) return null;
        const idx = round(30000 / sum, 1);
        return { score: idx, unit: 'indeks', rating: rateHigher(idx, byGender(ctx, [90, 80, 65, 55], [86, 76, 61, 50])) };
      },
    },
  },
  { code: '1.10', name: 'Astrand Cycle Test', category: 'daya-tahan', page: 22 },
  { code: '1.11', name: 'Home Step Test', category: 'daya-tahan', page: 24 },
  { code: '1.12', name: 'Three Minute Step Test', category: 'daya-tahan', page: 26 },
  {
    code: '1.13', name: 'Multi-Stage Fitness Test (Beep Test)', category: 'daya-tahan', page: 28,
    calculator: {
      objective: 'Memantau perkembangan konsumsi oksigen maksimum (VO2max) atlet.',
      equipment: ['Permukaan datar ≥ 20 m', 'Meteran 30 m', 'Kerucut penanda', 'Audio beep test', 'Asisten'],
      procedure: [
        'Tandai lintasan 20 m dengan kerucut di kedua ujung, lalu pemanasan.',
        'Atlet berlari bolak-balik mengikuti bunyi beep; satu kaki harus menginjak garis tiap shuttle.',
        'Jika gagal mencapai garis sebelum beep, beri 2–3 shuttle untuk mengejar; setelah itu atlet berhenti.',
        'Catat level dan jumlah shuttle pada level terakhir.',
      ],
      fields: [
        { key: 'level', label: 'Level terakhir', step: 1, min: 1, max: 22 },
        { key: 'shuttle', label: 'Shuttle pada level itu', step: 1, min: 0, max: 16 },
      ],
      needsGender: true, needsAge: true, higherIsBetter: true,
      normNote: `VO2max = 18,043461 + 0,3689295·TS − 0,000349·TS² (TS = total shuttle, akurasi ±0,3). ${VO2_NOTE}`,
      compute: (v, ctx) => {
        const lvl = Math.round(v.level || 0);
        if (lvl < 1 || lvl > 22) return null;
        const ts = MSFT_SHUTTLES[lvl - 1] + Math.round(v.shuttle || 0);
        const vo2 = round(18.043461 + 0.3689295 * ts - 0.000349 * ts * ts);
        return {
          score: vo2, unit: 'ml/kg/mnt', rating: rateVo2(vo2, ctx),
          extras: [
            { label: 'Hasil', value: `Level ${lvl} · Shuttle ${Math.round(v.shuttle || 0)}` },
            { label: 'Total shuttle (TS)', value: String(ts) },
          ],
        };
      },
    },
  },
  { code: '1.14', name: "Queen's College Step Test", category: 'daya-tahan', page: 31 },
  {
    code: '1.15', name: 'Rockport Fitness Walking Test', category: 'daya-tahan', page: 33,
    calculator: {
      objective: 'Memperkirakan VO2max dari jalan cepat 1 mil (1.609 m).',
      equipment: ['Lintasan 400 m', 'Stopwatch', 'Timbangan', 'Asisten'],
      procedure: [
        'Pilih hari tanpa angin dan catat berat badan.',
        'Jalan 1 mil (1.609 m) secepat mungkin dan catat waktunya.',
        'Segera ukur denyut jantung setelah selesai.',
      ],
      fields: [
        { key: 'berat', label: 'Berat badan', unit: 'kg', step: 0.1, min: 25, max: 200 },
        ...DISTANCE_TIME_FIELDS('Waktu 1 mil'),
        { key: 'hr', label: 'Denyut jantung akhir', unit: 'bpm', step: 1, min: 60, max: 220 },
      ],
      needsGender: true, needsAge: true, higherIsBetter: true,
      normNote: `VO2max = 132,853 − 0,0769·berat(lb) − 0,3877·usia + 6,315·gender − 3,2649·waktu(mnt) − 0,1565·HR. ${VO2_NOTE}`,
      compute: (v, ctx) => {
        const t = (v.menit || 0) + (v.detik || 0) / 60;
        if (!v.berat || !t || !v.hr) return null;
        const vo2 = round(132.853 - 0.0769 * v.berat * 2.20462 - 0.3877 * ctx.age + 6.315 * (ctx.gender === 'L' ? 1 : 0) - 3.2649 * t - 0.1565 * v.hr);
        return { score: vo2, unit: 'ml/kg/mnt', rating: rateVo2(vo2, ctx), extras: [{ label: 'Waktu 1 mil', value: formatSeconds(t * 60) }] };
      },
    },
  },
  { code: '1.16', name: 'Tecumseh Step Test', category: 'daya-tahan', page: 35 },
  { code: '1.17', name: 'Treadmill VO2max Test', category: 'daya-tahan', page: 37 },
  { code: '1.18', name: 'VO2max from a One Mile Jog', category: 'daya-tahan', page: 39 },
  { code: '1.19', name: 'VO2max from Non-exercise Data', category: 'daya-tahan', page: 41 },
  {
    code: '1.20', name: 'Running-based Anaerobic Sprint Test (RAST)', category: 'daya-tahan', page: 44,
    calculator: {
      objective: 'Mengukur performa anaerobik: power maksimum, rata-rata, minimum, dan indeks kelelahan.',
      equipment: ['Lintasan dengan bagian 35 m', '2 kerucut', 'Stopwatch', 'Asisten', 'Timbangan'],
      procedure: [
        'Timbang atlet, pemanasan 10 menit, lalu istirahat 5 menit.',
        'Lakukan 6 sprint 35 m dengan kecepatan maksimal; 10 detik jeda untuk berbalik.',
        'Catat waktu setiap sprint hingga perseratus detik.',
      ],
      fields: [
        { key: 'berat', label: 'Berat badan', unit: 'kg', step: 0.1, min: 25, max: 200 },
        ...[1, 2, 3, 4, 5, 6].map((i) => ({ key: `t${i}`, label: `Sprint ${i}`, unit: 'dtk', step: 0.01, min: 3, max: 15 })),
      ],
      higherIsBetter: true,
      normNote: 'Power = berat × 35² ÷ waktu³. Indeks kelelahan = (power maks − power min) ÷ total waktu 6 sprint. Indeks < 10 W/dtk menandakan kemampuan mempertahankan performa anaerobik; > 10 perlu fokus pada toleransi laktat. Rentang power maks riset: 676–1054 W.',
      compute: (v) => {
        const times = [1, 2, 3, 4, 5, 6].map((i) => v[`t${i}`]);
        if (!v.berat || times.some((t) => !t)) return null;
        const powers = times.map((t) => (v.berat * 35 * 35) / (t * t * t));
        const max = Math.max(...powers);
        const min = Math.min(...powers);
        const avg = powers.reduce((a, b) => a + b, 0) / 6;
        const total = times.reduce((a, b) => a + b, 0);
        const fi = (max - min) / total;
        return {
          score: Math.round(avg), unit: 'W (rata-rata)',
          rating: fi < 10 ? { label: `Indeks kelelahan ${round(fi, 1)} – baik`, tone: 'good' } : { label: `Indeks kelelahan ${round(fi, 1)} – perlu toleransi laktat`, tone: 'low' },
          extras: [
            { label: 'Power maksimum', value: `${Math.round(max)} W` },
            { label: 'Power minimum', value: `${Math.round(min)} W` },
            { label: 'Indeks kelelahan', value: `${round(fi, 1)} W/dtk` },
            { label: 'Total waktu', value: `${round(total)} dtk` },
          ],
        };
      },
    },
  },
  { code: '1.21', name: 'Tri-level Aerobic Test', category: 'daya-tahan', page: 47 },
  { code: '1.22', name: 'Tri-level Lactic Power Test', category: 'daya-tahan', page: 49 },
  { code: '1.23', name: 'Tri-level Alactic Power Test', category: 'daya-tahan', page: 51 },
  { code: '1.24', name: 'Cunningham and Faulkner Test', category: 'daya-tahan', page: 52 },

  // 2 Agility
  { code: '2.1', name: 'Hexagonal Obstacle Test', category: 'kelincahan', page: 57 },
  { code: '2.2', name: 'Zig-Zag Test', category: 'kelincahan', page: 59 },
  {
    code: '2.3', name: '505 Agility Test', category: 'kelincahan', page: 60,
    calculator: {
      objective: 'Memantau kecepatan dan kelincahan dengan putaran 180°.',
      equipment: ['6 kerucut', 'Meteran', 'Permukaan tidak licin', 'Stopwatch', 'Asisten'],
      procedure: [
        'Tandai garis start (A), garis 10 m (B), dan garis 15 m (C).',
        'Atlet berlari dari A; stopwatch dimulai saat melewati B.',
        'Atlet berbalik di C dan kembali; stopwatch dihentikan saat melewati B lagi.',
        'Catat hasil terbaik dari 2 percobaan.',
      ],
      fields: [{ key: 'waktu', label: 'Waktu terbaik', unit: 'dtk', step: 0.01, min: 1, max: 10 }],
      higherIsBetter: false,
      normNote: 'Buku tidak menyediakan tabel norma; bandingkan dengan hasil tes sebelumnya.',
      compute: (v) => (v.waktu ? { score: round(v.waktu), unit: 'dtk', rating: null } : null),
    },
  },
  {
    code: '2.4', name: 'Illinois Agility Run Test', category: 'kelincahan', page: 62,
    calculator: {
      objective: 'Memantau perkembangan kecepatan dan kelincahan.',
      equipment: ['Permukaan datar', '8 kerucut', 'Stopwatch', 'Asisten'],
      procedure: [
        'Lintasan panjang 10 m dan lebar 5 m; kerucut tengah berjarak 3,3 m.',
        'Atlet berbaring telungkup di garis start.',
        'Atas aba-aba, atlet bangkit dan menyelesaikan lintasan melewati kerucut hingga finis.',
        'Asisten mencatat total waktu.',
      ],
      fields: [{ key: 'waktu', label: 'Waktu', unit: 'dtk', step: 0.01, min: 10, max: 40 }],
      needsGender: true, higherIsBetter: false,
      normNote: 'Norma nasional usia 16–19 tahun (Davis dkk., 2000).',
      compute: (v, ctx) => (v.waktu ? { score: round(v.waktu), unit: 'dtk', rating: rateLower(v.waktu, byGender(ctx, [15.2, 16.1, 18.1, 18.3], [17.0, 17.9, 21.7, 23.0])) } : null),
    },
  },
  { code: '2.5', name: 'Lateral Change of Direction Test', category: 'kelincahan', page: 64 },
  { code: '2.6', name: 'Quick Feet Test', category: 'kelincahan', page: 66 },
  {
    code: '2.7', name: 'Burpee Test', category: 'kelincahan', page: 68,
    calculator: {
      objective: 'Menilai kelincahan dan keseimbangan atlet.',
      equipment: ['Permukaan kering', 'Asisten'],
      procedure: [
        'Berdiri tegak → jongkok dengan tangan di lantai → tendang kaki ke posisi push-up → kembali jongkok → berdiri.',
        'Lakukan repetisi sebanyak mungkin dalam 15 detik.',
        'Setiap repetisi sempurna bernilai 1 poin; kurangi 0,5 poin untuk repetisi dengan teknik buruk.',
      ],
      fields: [
        { key: 'reps', label: 'Total repetisi', unit: 'rep', step: 1, min: 0, max: 30 },
        { key: 'buruk', label: 'Repetisi teknik buruk', unit: 'rep', step: 1, min: 0, max: 30, optional: true },
      ],
      higherIsBetter: true,
      normNote: 'Skor = repetisi − 0,5 × repetisi teknik buruk. Tidak ada tabel norma.',
      compute: (v) => (v.reps != null && !Number.isNaN(v.reps) ? { score: Math.max(0, v.reps - 0.5 * (v.buruk || 0)), unit: 'poin', rating: null } : null),
    },
  },
  {
    code: '2.8', name: 'T-Drill Test', category: 'kelincahan', page: 70,
    calculator: {
      objective: 'Memantau kecepatan dengan perubahan arah.',
      equipment: ['Permukaan datar', '4 kerucut', 'Stopwatch', 'Asisten'],
      procedure: [
        '3 kerucut berjarak 5 m dalam satu garis; kerucut ke-4 berjarak 10 m dari kerucut tengah (membentuk huruf T).',
        'Lari ke kerucut tengah → side-step 5 m ke kiri → side-step 10 m ke kanan → side-step 5 m ke tengah.',
        'Lari mundur 10 m ke dasar T; pelatih menghentikan stopwatch.',
      ],
      fields: [{ key: 'waktu', label: 'Waktu', unit: 'dtk', step: 0.01, min: 5, max: 30 }],
      higherIsBetter: false,
      normNote: 'Buku tidak menyediakan tabel norma; bandingkan dengan hasil tes sebelumnya.',
      compute: (v) => (v.waktu ? { score: round(v.waktu), unit: 'dtk', rating: null } : null),
    },
  },

  // 3 Mobility and Balance
  { code: '3.1', name: 'Modified Sit & Reach Test', category: 'mobilitas', page: 74 },
  {
    code: '3.2', name: 'Sit and Reach Test', category: 'mobilitas', page: 76,
    calculator: {
      objective: 'Memantau fleksibilitas punggung bawah dan hamstring.',
      equipment: ['Meja sit & reach atau bangku dengan penggaris', 'Asisten'],
      procedure: [
        'Duduk di lantai tanpa sepatu, telapak kaki rata menempel meja, lutut lurus.',
        'Raih ke depan dan dorong jari sejauh mungkin di sepanjang meja.',
        'Lakukan beberapa percobaan pemanasan dan catat skor terbaik.',
      ],
      fields: [{ key: 'jarak', label: 'Jangkauan', unit: 'cm', step: 0.5, min: -30, max: 60 }],
      needsGender: true, higherIsBetter: true,
      normNote: 'Norma nasional usia 16–19 tahun (Davis dkk., 2000).',
      compute: (v, ctx) => (v.jarak != null && !Number.isNaN(v.jarak) ? { score: v.jarak, unit: 'cm', rating: rateHigher(v.jarak, byGender(ctx, [14, 11, 7, 4], [15, 12, 7, 4])) } : null),
    },
  },
  { code: '3.3', name: 'Hip Flexion Test', category: 'mobilitas', page: 78 },
  { code: '3.4', name: 'Static Flexibility Test – Ankle', category: 'mobilitas', page: 79 },
  { code: '3.5', name: 'Static Flexibility Test – Hip and Trunk', category: 'mobilitas', page: 81 },
  { code: '3.6', name: 'Static Flexibility Test – Shoulder', category: 'mobilitas', page: 83 },
  { code: '3.7', name: 'Static Flexibility Test – Shoulder & Wrist', category: 'mobilitas', page: 85 },
  { code: '3.8', name: 'Static Flexibility Test – Trunk and Neck', category: 'mobilitas', page: 87 },
  { code: '3.9', name: 'Trunk Flexion Test', category: 'mobilitas', page: 89 },
  {
    code: '3.10', name: 'Standing Stork Test', category: 'mobilitas', page: 91,
    calculator: {
      objective: 'Memantau kemampuan menjaga keseimbangan statis.',
      equipment: ['Ruangan hangat & kering', 'Stopwatch', 'Asisten'],
      procedure: [
        'Tangan di pinggang, angkat satu kaki dan tempelkan jari kakinya ke lutut kaki tumpuan.',
        'Atas aba-aba, angkat tumit dan berdiri dengan ujung kaki; stopwatch dimulai.',
        'Bertahan selama mungkin sampai tumit menyentuh lantai atau kaki lepas dari lutut.',
        'Ulangi untuk kaki lainnya; catat hasil terbaik.',
      ],
      fields: [
        { key: 'kanan', label: 'Kaki kanan', unit: 'dtk', step: 0.1, min: 0, max: 600 },
        { key: 'kiri', label: 'Kaki kiri', unit: 'dtk', step: 0.1, min: 0, max: 600, optional: true },
      ],
      needsGender: true, higherIsBetter: true,
      normNote: 'Skor = waktu terbaik dari kedua kaki. Norma nasional usia 16–19 tahun (Arnot & Gaines, 1984).',
      compute: (v, ctx) => {
        const best = Math.max(v.kanan || 0, v.kiri || 0);
        if (!best) return null;
        return {
          score: best, unit: 'dtk', rating: rateHigher(best, byGender(ctx, [50, 41, 31, 20], [30, 23, 16, 10])),
          extras: v.kiri ? [{ label: 'Selisih kanan–kiri', value: `${round(Math.abs((v.kanan || 0) - v.kiri), 1)} dtk` }] : undefined,
        };
      },
    },
  },
  { code: '3.11', name: 'Standing Stork Test – Blind', category: 'mobilitas', page: 93 },

  // 4 Body Composition
  {
    code: '4.1', name: 'Body Mass Index (BMI)', category: 'komposisi', page: 96,
    calculator: {
      objective: 'Memantau berat badan atlet relatif terhadap tinggi badan.',
      equipment: ['Meteran tinggi badan', 'Timbangan', 'Asisten'],
      procedure: ['Ukur tinggi badan (m) dan berat badan (kg).', 'BMI = berat ÷ (tinggi × tinggi).'],
      fields: [
        { key: 'tinggi', label: 'Tinggi badan', unit: 'cm', step: 0.5, min: 100, max: 240 },
        { key: 'berat', label: 'Berat badan', unit: 'kg', step: 0.1, min: 25, max: 250 },
      ],
      higherIsBetter: false,
      normNote: 'Rentang normal 20,1–25,0 (pria) dan 18,7–23,8 (wanita). Atlet berotot dapat melebihi rentang normal tanpa kelebihan lemak.',
      compute: (v) => {
        if (!v.tinggi || !v.berat) return null;
        const h = v.tinggi / 100;
        const bmi = round(v.berat / (h * h), 1);
        const rating: Rating =
          bmi < 20 ? { label: 'Di bawah normal', tone: 'mid' }
            : bmi <= 25 ? { label: 'Normal', tone: 'good' }
              : bmi <= 30 ? { label: 'Pra-obesitas', tone: 'mid' }
                : bmi <= 35 ? { label: 'Obesitas', tone: 'low' }
                  : { label: 'Obesitas berat', tone: 'poor' };
        return { score: bmi, unit: 'kg/m²', rating };
      },
    },
  },
  { code: '4.2', name: 'Body Fat Percentage', category: 'komposisi', page: 98 },
  { code: '4.3', name: 'Jackson and Pollock Skinfold Test', category: 'komposisi', page: 102 },
  { code: '4.4', name: 'Yuhasz Skinfold Test', category: 'komposisi', page: 105 },

  // 5 Strength
  { code: '5.1', name: 'Core Muscle Strength and Stability Test', category: 'kekuatan', page: 111 },
  { code: '5.2', name: 'Curl Up Test', category: 'kekuatan', page: 113 },
  { code: '5.3', name: 'Canadian Crunch Test', category: 'kekuatan', page: 115 },
  {
    code: '5.4', name: 'Sit Ups Test (30 detik)', category: 'kekuatan', page: 117,
    calculator: {
      objective: 'Memantau perkembangan otot perut.',
      equipment: ['Permukaan datar', 'Matras', 'Partner untuk memegang kaki'],
      procedure: [
        'Berbaring dengan lutut ditekuk, telapak kaki rata, tangan bersilang di dada.',
        'Bangkit hingga 90° lalu kembali hingga punggung menyentuh lantai.',
        'Catat jumlah sit-up dalam 30 detik.',
      ],
      fields: [{ key: 'reps', label: 'Jumlah sit-up', unit: 'rep', step: 1, min: 0, max: 80 }],
      needsGender: true, higherIsBetter: true,
      normNote: 'Norma nasional usia 16–19 tahun (Davis dkk., 2000).',
      compute: (v, ctx) => (v.reps != null && !Number.isNaN(v.reps) ? { score: v.reps, unit: 'rep', rating: rateHigher(v.reps, byGender(ctx, [30, 26, 20, 17], [25, 21, 15, 9])) } : null),
    },
  },
  { code: '5.5', name: 'Jumps Decathlon', category: 'kekuatan', page: 119 },
  { code: '5.6', name: 'Leg Strength Test', category: 'kekuatan', page: 122 },
  {
    code: '5.7', name: 'Standing Long Jump Test', category: 'kekuatan', page: 124,
    calculator: {
      objective: 'Memantau perkembangan kekuatan elastis tungkai.',
      equipment: ['Bak lompat jauh', 'Meteran 30 m', 'Asisten'],
      procedure: [
        'Berdiri dengan kaki di tepi bak pasir.',
        'Jongkok, condong ke depan, ayun lengan ke belakang, lalu lompat horizontal sejauh mungkin dengan dua kaki.',
        'Ukur dari tepi bak ke titik kontak terdekat. Awalan harus statis.',
      ],
      fields: [{ key: 'jarak', label: 'Jarak lompatan', unit: 'm', step: 0.01, min: 0.5, max: 4 }],
      needsGender: true, higherIsBetter: true,
      normNote: 'Norma dewasa dari buku (pria: >3,0 / 2,7 / 2,5 / 2,3 m; wanita: >2,8 / 2,5 / 2,2 / 1,9 m).',
      compute: (v, ctx) => (v.jarak ? { score: v.jarak, unit: 'm', rating: rateHigher(v.jarak, byGender(ctx, [3.0, 2.7, 2.5, 2.3], [2.8, 2.5, 2.2, 1.9])) } : null),
    },
  },
  { code: '5.8', name: 'Sprint Bound Index Test', category: 'kekuatan', page: 126 },
  {
    code: '5.9', name: 'Sergeant Jump (Vertical Jump)', category: 'kekuatan', page: 128,
    calculator: {
      objective: 'Memantau perkembangan kekuatan elastis tungkai.',
      equipment: ['Dinding', 'Meteran 1 m', 'Kapur', 'Asisten'],
      procedure: [
        'Beri kapur pada ujung jari; berdiri menyamping ke dinding dan raih setinggi mungkin (M1).',
        'Dari posisi statis, lompat setinggi mungkin dan tandai dinding (M2).',
        'Pelatih mengukur jarak M1 ke M2.',
      ],
      fields: [
        { key: 'raih', label: 'Tinggi raihan berdiri (M1)', unit: 'cm', step: 0.5, min: 100, max: 320 },
        { key: 'lompat', label: 'Tinggi raihan lompat (M2)', unit: 'cm', step: 0.5, min: 100, max: 420 },
      ],
      needsGender: true, higherIsBetter: true,
      normNote: 'Skor = M2 − M1. Norma nasional usia 16–19 tahun.',
      compute: (v, ctx) => {
        if (!v.raih || !v.lompat || v.lompat <= v.raih) return null;
        const h = round(v.lompat - v.raih, 1);
        return { score: h, unit: 'cm', rating: rateHigher(h, byGender(ctx, [65, 50, 40, 30], [58, 47, 36, 26])) };
      },
    },
  },
  { code: '5.10', name: 'Chin Up Test', category: 'kekuatan', page: 130 },
  {
    code: '5.11', name: 'Grip Strength Test', category: 'kekuatan', page: 132,
    calculator: {
      objective: 'Memantau perkembangan kekuatan genggaman.',
      equipment: ['Dinamometer genggam'],
      procedure: ['Gunakan dinamometer dengan tangan dominan.', 'Catat nilai maksimum (kg) dari 3 percobaan.'],
      fields: [{ key: 'kg', label: 'Nilai maksimum', unit: 'kg', step: 0.5, min: 0, max: 120 }],
      needsGender: true, higherIsBetter: true,
      normNote: 'Norma nasional usia 16–19 tahun (Davis dkk., 2000).',
      compute: (v, ctx) => (v.kg ? { score: v.kg, unit: 'kg', rating: rateHigher(v.kg, byGender(ctx, [56, 51, 45, 39], [36, 31, 25, 19])) } : null),
    },
  },
  { code: '5.12', name: 'Medicine Ball Javelin Quadrathlon', category: 'kekuatan', page: 134 },
  {
    code: '5.13', name: 'Press-ups Test', category: 'kekuatan', page: 137,
    calculator: {
      objective: 'Menilai daya tahan otot tubuh bagian atas.',
      equipment: ['Permukaan datar', 'Matras', 'Stopwatch', 'Partner'],
      procedure: [
        'Tangan selebar bahu, lengan lurus; turunkan badan hingga siku 90°, lalu dorong kembali.',
        'Kaki tidak dipegang; gerakan terus-menerus tanpa istirahat.',
        'Atlet wanita boleh memakai posisi modifikasi (bertumpu pada lutut).',
        'Catat jumlah press-up penuh.',
      ],
      fields: [{ key: 'reps', label: 'Jumlah press-up', unit: 'rep', step: 1, min: 0, max: 150 }],
      needsGender: true, needsAge: true, higherIsBetter: true,
      normNote: 'Pria: press-up penuh; wanita: press-up modifikasi. Norma berdasarkan usia (Pollock dkk., 1984). Usia < 20 memakai kelompok 20–29.',
      compute: (v, ctx) => {
        if (v.reps == null || Number.isNaN(v.reps)) return null;
        const group = ctx.age < 30 ? 0 : ctx.age < 40 ? 1 : ctx.age < 50 ? 2 : ctx.age < 60 ? 3 : 4;
        const r = rateHigher(v.reps, PUSHUP_TABLE[ctx.gender][group]);
        const labels: Record<string, string> = { 'Sangat Baik': 'Sangat Baik', 'Di Atas Rata-rata': 'Baik', 'Rata-rata': 'Rata-rata', 'Di Bawah Rata-rata': 'Cukup', Kurang: 'Kurang' };
        return { score: v.reps, unit: 'rep', rating: { ...r, label: labels[r.label] } };
      },
    },
  },
  { code: '5.14', name: 'Bench Press Test', category: 'kekuatan', page: 140 },
  { code: '5.15', name: 'Universal Bench Press Test', category: 'kekuatan', page: 143 },
  { code: '5.16', name: 'Metronome Bench Press Test', category: 'kekuatan', page: 144 },
  { code: '5.17', name: 'Overhead Press Test', category: 'kekuatan', page: 146 },
  { code: '5.18', name: 'Leg Press Test', category: 'kekuatan', page: 148 },
  { code: '5.19', name: 'Leg Curl Test', category: 'kekuatan', page: 150 },
  { code: '5.20', name: 'Dynamic Knee Extension Test', category: 'kekuatan', page: 152 },
  { code: '5.21', name: 'Biceps Curl Test', category: 'kekuatan', page: 154 },
  { code: '5.22', name: 'Squats Test', category: 'kekuatan', page: 156 },
  { code: '5.23', name: 'Handgrip Strength Test', category: 'kekuatan', page: 158 },
  { code: '5.24', name: 'Flexed Arm-Hang Test', category: 'kekuatan', page: 159 },
  {
    code: '5.25', name: 'Wall Squat Test', category: 'kekuatan', page: 161,
    calculator: {
      objective: 'Memantau daya tahan kekuatan otot quadriceps.',
      equipment: ['Ruangan hangat & kering', 'Dinding licin', 'Stopwatch', 'Asisten'],
      procedure: [
        'Bersandar ke dinding dan turunkan badan hingga sudut pinggul dan lutut 90°.',
        'Angkat satu kaki 5 cm dari lantai; stopwatch dimulai.',
        'Bertahan selama mungkin; stopwatch berhenti saat kaki menyentuh lantai. Ulangi dengan kaki lain.',
      ],
      fields: [
        { key: 'kanan', label: 'Bertumpu kaki kanan', unit: 'dtk', step: 1, min: 0, max: 600 },
        { key: 'kiri', label: 'Bertumpu kaki kiri', unit: 'dtk', step: 1, min: 0, max: 600, optional: true },
      ],
      needsGender: true, higherIsBetter: true,
      normNote: 'Skor = waktu terbaik dari kedua kaki. Norma nasional usia 16–19 tahun (Arnot & Gaines, 1984).',
      compute: (v, ctx) => {
        const best = Math.max(v.kanan || 0, v.kiri || 0);
        if (!best) return null;
        return { score: best, unit: 'dtk', rating: rateHigher(best, byGender(ctx, [102, 76, 58, 30], [60, 46, 36, 20])) };
      },
    },
  },
  { code: '5.26', name: 'The McCloy Physical Fitness Test', category: 'kekuatan', page: 163 },
  { code: '5.27', name: 'The Quadrathlon', category: 'kekuatan', page: 165 },
  { code: '5.28', name: 'The Wilf Paish Rugby Football Tests', category: 'kekuatan', page: 168 },

  // 6 Speed and Power
  { code: '6.1', name: '10 Stride Test', category: 'kecepatan', page: 172 },
  {
    code: '6.2', name: '30 metre Acceleration Test', category: 'kecepatan', page: 174,
    calculator: {
      objective: 'Memantau kemampuan berakselerasi dari start berdiri/balok start ke kecepatan maksimum.',
      equipment: ['Lintasan dengan bagian 30 m', 'Stopwatch', 'Asisten'],
      procedure: ['Lakukan 3 lari 30 m dengan pemulihan penuh di antaranya.', 'Catat waktu terbaik.'],
      fields: [{ key: 'waktu', label: 'Waktu terbaik', unit: 'dtk', step: 0.01, min: 3, max: 10 }],
      needsGender: true, higherIsBetter: false,
      normNote: 'Norma nasional usia 16–19 tahun (Davis dkk., 2000).',
      compute: (v, ctx) => (v.waktu ? { score: round(v.waktu), unit: 'dtk', rating: rateLower(v.waktu, byGender(ctx, [4.0, 4.2, 4.4, 4.6], [4.5, 4.6, 4.8, 5.0])) } : null),
    },
  },
  { code: '6.3', name: '60 metre Speed Test', category: 'kecepatan', page: 176 },
  { code: '6.4', name: 'Shuttle Run Test', category: 'kecepatan', page: 178 },
  { code: '6.5', name: '150 metre Endurance Test', category: 'kecepatan', page: 180 },
  { code: '6.6', name: '250 metre Endurance Test', category: 'kecepatan', page: 182 },
  { code: '6.7', name: '400 metre Sprint Test', category: 'kecepatan', page: 184 },
  { code: '6.8', name: '300 yard Shuttle Test', category: 'kecepatan', page: 185 },
  { code: '6.9', name: '400 metre Drop Off Test', category: 'kecepatan', page: 186 },
  { code: '6.10', name: 'Margaria-Kalamen Power Test', category: 'kecepatan', page: 188 },
  { code: '6.11', name: '400 metre Control Tests', category: 'kecepatan', page: 190 },
  { code: '6.12', name: '40 metre Sprint Test', category: 'kecepatan', page: 192 },
  { code: '6.13', name: '30 metre Sprint Fatigue – Power Maintenance Test', category: 'kecepatan', page: 193 },
  { code: '6.14', name: 'Concept 2 Rowing Step Test', category: 'kecepatan', page: 195 },
  {
    code: '6.15', name: 'Flying 30 metre Test', category: 'kecepatan', page: 197,
    calculator: {
      objective: 'Memantau perkembangan kecepatan maksimum.',
      equipment: ['Lintasan dengan bagian 60 m', 'Kerucut di titik 30 m', 'Stopwatch', 'Asisten'],
      procedure: [
        'Lakukan 3 × lari 60 m dari start berdiri dengan pemulihan penuh.',
        '30 m pertama untuk mencapai kecepatan maksimum, lalu pertahankan hingga 60 m.',
        'Catat waktu 30 m pertama dan waktu total 60 m.',
      ],
      fields: [
        { key: 't30', label: 'Waktu 30 m pertama', unit: 'dtk', step: 0.01, min: 2, max: 10 },
        { key: 't60', label: 'Waktu total 60 m', unit: 'dtk', step: 0.01, min: 4, max: 15 },
      ],
      needsGender: true, higherIsBetter: false,
      normNote: 'Flying 30 m = waktu 60 m − waktu 30 m pertama. Peringkat dibandingkan tabel atlet kelas dunia (D.A. Chu, 1996).',
      compute: (v, ctx) => {
        if (!v.t30 || !v.t60 || v.t60 <= v.t30) return null;
        const t = round(v.t60 - v.t30);
        return {
          score: t, unit: 'dtk',
          rating: rankWorldClass(t, ctx.gender === 'L' ? 2.5 : 2.9, 0.1),
          extras: [
            { label: 'Prediksi 100 m', value: `${round(4.8793289 + t * 2.2011769 - 0.040363 * t * t)} dtk` },
            { label: 'Prediksi 200 m', value: `${round(8.9693467 + t * 4.787071 - 0.107128 * t * t)} dtk` },
          ],
        };
      },
    },
  },
  { code: '6.16', name: 'Kosmin Test', category: 'kecepatan', page: 199 },
  { code: '6.17', name: 'The LAS (Lactic vs. Speed) Test', category: 'kecepatan', page: 201 },
  { code: '6.18', name: 'PWC-170 Cycle Test', category: 'kecepatan', page: 203 },
  { code: '6.19', name: 'The Wingate Anaerobic 30 cycle Test', category: 'kecepatan', page: 205 },
  { code: '6.20', name: '35 metre Speed Test', category: 'kecepatan', page: 208 },
  { code: '6.21', name: 'Multiple Sprint Test', category: 'kecepatan', page: 210 },

  // 7 Sports Psychology
  { code: '7.1', name: 'Sport Competition Anxiety Test (SCAT)', category: 'psikologi', page: 214 },
  { code: '7.2', name: 'TEOSQ – Task and Ego Orientation in Sport Questionnaire', category: 'psikologi', page: 216 },

  // 8 General Health
  {
    code: '8.1', name: 'Orthostatic Heart Rate Test', category: 'kesehatan', page: 220,
    calculator: {
      objective: 'Memantau kondisi kesehatan dan pemulihan atlet (deteksi overtraining/stres).',
      equipment: ['Stopwatch', 'Kemampuan mengukur denyut nadi'],
      procedure: [
        'Berbaring dan beristirahat minimal 15 menit, lalu ukur denyut nadi (R1).',
        'Berdiri; 15 detik kemudian ukur denyut nadi (R2).',
        'Catat selisih R2 − R1.',
      ],
      fields: [
        { key: 'r1', label: 'Denyut berbaring (R1)', unit: 'bpm', step: 1, min: 30, max: 150 },
        { key: 'r2', label: 'Denyut berdiri (R2)', unit: 'bpm', step: 1, min: 30, max: 200 },
      ],
      higherIsBetter: false,
      normNote: 'Selisih lebih dari 15–20 bpm menandakan atlet kemungkinan belum pulih dari latihan sebelumnya atau sedang stres; pertimbangkan menyesuaikan program latihan.',
      compute: (v) => {
        if (!v.r1 || !v.r2) return null;
        const d = v.r2 - v.r1;
        const rating: Rating = d > 20 ? { label: 'Belum pulih / stres', tone: 'poor' } : d > 15 ? { label: 'Waspada pemulihan', tone: 'low' } : { label: 'Pulih baik', tone: 'good' };
        return { score: d, unit: 'bpm', rating };
      },
    },
  },
  { code: '8.2', name: 'Urine Colour Measurement', category: 'kesehatan', page: 222 },
  {
    code: '8.3', name: 'Waist to Hip Ratio', category: 'kesehatan', page: 224,
    calculator: {
      objective: 'Menilai risiko penyakit jantung koroner dari distribusi lemak tubuh.',
      equipment: ['Pita ukur'],
      procedure: ['Ukur lingkar pinggang dan lingkar pinggul (satuan sama).', 'Rasio = pinggang ÷ pinggul.'],
      fields: [
        { key: 'pinggang', label: 'Lingkar pinggang', unit: 'cm', step: 0.5, min: 40, max: 200 },
        { key: 'pinggul', label: 'Lingkar pinggul', unit: 'cm', step: 0.5, min: 50, max: 200 },
      ],
      needsGender: true, higherIsBetter: false,
      normNote: 'Risiko tinggi penyakit jantung koroner: rasio > 1,0 (pria) dan > 0,85 (wanita).',
      compute: (v, ctx) => {
        if (!v.pinggang || !v.pinggul) return null;
        const r = round(v.pinggang / v.pinggul);
        const limit = ctx.gender === 'L' ? 1.0 : 0.85;
        return { score: r, unit: 'rasio', rating: r > limit ? { label: 'Risiko tinggi', tone: 'poor' } : r > limit - 0.05 ? { label: 'Mendekati ambang risiko', tone: 'mid' } : { label: 'Di bawah ambang risiko', tone: 'good' } };
      },
    },
  },
];

export const CALCULATOR_TESTS = PERFORMANCE_TESTS.filter((t) => t.calculator);

export function findTest(code: string): PerformanceTest | undefined {
  return PERFORMANCE_TESTS.find((t) => t.code === code);
}

export function categoryOf(id: TestCategoryId): TestCategory {
  return TEST_CATEGORIES.find((c) => c.id === id) ?? TEST_CATEGORIES[0];
}

export const RATING_TONE_CLASS: Record<RatingTone, string> = {
  top: 'bg-optimal text-on-optimal',
  good: 'bg-optimal/20 text-light-on-surface dark:text-dark-on-surface ring-1 ring-inset ring-optimal/60',
  mid: 'bg-warning/20 text-light-on-surface dark:text-dark-on-surface ring-1 ring-inset ring-warning/60',
  low: 'bg-warning text-on-warning',
  poor: 'bg-critical text-on-critical',
};
