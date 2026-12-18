import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { INITIAL_PROFILE } from '../data/initialData';
import type {
  AppRoute,
  Athlete,
  AthleteAccountOption,
  AuthUser,
  CoachLink,
  DayKey,
  FeedbackCategory,
  FeedbackMessage,
  IntensityLevel,
  PendingAthlete,
  ProfileState,
  RecoveryCheckItem,
  SupportTicket,
  TestResult,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  TrainingSession,
  UserRole,
} from '../types';
import { canAccessRoute, ROLE_DEFAULT_ROUTE, ROLE_LABELS } from '../utils/rbac';
import { supabase } from '../lib/supabase';
import { describeDevice, decodeMessageBody, encodeMessageBody, mapTicketRow, slaDueFrom } from '../utils/tickets';
import { buildWeekSchedule, mondayOf, toLocalISODate, type SessionRow } from '../utils/week';

interface CreateTicketInput {
  title: string;
  category: TicketCategory;
  priority: TicketPriority;
  description: string;
  bugSteps?: string;
  screenshots?: string[];
  telemetryConsent: boolean;
}

interface AddTrainingSessionInput {
  day: DayKey;
  title: string;
  duration: string;
  intensity: IntensityLevel;
  icon: string;
}

interface AddAthleteInput {
  name: string;
  sport: string;
  email?: string;
}

export interface SaveTestResultInput {
  athleteId: string;
  testCode: string;
  testName: string;
  testDate: string;
  inputs: Record<string, number | string>;
  score: number;
  unit: string;
  displayScore?: string;
  ratingLabel?: string | null;
  ratingTone?: TestResult['ratingTone'];
  notes?: string;
}

interface DailyCheckInInput {
  readiness: number;
  hrv?: number | null;
  rhr?: number | null;
  doms?: number | null;
}

export interface SendFeedbackInput {
  athleteId: string;
  coachId: string;
  category: FeedbackCategory;
  body: string;
  rating?: number | null;
  sessionId?: string | null;
}

// Fungsi & tabel dari database/multi-coach-feedback.sql
const MULTI_COACH_OBJECTS = [
  'athlete_coaches', 'athlete_feedback', 'list_athlete_accounts', 'add_athletes_from_accounts',
  'remove_athlete_from_team', 'my_coaches', 'respond_coach_request', 'leave_coach', 'mark_feedback_read',
];

function friendlyDbError(message: string): string {
  const m = message.toLowerCase();
  if (MULTI_COACH_OBJECTS.some((name) => m.includes(name))) {
    return 'Fitur ini belum terpasang di database. Jalankan database/multi-coach-feedback.sql di Supabase SQL Editor.';
  }
  if (m.includes('could not find the function') || m.includes('schema cache')) {
    return 'Fitur ini belum terpasang di database. Jalankan database/flow-athletes.sql di Supabase SQL Editor.';
  }
  if (m.includes('failed to fetch')) return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.';
  return message;
}

function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('failed to fetch') || m.includes('networkerror')) return 'Tidak dapat terhubung ke server. Periksa VITE_SUPABASE_URL di Vercel lalu redeploy.';
  if (m.includes('invalid login credentials')) return 'Email atau kata sandi salah.';
  if (m.includes('email not confirmed')) return 'Email belum dikonfirmasi. Buka link konfirmasi di email Anda, atau nonaktifkan Confirm email di Supabase.';
  if (m.includes('rate limit')) return 'Terlalu banyak email terkirim. Tunggu sekitar 1 jam, atau nonaktifkan Confirm email di Supabase.';
  if (m.includes('already registered')) return 'Email ini sudah terdaftar. Silakan masuk.';
  if (m.includes('database error saving new user')) return 'Database menolak pembuatan akun. Jalankan database/fix-login.sql di Supabase SQL Editor.';
  return message;
}

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: 'pelatih' | 'atlet';
}

interface AdminSetupInput {
  username: string;
  password: string;
  name?: string;
}

interface AuthStatusInfo {
  adminConfigured: boolean;
  requiresInitialAdminSetup: boolean;
}

interface KinetiqContextValue {
  // Auth & RBAC
  currentUser: AuthUser | null;
  authToken: string | null;
  authStatus: AuthStatusInfo;
  refreshAuthStatus: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  setupInitialAdmin: (input: AdminSetupInput) => Promise<void>;
  logout: () => Promise<void>;
  canAccess: (targetRoute: AppRoute) => boolean;
  deniedRoute: AppRoute | null;
  clearDeniedRoute: () => void;

  // Routing & Theme
  route: AppRoute;
  navigate: (nextRoute: AppRoute, options?: { ticketId?: string; athleteId?: string }) => void;
  isDark: boolean;
  toggleTheme: () => void;

  // Athletes & Telemetry
  athletes: Athlete[];
  selectedTrendAthleteId: string | null;
  setSelectedTrendAthleteId: (id: string | null) => void;
  acwrValue: number;
  acwrReductionApplied: boolean;
  applyAcwrReduction: () => Promise<void>;
  doms7Days: number[];
  updateDomsDay: (index: number, value: number) => Promise<void>;
  isDataLoading: boolean;
  addAthlete: (input: AddAthleteInput) => Promise<void>;
  removeAthlete: (athleteId: string) => Promise<void>;
  submitDailyCheckIn: (input: DailyCheckInInput) => Promise<void>;

  // Multi-pelatih
  pendingAthletes: PendingAthlete[];
  searchAthleteAccounts: (query: string) => Promise<AthleteAccountOption[]>;
  addAthletesFromAccounts: (userIds: string[], sport: string) => Promise<{ added: number; errors: string[] }>;
  myCoaches: CoachLink[];
  respondCoachRequest: (coachId: string, accept: boolean) => Promise<void>;
  leaveCoach: (coachId: string) => Promise<void>;

  // Feedback pelatih <-> atlet
  feedback: FeedbackMessage[];
  feedbackError: string | null;
  feedbackUnreadCount: number;
  weekSessions: SessionRow[];
  refreshFeedback: () => Promise<void>;
  sendFeedback: (input: SendFeedbackInput) => Promise<void>;
  deleteFeedback: (id: string) => Promise<void>;
  markFeedbackRead: (athleteId: string, coachId: string) => Promise<void>;

  // Training Plan
  schedule: TrainingSession[];
  acceptTodayAdvice: () => Promise<void>;
  keepOriginalSchedule: () => Promise<void>;
  addTrainingSession: (input: AddTrainingSessionInput) => Promise<void>;

