import type { DayKey, IntensityLevel, TrainingSession } from '../types';

export const DAY_KEYS: DayKey[] = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'];
const DAY_LABELS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const DAY_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** yyyy-mm-dd menurut zona waktu perangkat (bukan UTC), supaya tanggal tidak mundur sehari. */
export function toLocalISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function mondayOf(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7));
  return copy;
}

export function weekDates(now = new Date()): Date[] {
  const monday = mondayOf(now);
  return DAY_KEYS.map((_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

export function isoWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function todayDayKey(now = new Date()): DayKey {
  return DAY_KEYS[(now.getDay() + 6) % 7];
}

export interface SessionRow {
  id: string;
  athlete_id: string;
  session_date: string;
  day: DayKey;
  title: string;
  duration_min: number;
  icon: string | null;
  intensity: IntensityLevel;
  readiness_pct: number | null;
  has_warning: boolean;
  warning_message: string | null;
  adaptation: 'pending' | 'accepted' | 'kept_original';
  created_at?: string;
}

/** Susun 7 kartu (Senin–Minggu) untuk minggu berjalan dari sesi di database. */
export function buildWeekSchedule(rows: SessionRow[], now = new Date()): TrainingSession[] {
  const todayStr = toLocalISODate(now);
  return weekDates(now).map((date, i) => {
    const dateStr = toLocalISODate(date);
    const session = rows.find((r) => r.session_date === dateStr);
    const isToday = dateStr === todayStr;
    const isPast = dateStr < todayStr;
    const base = {
      day: DAY_KEYS[i],
      dayLabel: DAY_LABELS[i],
      shortDay: DAY_SHORT[i],
      dateNumber: String(date.getDate()),
      dateLabel: `${DAY_LABELS[i]} · ${date.getDate()} ${MONTH_SHORT[date.getMonth()]}`,
      isToday,
    };
    if (!session) {
      return {
        ...base,
        readinessBadge: 'Belum dijadwalkan',
        readinessType: 'rest' as const,
        title: 'Belum ada sesi',
        duration: '—',
        icon: 'event_available',
        intensity: 'Pemulihan Penuh' as IntensityLevel,
        hasWarning: false,
        adaptationChoice: 'pending' as const,
        isEmpty: true,
      };
    }
    return {
      ...base,
      sessionId: session.id,
      readinessBadge: isPast
        ? 'Terjadwal'
        : session.readiness_pct != null
          ? `Kesiapan ${session.readiness_pct}%`
          : isToday
            ? 'Menunggu check-in'
            : 'Proyeksi',
      readinessType: (isPast ? 'success' : isToday ? 'warning' : 'projection') as TrainingSession['readinessType'],
      title: session.title,
      duration: `${session.duration_min} mnt`,
      icon: session.icon ?? 'fitness_center',
      intensity: session.intensity,
      hasWarning: session.has_warning,
      warningMessage: session.warning_message ?? undefined,
      adaptationChoice: session.adaptation,
      isEmpty: false,
    };
  });
}
