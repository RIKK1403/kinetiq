export type UserRole = 'pelatih' | 'atlet' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export type AppRoute =
  | 'kesiapan'
  | 'rencana'
  | 'tren'
  | 'tes'
  | 'feedback'
  | 'bantuan'
  | 'buat-tiket'
  | 'detail-tiket'
  | 'profil'
  | 'admin-desk';

export type ReadinessStatus = 'optimal' | 'moderat' | 'berisiko';

export interface Athlete {
  id: string;
  initials: string;
  name: string;
  sport: string;
  readiness: number;
  acwr: number;
  status: ReadinessStatus;
  hrv: string;
  rhr: string;
  lastSession: string;
  pinned?: boolean;
  doms7Days: number[];
  /** true jika atlet sudah check-in hari ini (readiness/HRV/RHR berasal dari hari ini) */
  checkedInToday?: boolean;
  /** true jika atlet sudah punya akun yang tertaut */
  linked?: boolean;
  acwrReductionApplied?: boolean;
}

export type DayKey =
  | 'senin'
  | 'selasa'
  | 'rabu'
  | 'kamis'
  | 'jumat'
  | 'sabtu'
  | 'minggu';

export type IntensityLevel =
  | 'Intensitas Tinggi'
  | 'Intensitas Sedang'
  | 'Intensitas Rendah'
  | 'Pemulihan Penuh';

export interface TrainingSession {
  day: DayKey;
  dayLabel: string;
  shortDay: string;
  dateNumber: string;
  dateLabel: string;
  isToday?: boolean;
  readinessBadge: string;
  readinessType: 'success' | 'warning' | 'projection' | 'rest';
  title: string;
  duration: string;
  icon: string;
  intensity: IntensityLevel;
  hasWarning?: boolean;
  warningMessage?: string;
  adaptationChoice?: 'pending' | 'accepted' | 'kept_original';
  sessionId?: string;
  isEmpty?: boolean;
}

export interface RecoveryCheckItem {
  id: string;
  label: string;
  subtitle: string;
  icon: string;
  checked: boolean;
}

export type TicketCategory =
  | 'Bug'
  | 'Permintaan Fitur'
  | 'Pertanyaan'
  | 'Masalah Akun'
  | 'Sinkronisasi Perangkat';

export type TicketPriority = 'Rendah' | 'Sedang' | 'Tinggi' | 'Kritis';

export type TicketStatus =
  | 'Baru'
  | 'Dalam Antrian'
  | 'Diproses'
  | 'Menunggu Pengguna'
  | 'Selesai';

export interface TicketMessage {
  id: string;
  sender: 'user' | 'agent';
  senderName: string;
  text: string;
  timestamp: string;
  attachment?: {
    name: string;
    type: 'image' | 'document';
  };
}

export interface SupportTicket {
  id: string;
  title: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  createdBy: string;
  createdById?: string;
  assignedTo: string;
  assignedAdminId?: string | null;
  /** ISO waktu aktivitas terakhir (update tiket / pesan terbaru), untuk pengurutan */
  lastActivityIso?: string;
  agentInitials: string;
  createdAt: string;
  updatedAt: string;
  relativeTime: string;
  slaText: string;
  slaBreached?: boolean;
  description: string;
  bugSteps?: string;
  deviceInfo: string;
  telemetryConsent: boolean;
  screenshots?: string[];
  internalNote?: string;
  rating?: number;
  ratingComment?: string;
  isClosed?: boolean;
  messages: TicketMessage[];
}

export interface ProfileState {
  name: string;
  initials: string;
  roleTitle: string;
  handle: string;
  statusLabel: string;
  vo2Max: string;
  restingHr: string;
  baselineHrv: string;
  weeklyDistanceTarget: string;
  sleepDurationTarget: string;
  maxHr: string;
  garminSyncLabel: string;
  garminBattery: string;
  polarStatusLabel: string;
  polarBattery: string;
  preferences: {
    autoAdaptPlan: boolean;
    acwrRiskAlert: boolean;
    shareTelemetryCoach: boolean;
    dailyRecoveryReminder: boolean;
  };
}

export interface TestResult {
  id: string;
  athleteId: string;
  testCode: string;
  testName: string;
  testDate: string;
  inputs: Record<string, number | string>;
  score: number;
  unit: string;
  displayScore?: string | null;
  ratingLabel?: string | null;
  ratingTone?: 'top' | 'good' | 'mid' | 'low' | 'poor' | null;
  notes?: string | null;
  createdAt: string;
}

/** Akun atlet terdaftar yang bisa dipilih pelatih (email disamarkan oleh database). */
export interface AthleteAccountOption {
  userId: string;
  name: string;
  emailMasked: string;
  athleteId: string | null;
  sport: string | null;
  /** jumlah pelatih yang sudah diterima atlet ini */
  coachCount: number;
  /** status relasi dengan pelatih yang sedang masuk */
  myStatus: 'pending' | 'accepted' | null;
}

/** Atlet yang sudah dipilih pelatih tetapi belum menerima permintaan. */
export interface PendingAthlete {
  id: string;
  name: string;
  sport: string;
  requestedAt: string;
}

/** Pelatih milik atlet yang sedang masuk. */
export interface CoachLink {
  coachId: string;
  name: string;
  status: 'pending' | 'accepted';
  createdAt: string;
  acceptedAt: string | null;
}

export type FeedbackCategory = 'umum' | 'latihan' | 'teknik' | 'pemulihan' | 'mental' | 'nutrisi';

export interface FeedbackMessage {
  id: string;
  athleteId: string;
  coachId: string;
  authorId: string;
  category: FeedbackCategory;
  rating: number | null;
  sessionId: string | null;
  body: string;
  readAt: string | null;
  createdAt: string;
}