  // Performance Tests
  testResults: TestResult[];
  testResultsError: string | null;
  saveTestResult: (input: SaveTestResultInput) => Promise<void>;
  deleteTestResult: (id: string) => Promise<void>;

  // Recovery Checklist
  recoveryChecklist: RecoveryCheckItem[];
  toggleRecoveryItem: (id: string) => Promise<void>;

  // Tickets & Service Desk
  tickets: SupportTicket[];
  selectedTicketId: string;
  setSelectedTicketId: (id: string) => void;
  createTicket: (input: CreateTicketInput) => Promise<SupportTicket>;
  sendTicketReply: (ticketId: string, text: string, attachmentName?: string) => Promise<void>;
  updateTicketMeta: (
    ticketId: string,
    updates: { status?: TicketStatus; priority?: TicketPriority; internalNote?: string; assignedAdminId?: string | null; assignedName?: string | null }
  ) => Promise<void>;
  submitTicketRating: (ticketId: string, rating: number, comment: string) => Promise<void>;
  reopenTicket: (ticketId: string) => Promise<void>;
  refreshTickets: () => Promise<void>;
  listSupportAdmins: () => Promise<{ id: string; name: string }[]>;

  // Profile
  profile: ProfileState;
  syncSensors: () => void;
  updateProfile: (updates: Partial<ProfileState>) => void;
  togglePreference: (key: keyof ProfileState['preferences']) => void;
}

const KinetiqContext = createContext<KinetiqContextValue | null>(null);

function getInitialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'KQ';
}

export function KinetiqProvider({ children }: { children: React.ReactNode }) {
  // Auth token and user live exclusively in React memory (never localStorage/sessionStorage)
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo>({
    adminConfigured: true,
    requiresInitialAdminSetup: false,
  });
  const [deniedRoute, setDeniedRoute] = useState<AppRoute | null>(null);

  const [route, setRoute] = useState<AppRoute>('kesiapan');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kinetiq_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [selectedTrendAthleteId, setSelectedTrendAthleteId] = useState<string | null>(null);
  const [sessionsRaw, setSessionsRaw] = useState<SessionRow[]>([]);
  const [recoveryItems, setRecoveryItems] = useState<{ id: number; label: string; subtitle: string; icon: string }[]>([]);
  const [checkedItemIds, setCheckedItemIds] = useState<number[]>([]);
  const [isDataLoading, setIsDataLoading] = useState(false);
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [testResultsError, setTestResultsError] = useState<string | null>(null);
  const [pendingAthletes, setPendingAthletes] = useState<PendingAthlete[]>([]);
  const [myCoaches, setMyCoaches] = useState<CoachLink[]>([]);
  const [feedback, setFeedback] = useState<FeedbackMessage[]>([]);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  const [selectedTicketId, setSelectedTicketId] = useState<string>('');
  const [profile, setProfile] = useState<ProfileState>(INITIAL_PROFILE);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('kinetiq_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);



  const refreshAuthStatus = async () => {
    // Admin dibuat secara manual oleh pemilik proyek di Supabase; tidak ada setup admin publik.
    setAuthStatus({ adminConfigured: true, requiresInitialAdminSetup: false });
  };

  useEffect(() => {
    void refreshAuthStatus();
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void loadSignedInUser().catch((error) => console.error('Gagal memulihkan sesi KINETIQ:', error));
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setCurrentUser(null);
        setAuthToken(null);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const applyUserSession = (token: string, user: AuthUser) => {
    setAuthToken(token);
    setCurrentUser(user);
    setDeniedRoute(null);

    const roleSubtitle =
      user.role === 'pelatih'
        ? 'Pelatih Kepala Tim'
        : user.role === 'admin'
          ? 'Admin Service Desk'
          : 'Atlet';

    const handleSlug = `@${user.email.split('@')[0].replace(/[^a-z0-9_]/gi, '').toLowerCase()}`;

    setProfile((prev) => ({
      ...prev,
      name: user.name,
      initials: getInitialsFromName(user.name),
      roleTitle: roleSubtitle,
      handle: handleSlug,
      statusLabel: ROLE_LABELS[user.role].toUpperCase(),
    }));

    setSelectedTrendAthleteId(null);

    setRoute(ROLE_DEFAULT_ROUTE[user.role]);
  };

  const loadSignedInUser = async () => {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) throw new Error('Sesi tidak ditemukan. Silakan masuk kembali.');
    // Hanya kolom publik yang diminta; password_salt/password_hash tidak pernah dibaca client.
    const { data, error } = await supabase.from('users')
      .select('id,name,email,role,is_active')
      .eq('id', authUser.id).maybeSingle();
    if (error) throw new Error(friendlyAuthError(error.message));
    let row = data;
    if (!row) {
      // Profil belum ada (trigger belum terpasang / akun dibuat manual): minta database membuatnya.
      const { error: rpcError } = await supabase.rpc('ensure_my_profile');
      if (rpcError) console.warn('ensure_my_profile gagal:', rpcError.message);
      const retry = await supabase.from('users')
        .select('id,name,email,role,is_active')
        .eq('id', authUser.id).maybeSingle();
      row = retry.data;
    }
    if (!row) {
      await supabase.auth.signOut();
      throw new Error('Profil akun belum terbentuk di database. Jalankan database/fix-login.sql di Supabase SQL Editor, lalu coba masuk lagi.');
    }
    if (!row.is_active) {
      await supabase.auth.signOut();
      throw new Error('Akun ini dinonaktifkan. Hubungi admin KINETIQ.');
    }
    const user: AuthUser = { id: row.id, name: row.name, email: row.email, role: row.role };
    const { data: sessionData } = await supabase.auth.getSession();
    applyUserSession(sessionData.session?.access_token ?? '', user);
    await loadUserData(user.id, user.role);
  };

  const loadAthleteData = async (userId: string, role: UserRole, keepSelection = false) => {
    const today = new Date();
    const todayStr = toLocalISODate(today);
    const since = new Date(today);
    since.setDate(since.getDate() - 27);
    const monday = mondayOf(today);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    type AthleteRow = { id: string; user_id: string | null; coach_id: string | null; name: string; sport: string; pinned: boolean; created_at: string };
    const athleteCols = 'id,user_id,coach_id,name,sport,pinned,created_at';
    let rows: AthleteRow[] = [];
    if (role === 'pelatih' || role === 'admin') {
      // Satu atlet bisa punya banyak pelatih: daftar tim diambil dari tabel relasi athlete_coaches.
      const links = await supabase.from('athlete_coaches')
        .select(`status,created_at,athletes(${athleteCols})`).eq('coach_id', userId);
      if (links.error) {
        // database/multi-coach-feedback.sql belum dijalankan: pakai skema lama (satu pelatih per atlet).
        const legacy = await supabase.from('athletes').select(athleteCols).eq('coach_id', userId).order('created_at');
        if (legacy.error) {
          console.error('Gagal memuat atlet:', legacy.error.message);
          return;
        }
        rows = (legacy.data ?? []) as AthleteRow[];
        setPendingAthletes([]);
      } else {
        const linkRows = (links.data ?? []) as unknown as { status: string; created_at: string; athletes: AthleteRow | AthleteRow[] | null }[];
        const withAthlete = linkRows
          .map((l) => ({ ...l, athlete: Array.isArray(l.athletes) ? l.athletes[0] : l.athletes }))
          .filter((l): l is typeof l & { athlete: AthleteRow } => Boolean(l.athlete));
        rows = withAthlete.filter((l) => l.status === 'accepted').map((l) => l.athlete)
          .sort((a, b) => a.created_at.localeCompare(b.created_at));
        setPendingAthletes(withAthlete.filter((l) => l.status === 'pending')
          .map((l) => ({ id: l.athlete.id, name: l.athlete.name, sport: l.athlete.sport, requestedAt: l.created_at }))
          .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)));
      }
    } else {
      const { data, error } = await supabase.from('athletes').select(athleteCols).eq('user_id', userId);
      if (error) {
        console.error('Gagal memuat atlet:', error.message);
        return;
      }
      rows = (data ?? []) as AthleteRow[];
      void loadMyCoaches();
    }
    if (!rows.length) {
      setAthletes([]);
      setSessionsRaw([]);
      setTestResults([]);
      setSelectedTrendAthleteId(null);
      return;
    }

    const ids = rows.map((a) => a.id);
    void loadTestResults(ids);
    const [{ data: metrics }, { data: sessions }] = await Promise.all([
      supabase.from('athlete_daily_metrics').select('*').in('athlete_id', ids)
        .gte('metric_date', toLocalISODate(since)).order('metric_date', { ascending: false }),
      supabase.from('training_sessions').select('*').in('athlete_id', ids)
        .gte('session_date', toLocalISODate(monday)).lte('session_date', toLocalISODate(sunday)).order('session_date'),
    ]);

    setAthletes(rows.map((a) => {
      const mine = (metrics ?? []).filter((m) => m.athlete_id === a.id);
      const latest = mine[0];
      const doms7 = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(today);
        d.setDate(d.getDate() - (6 - i));
        return mine.find((m) => m.metric_date === toLocalISODate(d))?.doms_level ?? 0;
      });
      const checkedInToday = latest?.metric_date === todayStr;
      return {
        id: a.id,
        initials: getInitialsFromName(a.name),
        name: a.name,
        sport: a.sport,
        readiness: latest?.readiness ?? 0,
        acwr: Number(latest?.acwr ?? 1),
        status: (latest?.status ?? 'moderat') as Athlete['status'],
        hrv: latest?.hrv_ms != null ? `${latest.hrv_ms} ms` : '—',
        rhr: latest?.rhr_bpm != null ? `${latest.rhr_bpm} bpm` : '—',
        lastSession: latest?.last_session ?? 'Belum ada sesi',
        pinned: a.pinned,
        doms7Days: doms7,
        checkedInToday,
        linked: a.user_id != null,
        acwrReductionApplied: checkedInToday && Boolean(latest?.acwr_reduction_applied),
      };
    }));
    setSessionsRaw((sessions ?? []) as SessionRow[]);
    setSelectedTrendAthleteId((prev) => (keepSelection && prev && rows.some((r) => r.id === prev) ? prev : rows[0].id));
  };

  const loadTestResults = async (athleteIds: string[]) => {
    const { data, error } = await supabase.from('performance_test_results')
      .select('id,athlete_id,test_code,test_name,test_date,inputs,score,unit,display_score,rating_label,rating_tone,notes,created_at')
      .in('athlete_id', athleteIds)
      .order('test_date', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) {
      const m = error.message.toLowerCase();
      setTestResultsError(m.includes('does not exist') || m.includes('schema cache') || m.includes('could not find')
        ? 'Tabel hasil tes belum ada. Jalankan database/performance-tests.sql di Supabase SQL Editor.'
        : friendlyDbError(error.message));
      setTestResults([]);
      return;
    }
    setTestResultsError(null);
    setTestResults((data ?? []).map((r) => ({
      id: r.id, athleteId: r.athlete_id, testCode: r.test_code, testName: r.test_name, testDate: r.test_date,
      inputs: (r.inputs ?? {}) as TestResult['inputs'], score: Number(r.score), unit: r.unit,
      displayScore: r.display_score, ratingLabel: r.rating_label, ratingTone: r.rating_tone, notes: r.notes, createdAt: r.created_at,
    })));
  };

  const saveTestResult = async (input: SaveTestResultInput) => {
    if (!currentUser) throw new Error('Silakan masuk kembali.');
    const { error } = await supabase.from('performance_test_results').insert({
      athlete_id: input.athleteId, test_code: input.testCode, test_name: input.testName, test_date: input.testDate,
      inputs: input.inputs, score: input.score, unit: input.unit, display_score: input.displayScore ?? null,
      rating_label: input.ratingLabel ?? null, rating_tone: input.ratingTone ?? null,
      notes: input.notes?.trim() || null, recorded_by: currentUser.id,
    });
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes('does not exist') || m.includes('schema cache')) {
        throw new Error('Tabel hasil tes belum ada. Jalankan database/performance-tests.sql di Supabase SQL Editor.');
      }
      throw new Error(friendlyDbError(error.message));
    }
    await loadTestResults(athletes.map((a) => a.id));
  };

  const deleteTestResult = async (id: string) => {
    const { error } = await supabase.from('performance_test_results').delete().eq('id', id);
    if (error) throw new Error(friendlyDbError(error.message));
    setTestResults((prev) => prev.filter((r) => r.id !== id));
  };

  const loadUserData = async (userId: string, role: UserRole) => {
    // Hapus data lama dari memori; tampilan setelah login hanya berisi data yang diizinkan RLS.
    setIsDataLoading(true);
    setAthletes([]); setSessionsRaw([]); setTestResults([]); setTestResultsError(null); setRecoveryItems([]); setCheckedItemIds([]); setTickets([]); setSelectedTrendAthleteId(null);
    setPendingAthletes([]); setMyCoaches([]); setFeedback([]); setFeedbackError(null);
    setProfile((prev) => ({ ...prev, vo2Max: '—', restingHr: '—', baselineHrv: '—', weeklyDistanceTarget: '—', sleepDurationTarget: '—', maxHr: '—', garminSyncLabel: 'Belum terhubung', garminBattery: '—', polarStatusLabel: 'Belum terhubung', polarBattery: '—' }));
    try {
      await loadAthleteData(userId, role);
      const { data: items } = await supabase.from('recovery_items').select('id,label,subtitle,icon').order('id');
      if (items?.length) {
        setRecoveryItems(items.map((item) => ({ id: item.id, label: item.label, subtitle: item.subtitle ?? '', icon: item.icon ?? '' })));
      }
    } finally {
      setIsDataLoading(false);
    }
    const { data: profileRow } = await supabase.from('profiles').select('role_title,handle,status_label,vo2_max,resting_hr,baseline_hrv,weekly_distance_target,sleep_duration_target,max_hr').eq('user_id', userId).maybeSingle();
    if (profileRow) setProfile((prev) => ({ ...prev, roleTitle: profileRow.role_title ?? prev.roleTitle, handle: profileRow.handle ?? prev.handle,
      statusLabel: profileRow.status_label ?? prev.statusLabel, vo2Max: String(profileRow.vo2_max ?? prev.vo2Max), restingHr: String(profileRow.resting_hr ?? prev.restingHr),
      baselineHrv: String(profileRow.baseline_hrv ?? prev.baselineHrv), weeklyDistanceTarget: String(profileRow.weekly_distance_target ?? prev.weeklyDistanceTarget),
      sleepDurationTarget: String(profileRow.sleep_duration_target ?? prev.sleepDurationTarget), maxHr: String(profileRow.max_hr ?? prev.maxHr) }));
    const { data: preferenceRow } = await supabase.from('user_preferences').select('auto_adapt_plan,acwr_risk_alert,share_telemetry_coach,daily_recovery_reminder').eq('user_id', userId).maybeSingle();
    if (preferenceRow) setProfile((prev) => ({ ...prev, preferences: { autoAdaptPlan: preferenceRow.auto_adapt_plan, acwrRiskAlert: preferenceRow.acwr_risk_alert, shareTelemetryCoach: preferenceRow.share_telemetry_coach, dailyRecoveryReminder: preferenceRow.daily_recovery_reminder } }));
    await fetchTickets({ id: userId, role } as AuthUser);
    if (role !== 'admin') await loadFeedback();
  };

  const login = async (identifier: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: identifier.trim().toLowerCase(), password });
    if (error) throw new Error(friendlyAuthError(error.message));
    await loadSignedInUser();
  };

  const register = async (input: RegisterInput) => {
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        data: { name: input.name.trim(), role: input.role },
        // Link di email konfirmasi kembali ke alamat situs ini (Vercel atau localhost), bukan localhost tetap.
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) throw new Error(friendlyAuthError(error.message));
    if (!data.session) throw new Error('Pendaftaran berhasil. Verifikasi email terlebih dahulu, lalu masuk.');
    await loadSignedInUser();
    await refreshAuthStatus();
  };

  const setupInitialAdmin = async (_input: AdminSetupInput) => {
    throw new Error('Buat akun admin melalui Supabase Auth dan tetapkan role admin melalui SQL Editor yang hanya dapat diakses pengelola proyek.');
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setAuthToken(null); setCurrentUser(null); setDeniedRoute(null);
  };

  const canAccess = (targetRoute: AppRoute) => {
    if (!currentUser) return false;
    return canAccessRoute(currentUser.role, targetRoute);
  };

  const clearDeniedRoute = () => setDeniedRoute(null);

  const toggleTheme = () => setIsDark((prev) => !prev);

  const navigate = (
    nextRoute: AppRoute,
    options?: { ticketId?: string; athleteId?: string }
  ) => {
    if (currentUser && !canAccessRoute(currentUser.role, nextRoute)) {
      setDeniedRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setDeniedRoute(null);
    if (options?.ticketId) {
      setSelectedTicketId(options.ticketId);
    }
    if (options?.athleteId !== undefined && currentUser?.role !== 'atlet') {
      setSelectedTrendAthleteId(options.athleteId);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectedAthlete = athletes.find((a) => a.id === selectedTrendAthleteId) ?? null;
  const baseAcwr = selectedAthlete ? selectedAthlete.acwr : 1;
  const acwrReductionApplied = selectedAthlete?.acwrReductionApplied ?? false;
  const acwrValue = acwrReductionApplied
    ? Number(Math.max(0.88, baseAcwr - 0.16).toFixed(2))
    : baseAcwr;
  const activeDoms = selectedAthlete ? selectedAthlete.doms7Days : [0, 0, 0, 0, 0, 0, 0];

  // Rencana minggu ini untuk atlet yang sedang dipilih, dihitung dari sesi di database.
  const schedule = useMemo(
    () => buildWeekSchedule(sessionsRaw.filter((s) => s.athlete_id === selectedTrendAthleteId)),
    [sessionsRaw, selectedTrendAthleteId]
  );

  const recoveryChecklist: RecoveryCheckItem[] = useMemo(
    () => recoveryItems.map((item) => ({
      id: String(item.id), label: item.label, subtitle: item.subtitle, icon: item.icon,
      checked: checkedItemIds.includes(item.id),
    })),
    [recoveryItems, checkedItemIds]
  );

  // Checklist pemulihan hari ini mengikuti atlet yang dipilih.
  useEffect(() => {
    if (!selectedTrendAthleteId) { setCheckedItemIds([]); return; }
    let cancelled = false;
    void supabase.from('recovery_checks').select('item_id,checked')
      .eq('athlete_id', selectedTrendAthleteId).eq('check_date', toLocalISODate(new Date()))
      .then(({ data }) => {
        if (!cancelled) setCheckedItemIds((data ?? []).filter((c) => c.checked).map((c) => c.item_id));
      });
    return () => { cancelled = true; };
  }, [selectedTrendAthleteId]);

  const reloadAthletes = async () => {
    if (!currentUser) return;
    await loadAthleteData(currentUser.id, currentUser.role, true);
  };

  const addAthlete = async (input: AddAthleteInput) => {
    if (!currentUser) throw new Error('Silakan masuk kembali.');
    const { error } = await supabase.rpc('add_athlete', {
      p_name: input.name.trim(),
      p_sport: input.sport.trim(),
      p_email: input.email?.trim() || null,
    });
    if (error) throw new Error(friendlyDbError(error.message));
    await reloadAthletes();
  };

  const removeAthlete = async (athleteId: string) => {
    // Hanya hubungan pelatih ini dengan atlet yang dihapus; atlet berakun tetap menyimpan datanya.
    let { error } = await supabase.rpc('remove_athlete_from_team', { p_athlete: athleteId });
    if (error && error.message.toLowerCase().includes('could not find the function')) {
      ({ error } = await supabase.from('athletes').delete().eq('id', athleteId)); // skema lama
    }
    if (error) throw new Error(friendlyDbError(error.message));
    if (selectedTrendAthleteId === athleteId) setSelectedTrendAthleteId(null);
    await reloadAthletes();
  };

  const submitDailyCheckIn = async (input: DailyCheckInInput) => {
    const { error } = await supabase.rpc('log_daily_checkin', {
      p_readiness: Math.round(input.readiness),
      p_hrv: input.hrv ?? null,
      p_rhr: input.rhr ?? null,
      p_doms: input.doms ?? null,
      p_date: toLocalISODate(new Date()),
    });
    if (error) throw new Error(friendlyDbError(error.message));
    await reloadAthletes();
  };

  // ---------------------------------------------------------------
  // Multi-pelatih: pelatih memilih akun atlet, atlet menerima/menolak pelatih
  // ---------------------------------------------------------------
  const searchAthleteAccounts = async (query: string): Promise<AthleteAccountOption[]> => {
    const { data, error } = await supabase.rpc('list_athlete_accounts', { p_query: query.trim() || null });
    if (error) throw new Error(friendlyDbError(error.message));
    return ((data ?? []) as any[]).map((r) => ({
      userId: r.user_id, name: r.name, emailMasked: r.email_masked, athleteId: r.athlete_id,
      sport: r.sport, coachCount: r.coach_count ?? 0, myStatus: r.my_status ?? null,
    }));
  };

  const addAthletesFromAccounts = async (userIds: string[], sport: string) => {
    if (!userIds.length) throw new Error('Pilih minimal satu atlet.');
    const { data, error } = await supabase.rpc('add_athletes_from_accounts', {
      p_users: userIds, p_sport: sport.trim() || null,
    });
    if (error) throw new Error(friendlyDbError(error.message));
    const row = (Array.isArray(data) ? data[0] : data) as { added?: number; errors?: string[] } | null;
    await reloadAthletes();
    return { added: row?.added ?? 0, errors: row?.errors ?? [] };
  };

  const loadMyCoaches = async () => {
    const { data, error } = await supabase.rpc('my_coaches');
    if (error) {
      console.warn('Daftar pelatih belum tersedia:', error.message);
      setMyCoaches([]);
      return;
    }
    setMyCoaches(((data ?? []) as any[]).map((r) => ({
      coachId: r.coach_id, name: r.name, status: r.status, createdAt: r.created_at, acceptedAt: r.accepted_at,
    })));
  };

  const respondCoachRequest = async (coachId: string, accept: boolean) => {
    const { error } = await supabase.rpc('respond_coach_request', { p_coach: coachId, p_accept: accept });
    if (error) throw new Error(friendlyDbError(error.message));
    await Promise.all([loadMyCoaches(), loadFeedback()]);
  };

  const leaveCoach = async (coachId: string) => {
    const { error } = await supabase.rpc('leave_coach', { p_coach: coachId });
    if (error) throw new Error(friendlyDbError(error.message));
    await Promise.all([loadMyCoaches(), loadFeedback()]);
  };

  // ---------------------------------------------------------------
  // Feedback pelatih <-> atlet
  // ---------------------------------------------------------------
  const loadFeedback = async () => {
    const { data, error } = await supabase.from('athlete_feedback')
      .select('id,athlete_id,coach_id,author_id,category,rating,session_id,body,read_at,created_at')
      .order('created_at', { ascending: true })
      .limit(1000);
    if (error) {
      const m = error.message.toLowerCase();
      setFeedbackError(m.includes('does not exist') || m.includes('schema cache') || m.includes('could not find')
        ? 'Tabel feedback belum ada. Jalankan database/multi-coach-feedback.sql di Supabase SQL Editor.'
        : friendlyDbError(error.message));
      return;
    }
    setFeedbackError(null);
    setFeedback(((data ?? []) as any[]).map((r) => ({
      id: r.id, athleteId: r.athlete_id, coachId: r.coach_id, authorId: r.author_id, category: r.category,
      rating: r.rating, sessionId: r.session_id, body: r.body, readAt: r.read_at, createdAt: r.created_at,
    })));
  };

  const refreshFeedback = async () => {
    if (!currentUser || currentUser.role === 'admin') return;
    await Promise.all([loadFeedback(), currentUser.role === 'atlet' ? loadMyCoaches() : Promise.resolve()]);
  };

  const sendFeedback = async (input: SendFeedbackInput) => {
    if (!currentUser) throw new Error('Silakan masuk kembali.');
    const body = input.body.trim();
    if (!body) throw new Error('Tulis isi feedback terlebih dahulu.');
    if (body.length > 2000) throw new Error('Feedback maksimal 2000 karakter.');
    const { error } = await supabase.from('athlete_feedback').insert({
      athlete_id: input.athleteId, coach_id: input.coachId, author_id: currentUser.id,
      category: input.category, body, rating: input.rating ?? null, session_id: input.sessionId ?? null,
    });
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes('row-level security')) {
        throw new Error('Feedback hanya bisa dikirim antara atlet dan pelatih yang sudah saling terhubung.');
      }
      throw new Error(friendlyDbError(error.message));
    }
    await loadFeedback();
  };

  const deleteFeedback = async (id: string) => {
    const { error } = await supabase.from('athlete_feedback').delete().eq('id', id);
    if (error) throw new Error(friendlyDbError(error.message));
    setFeedback((prev) => prev.filter((f) => f.id !== id));
  };

  const markFeedbackRead = async (athleteId: string, coachId: string) => {
    if (!currentUser) return;
    const hasUnread = feedback.some((f) => f.athleteId === athleteId && f.coachId === coachId
      && f.authorId !== currentUser.id && !f.readAt);
    if (!hasUnread) return;
    const now = new Date().toISOString();
    setFeedback((prev) => prev.map((f) => (f.athleteId === athleteId && f.coachId === coachId
      && f.authorId !== currentUser.id && !f.readAt ? { ...f, readAt: now } : f)));
    const { error } = await supabase.rpc('mark_feedback_read', { p_athlete: athleteId, p_coach: coachId });
    if (error) console.warn('Status baca feedback tidak tersimpan:', error.message);
  };

  const feedbackUnreadCount = currentUser
    ? feedback.filter((f) => f.authorId !== currentUser.id && !f.readAt).length
    : 0;

  // Feedback & permintaan pelatih diperbarui otomatis (realtime + polling cadangan).
  useEffect(() => {
    if (!currentUser || currentUser.role === 'admin') return;
    const user = currentUser;
    let pending = false;
    const tick = () => {
      if (pending || document.hidden) return;
      pending = true;
      void loadFeedback().finally(() => { pending = false; });
    };
    const onLinksChanged = () => {
      if (user.role === 'atlet') void loadMyCoaches();
      else void loadAthleteData(user.id, user.role, true);
      tick();
    };
    const channel = supabase
      .channel(`feedback-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'athlete_feedback' }, tick)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'athlete_coaches' }, onLinksChanged)
      .subscribe();
    const onFeedbackRoute = route === 'feedback';
    if (onFeedbackRoute) onLinksChanged();
    const timer = window.setInterval(tick, onFeedbackRoute ? 10000 : 60000);
    return () => {
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.role, route === 'feedback']);

  const applyAcwrReduction = async () => {
    if (!selectedAthlete) return;
    const { data, error } = await supabase.from('athlete_daily_metrics')
      .update({ acwr_reduction_applied: true })
      .eq('athlete_id', selectedAthlete.id).eq('metric_date', toLocalISODate(new Date()))
      .select('athlete_id');
    if (error || !data?.length) return;
    setAthletes((prev) => prev.map((a) => (a.id === selectedAthlete.id ? { ...a, acwrReductionApplied: true } : a)));
  };

  const updateDomsDay = async (index: number, value: number) => {
    if (!selectedAthlete) return;
    const athleteId = selectedAthlete.id;
    const previous = selectedAthlete.doms7Days[index];
    const setValue = (v: number) => setAthletes((prev) => prev.map((a) => (
      a.id === athleteId ? { ...a, doms7Days: a.doms7Days.map((x, i) => (i === index ? v : x)) } : a
    )));
    setValue(value);
    const d = new Date();
    d.setDate(d.getDate() - (6 - index));
    const { data, error } = await supabase.from('athlete_daily_metrics').update({ doms_level: value })
      .eq('athlete_id', athleteId).eq('metric_date', toLocalISODate(d)).select('athlete_id');
    if (error || !data?.length) setValue(previous); // hanya hari yang punya check-in yang bisa diubah
  };

  const respondToday = async (choice: 'accepted' | 'kept_original') => {
    const todayStr = toLocalISODate(new Date());
    const session = sessionsRaw.find((r) => r.athlete_id === selectedTrendAthleteId && r.session_date === todayStr);
    if (!session) return;
    const { error } = await supabase.rpc('respond_session_adaptation', { p_session: session.id, p_choice: choice });
    if (error) { console.error('Gagal menyimpan pilihan adaptasi:', error.message); return; }
    await reloadAthletes();
  };
  const acceptTodayAdvice = () => respondToday('accepted');
  const keepOriginalSchedule = () => respondToday('kept_original');

  const addTrainingSession = async (input: AddTrainingSessionInput) => {
    if (!currentUser || (currentUser.role !== 'pelatih' && currentUser.role !== 'admin')) {
      throw new Error('Hanya pelatih yang dapat menjadwalkan sesi.');
    }
    if (!selectedTrendAthleteId) throw new Error('Pilih atlet terlebih dahulu.');
    const weekdayIndex: Record<DayKey, number> = { senin: 0, selasa: 1, rabu: 2, kamis: 3, jumat: 4, sabtu: 5, minggu: 6 };
    const date = mondayOf(new Date());
    date.setDate(date.getDate() + weekdayIndex[input.day]);
    const sessionDate = toLocalISODate(date);
    const duration = Math.min(600, Math.max(1, Number.parseInt(input.duration, 10) || 30));
    const existing = sessionsRaw.find((r) => r.athlete_id === selectedTrendAthleteId && r.session_date === sessionDate);
    const fields = { title: input.title, duration_min: duration, icon: input.icon, intensity: input.intensity };
    const { error } = existing
      ? await supabase.from('training_sessions')
          .update({ ...fields, adaptation: 'pending', has_warning: false, warning_message: null }).eq('id', existing.id)
      : await supabase.from('training_sessions').insert({
          ...fields, athlete_id: selectedTrendAthleteId, session_date: sessionDate, day: input.day, created_by: currentUser.id,
        });
    if (error) throw new Error(friendlyDbError(error.message));
    await reloadAthletes();
  };

  const toggleRecoveryItem = async (id: string) => {
    if (!selectedAthlete || currentUser?.role !== 'atlet') return;
    const itemId = Number(id);
    const next = !checkedItemIds.includes(itemId);
    setCheckedItemIds((prev) => (next ? [...prev, itemId] : prev.filter((x) => x !== itemId)));
    const { error } = await supabase.from('recovery_checks').upsert({
      athlete_id: selectedAthlete.id, item_id: itemId, check_date: toLocalISODate(new Date()), checked: next,
    });
    if (error) setCheckedItemIds((prev) => (next ? prev.filter((x) => x !== itemId) : [...prev, itemId]));
  };

  // ---------------------------------------------------------------
  // Tiket & chat Pusat Bantuan
  // ---------------------------------------------------------------
  const fetchTickets = async (user: AuthUser) => {
    const base = 'id,title,category,priority,status,created_by,description,bug_steps,device_info,telemetry_consent,internal_note,sla_due_at,sla_breached,rating,rating_comment,is_closed,created_at,updated_at';
    const msgs = 'ticket_messages(id,sender,sender_user_id,body,created_at)';
    const run = (cols: string) => {
      let q = supabase.from('tickets').select(cols).order('created_at', { ascending: false });
      if (user.role !== 'admin') q = q.eq('created_by', user.id);
      return q;
    };
    // Kolom penugasan & nama pelapor butuh database/support-desk.sql; jika belum dijalankan, pakai kolom dasar.
    let res = await run(`${base},assigned_admin_id,assigned_name,creator:users!tickets_created_by_fkey(name),${msgs}`);
    if (res.error) res = await run(`${base},creator:users!tickets_created_by_fkey(name),${msgs}`);
    if (res.error) res = await run(`${base},${msgs}`);
    if (res.error) {
      console.error('Gagal memuat tiket:', res.error.message);
      return;
    }
    setTickets(((res.data ?? []) as any[]).map((row) => mapTicketRow(row, user.id)));
  };

  const refreshTickets = async () => {
    if (currentUser) await fetchTickets(currentUser);
  };

  // Chat diperbarui otomatis: realtime (bila diaktifkan di support-desk.sql) + polling sebagai cadangan.
  const supportRoutes: AppRoute[] = ['bantuan', 'detail-tiket', 'admin-desk', 'buat-tiket'];
  const onSupportRoute = supportRoutes.includes(route);
  useEffect(() => {
    if (!currentUser) return;
    let timer: number | undefined;
    let pending = false;
    const tick = () => {
      if (pending || document.hidden) return;
      pending = true;
      void fetchTickets(currentUser).finally(() => { pending = false; });
    };
    const channel = supabase
      .channel(`tickets-${currentUser.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ticket_messages' }, tick)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tickets' }, tick)
      .subscribe();
    const interval = onSupportRoute ? (route === 'detail-tiket' || route === 'admin-desk' ? 5000 : 15000) : 60000;
    if (onSupportRoute) tick();
    timer = window.setInterval(tick, interval);
    const onFocus = () => tick();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.role, route]);

  const ticketDbError = (message: string) => {
    const m = message.toLowerCase();
    if (m.includes('row-level security') || m.includes('permission denied')) {
      return 'Database menolak aksi ini (izin RLS). Jalankan database/support-desk.sql di Supabase SQL Editor.';
    }
    if (m.includes('assigned_admin_id') || m.includes('assigned_name')) {
      return 'Kolom penugasan belum ada. Jalankan database/support-desk.sql di Supabase SQL Editor.';
    }
    return friendlyDbError(message);
  };

  const createTicket = async (input: CreateTicketInput): Promise<SupportTicket> => {
    if (!currentUser) throw new Error('Silakan masuk kembali sebelum membuat tiket.');
    const { data, error } = await supabase.from('tickets').insert({
      title: input.title, category: input.category, priority: input.priority,
      created_by: currentUser.id, description: input.description, bug_steps: input.bugSteps ?? null,
      device_info: describeDevice(), telemetry_consent: input.telemetryConsent,
      sla_due_at: slaDueFrom(input.priority),
    }).select('id').single();
    if (error || !data) throw new Error(ticketDbError(error?.message ?? 'Tiket gagal disimpan.'));
    const attachmentNote = input.screenshots?.length ? input.screenshots.join(', ') : undefined;
    const { error: msgError } = await supabase.from('ticket_messages').insert({
      ticket_id: data.id, sender: 'user', sender_user_id: currentUser.id,
      body: encodeMessageBody(input.description, attachmentNote),
    });
    if (msgError) console.warn('Pesan awal tiket gagal disimpan:', msgError.message);
    await fetchTickets(currentUser);
    setSelectedTicketId(data.id);
    const now = new Date().toISOString();
    return mapTicketRow({
      id: data.id, title: input.title, category: input.category, priority: input.priority, status: 'Baru',
      created_by: currentUser.id, description: input.description, bug_steps: input.bugSteps ?? null, device_info: null,
      telemetry_consent: input.telemetryConsent, internal_note: null, sla_due_at: slaDueFrom(input.priority), sla_breached: false,
      rating: null, rating_comment: null, is_closed: false, created_at: now, updated_at: now,
    }, currentUser.id);
  };

  const sendTicketReply = async (ticketId: string, text: string, attachmentName?: string) => {
    if (!currentUser) throw new Error('Silakan masuk kembali.');
    const trimmed = text.trim();
    if (!trimmed && !attachmentName) return;
    const ticket = tickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error('Tiket tidak ditemukan.');
    if (ticket.isClosed) throw new Error('Tiket sudah ditutup. Buka kembali tiket untuk membalas.');
    const sender: 'user' | 'agent' = currentUser.role === 'admin' ? 'agent' : 'user';
    const body = encodeMessageBody(trimmed || '(lampiran)', attachmentName);

    // Tampilkan langsung (optimistis), lalu sinkronkan dengan database.
    const tempId = `tmp-${Date.now()}`;
    const decoded = decodeMessageBody(body);
    setTickets((prev) => prev.map((t) => (t.id !== ticketId ? t : {
      ...t, relativeTime: 'Baru saja',
      messages: [...t.messages, { id: tempId, sender, senderName: 'Anda', text: decoded.text, attachment: decoded.attachment, timestamp: 'Mengirim…' }],
    })));

    const { error } = await supabase.from('ticket_messages').insert({ ticket_id: ticketId, sender, sender_user_id: currentUser.id, body });
    if (error) {
      setTickets((prev) => prev.map((t) => (t.id !== ticketId ? t : { ...t, messages: t.messages.filter((m) => m.id !== tempId) })));
      throw new Error(ticketDbError(error.message));
    }

    // Alur status: admin membalas -> menunggu pengguna; pengguna membalas -> diproses kembali.
    const nextStatus =
      sender === 'agent' && ['Baru', 'Dalam Antrian', 'Diproses'].includes(ticket.status) ? 'Menunggu Pengguna'
        : sender === 'user' && ticket.status === 'Menunggu Pengguna' ? 'Diproses'
          : ticket.status;
    if (nextStatus !== ticket.status) {
      const { error: stErr } = await supabase.from('tickets').update({ status: nextStatus, updated_at: new Date().toISOString() }).eq('id', ticketId);
      if (stErr) console.warn('Status tiket tidak diperbarui:', stErr.message);
      else if (sender === 'agent') {
        await supabase.from('ticket_history').insert({ ticket_id: ticketId, changed_by: currentUser.id, field: 'status', old_value: ticket.status, new_value: nextStatus });
      }
    }
    await fetchTickets(currentUser);
  };

  const updateTicketMeta = async (
    ticketId: string,
    updates: { status?: TicketStatus; priority?: TicketPriority; internalNote?: string; assignedAdminId?: string | null; assignedName?: string | null }
  ) => {
    if (!currentUser) throw new Error('Silakan masuk kembali.');
    const ticket = tickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error('Tiket tidak ditemukan.');
    const isAdmin = currentUser.role === 'admin';
    const db: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (updates.status) {
      db.status = updates.status;
      if (updates.status === 'Selesai') db.closed_at = new Date().toISOString();
      else { db.is_closed = false; db.closed_at = null; }
    }
    if (updates.priority) {
      db.priority = updates.priority;
      if (updates.priority !== ticket.priority) db.sla_due_at = slaDueFrom(updates.priority);
    }
    if (updates.internalNote !== undefined) {
      if (!isAdmin) throw new Error('Catatan internal hanya untuk admin.');
      db.internal_note = updates.internalNote.trim() || null;
    }
    if (updates.assignedAdminId !== undefined) {
      if (!isAdmin) throw new Error('Penugasan hanya untuk admin.');
      db.assigned_admin_id = updates.assignedAdminId;
      db.assigned_name = updates.assignedName ?? null;
    }
    const { data, error } = await supabase.from('tickets').update(db).eq('id', ticketId).select('id');
    if (error) throw new Error(ticketDbError(error.message));
    if (!data?.length) throw new Error('Perubahan tidak tersimpan (izin database). Jalankan database/support-desk.sql.');
    if (isAdmin) {
      const history: { field: string; old_value: string | null; new_value: string | null }[] = [];
      if (updates.status && updates.status !== ticket.status) history.push({ field: 'status', old_value: ticket.status, new_value: updates.status });
      if (updates.priority && updates.priority !== ticket.priority) history.push({ field: 'priority', old_value: ticket.priority, new_value: updates.priority });
      if (updates.assignedAdminId !== undefined) history.push({ field: 'assigned_to', old_value: ticket.assignedTo, new_value: updates.assignedName ?? 'Tim Support' });
      if (history.length) {
        await supabase.from('ticket_history').insert(history.map((h) => ({ ticket_id: ticketId, changed_by: currentUser.id, ...h })));
      }
    }
    await fetchTickets(currentUser);
  };

  const submitTicketRating = async (ticketId: string, rating: number, comment: string) => {
    if (!currentUser) throw new Error('Silakan masuk kembali.');
    const { data, error } = await supabase.from('tickets').update({
      rating, rating_comment: comment.trim() || null, status: 'Selesai', is_closed: true,
      closed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }).eq('id', ticketId).select('id');
    if (error) throw new Error(ticketDbError(error.message));
    if (!data?.length) throw new Error('Penilaian tidak tersimpan (izin database).');
    await fetchTickets(currentUser);
  };

  const reopenTicket = async (ticketId: string) => {
    if (!currentUser) throw new Error('Silakan masuk kembali.');
    const { data, error } = await supabase.from('tickets').update({
      status: 'Diproses', is_closed: false, closed_at: null, rating: null, rating_comment: null, updated_at: new Date().toISOString(),
    }).eq('id', ticketId).select('id');
    if (error) throw new Error(ticketDbError(error.message));
    if (!data?.length) throw new Error('Tiket tidak dapat dibuka kembali (izin database).');
    await fetchTickets(currentUser);
  };

  const listSupportAdmins = async (): Promise<{ id: string; name: string }[]> => {
    if (currentUser?.role !== 'admin') return [];
    const { data } = await supabase.from('users').select('id,name').eq('role', 'admin').eq('is_active', true).order('name');
    return (data ?? []) as { id: string; name: string }[];
  };

  const syncSensors = () => {
    setProfile((prev) => ({
      ...prev,
      garminSyncLabel: 'Tersinkron · Baru saja',
      polarStatusLabel: 'Terhubung · Bluetooth BLE',
    }));
  };

  const updateProfile = (updates: Partial<ProfileState>) => {
    if (currentUser) void supabase.from('profiles').upsert({ user_id: currentUser.id, role_title: updates.roleTitle, handle: updates.handle,
      status_label: updates.statusLabel, vo2_max: updates.vo2Max ? Number(updates.vo2Max) : undefined,
      resting_hr: updates.restingHr ? Number(updates.restingHr) : undefined, baseline_hrv: updates.baselineHrv ? Number(updates.baselineHrv) : undefined,
      weekly_distance_target: updates.weeklyDistanceTarget ? Number(updates.weeklyDistanceTarget) : undefined,
      sleep_duration_target: updates.sleepDurationTarget ? Number(updates.sleepDurationTarget) : undefined,
      max_hr: updates.maxHr ? Number(updates.maxHr) : undefined });
    setProfile((prev) => {
      const nextName = updates.name ?? prev.name;
      return {
        ...prev,
        ...updates,
        initials: getInitialsFromName(nextName),
      };
    });
  };

  const togglePreference = (key: keyof ProfileState['preferences']) => {
    const dbKey = { autoAdaptPlan: 'auto_adapt_plan', acwrRiskAlert: 'acwr_risk_alert', shareTelemetryCoach: 'share_telemetry_coach', dailyRecoveryReminder: 'daily_recovery_reminder' }[key];
    const nextValue = !profile.preferences[key];
    if (currentUser) void supabase.from('user_preferences').upsert({ user_id: currentUser.id, [dbKey]: nextValue });
    setProfile((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        [key]: !prev.preferences[key],
      },
    }));
  };

  return (
    <KinetiqContext.Provider
      value={{
        currentUser,
        authToken,
        authStatus,
        refreshAuthStatus,
        login,
        register,
        setupInitialAdmin,
        logout,
        canAccess,
        deniedRoute,
        clearDeniedRoute,
        route,
        navigate,
        isDark,
        toggleTheme,
        athletes,
        selectedTrendAthleteId,
        setSelectedTrendAthleteId,
        acwrValue,
        acwrReductionApplied,
        applyAcwrReduction,
        doms7Days: activeDoms,
        updateDomsDay,
        isDataLoading,
        addAthlete,
        removeAthlete,
        submitDailyCheckIn,
        pendingAthletes,
        searchAthleteAccounts,
        addAthletesFromAccounts,
        myCoaches,
        respondCoachRequest,
        leaveCoach,
        feedback,
        feedbackError,
        feedbackUnreadCount,
        weekSessions: sessionsRaw,
        refreshFeedback,
        sendFeedback,
        deleteFeedback,
        markFeedbackRead,
        schedule,
        acceptTodayAdvice,
        keepOriginalSchedule,
        addTrainingSession,
        testResults,
        testResultsError,
        saveTestResult,
        deleteTestResult,
        recoveryChecklist,
        toggleRecoveryItem,
        tickets,
        selectedTicketId,
        setSelectedTicketId,
        createTicket,
        sendTicketReply,
        updateTicketMeta,
        submitTicketRating,
        reopenTicket,
        refreshTickets,
        listSupportAdmins,
        profile,
        syncSensors,
        updateProfile,
        togglePreference,
      }}
    >
      {children}
    </KinetiqContext.Provider>
  );
}

export function useKinetiq() {
  const ctx = useContext(KinetiqContext);
  if (!ctx) throw new Error('useKinetiq must be used inside KinetiqProvider');
  return ctx;
}
