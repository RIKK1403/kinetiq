import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { INITIAL_PROFILE } from '../data/initialData';
import type {
  AppRoute,
  Athlete,
  AuthUser,
  DayKey,
  IntensityLevel,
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

function friendlyDbError(message: string): string {
  const m = message.toLowerCase();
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
  sendTicketReply: (
    ticketId: string,
    text: string,
    sender: 'user' | 'agent',
    attachmentName?: string
  ) => void;
  updateTicketMeta: (
    ticketId: string,
    updates: Partial<Pick<SupportTicket, 'status' | 'priority' | 'assignedTo' | 'internalNote'>>
  ) => void;
  submitTicketRating: (ticketId: string, rating: number, comment: string) => void;
  reopenTicket: (ticketId: string) => void;

  // Profile
  profile: ProfileState;
  syncSensors: () => void;
  updateProfile: (updates: Partial<ProfileState>) => void;
  togglePreference: (key: keyof ProfileState['preferences']) => void;
}

const KinetiqContext = createContext<KinetiqContextValue | null>(null);

function getAgentInitials(agentName: string): string {
  if (agentName.startsWith('Arif')) return 'AR';
  if (agentName.startsWith('Maya')) return 'MY';
  if (agentName.startsWith('Budi')) return 'BD';
  return 'AD';
}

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

    const athleteQuery = supabase.from('athletes').select('id,user_id,coach_id,name,sport,pinned').order('created_at');
    const { data: athleteRows, error: athleteError } = role === 'pelatih' || role === 'admin'
      ? await athleteQuery.eq('coach_id', userId)
      : await athleteQuery.eq('user_id', userId);
    if (athleteError) {
      console.error('Gagal memuat atlet:', athleteError.message);
      return;
    }
    const rows = athleteRows ?? [];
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
    let ticketQuery = supabase.from('tickets').select('*,ticket_messages(id,sender,body,created_at)').order('created_at', { ascending: false });
    if (role !== 'admin') ticketQuery = ticketQuery.eq('created_by', userId);
    const { data: ticketRows } = await ticketQuery;
    const { data: preferenceRow } = await supabase.from('user_preferences').select('auto_adapt_plan,acwr_risk_alert,share_telemetry_coach,daily_recovery_reminder').eq('user_id', userId).maybeSingle();
    if (preferenceRow) setProfile((prev) => ({ ...prev, preferences: { autoAdaptPlan: preferenceRow.auto_adapt_plan, acwrRiskAlert: preferenceRow.acwr_risk_alert, shareTelemetryCoach: preferenceRow.share_telemetry_coach, dailyRecoveryReminder: preferenceRow.daily_recovery_reminder } }));
    if (ticketRows) setTickets(ticketRows.map((t) => ({ id:t.id,title:t.title,category:t.category,priority:t.priority,status:t.status,createdBy:userId,
      assignedTo:'Tim Support',agentInitials:'AD',createdAt:t.created_at,updatedAt:t.updated_at,relativeTime:new Date(t.created_at).toLocaleString('id-ID'),
      slaText:t.sla_due_at ? new Date(t.sla_due_at).toLocaleString('id-ID') : '—',slaBreached:t.sla_breached,description:t.description,bugSteps:t.bug_steps,
      deviceInfo:t.device_info ?? '',telemetryConsent:t.telemetry_consent,internalNote:t.internal_note,rating:t.rating,ratingComment:t.rating_comment,isClosed:t.is_closed,
      messages:(t.ticket_messages ?? []).map((m:any)=>({id:m.id,sender:m.sender,senderName:m.sender==='user'?'Anda':'Support',text:m.body,timestamp:new Date(m.created_at).toLocaleString('id-ID')})) })));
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
    const { error } = await supabase.from('athletes').delete().eq('id', athleteId);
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

  const createTicket = async (input: CreateTicketInput): Promise<SupportTicket> => {
    if (!currentUser) throw new Error('Silakan masuk kembali sebelum membuat tiket.');
    const creatorName = currentUser.name;
    const newTicket: SupportTicket = {
      id: '',
      title: input.title,
      category: input.category,
      priority: input.priority,
      status: 'Baru',
      createdBy: creatorName,
      assignedTo: 'Arif (Support L2)',
      agentInitials: 'AR',
      createdAt: 'Baru saja',
      updatedAt: 'Baru saja',
      relativeTime: 'Baru saja',
      slaText: 'Aktif · 4j 00m sisa',
      description: input.description,
      bugSteps: input.bugSteps,
      deviceInfo: 'Chrome 131 · Android 15 · KINETIQ v2.4.1',
      telemetryConsent: input.telemetryConsent,
      screenshots: input.screenshots,
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: 'user',
          senderName: creatorName,
          text: input.description,
          timestamp: 'Baru saja',
          attachment:
            input.screenshots && input.screenshots.length > 0
              ? { name: input.screenshots[0], type: 'image' }
              : undefined,
        },
      ],
    };

    const { data, error } = await supabase.from('tickets').insert({ title: input.title, category: input.category, priority: input.priority,
      created_by: currentUser.id, description: input.description, bug_steps: input.bugSteps, device_info: newTicket.deviceInfo,
      telemetry_consent: input.telemetryConsent }).select('id').single();
    if (error || !data) throw new Error(error?.message ?? 'Tiket gagal disimpan.');
    const savedTicket = { ...newTicket, id: data.id };
    await supabase.from('ticket_messages').insert({ ticket_id: data.id, sender: 'user', sender_user_id: currentUser.id, body: input.description });
    setTickets((prev) => [savedTicket, ...prev]);
    setSelectedTicketId(data.id);
    return savedTicket;
  };

  const sendTicketReply = (
    ticketId: string,
    text: string,
    sender: 'user' | 'agent',
    attachmentName?: string
  ) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setTickets((prev) =>
      prev.map((ticket) => {
        if (ticket.id !== ticketId) return ticket;
        const nextStatus: TicketStatus =
          sender === 'agent' && ticket.status === 'Baru'
            ? 'Menunggu Pengguna'
            : sender === 'user' && ticket.status === 'Menunggu Pengguna'
              ? 'Diproses'
              : ticket.status;
        if (currentUser) {
          void supabase.from('ticket_messages').insert({ ticket_id: ticketId, sender, sender_user_id: currentUser.id, body: trimmed });
          if (nextStatus !== ticket.status) void supabase.from('tickets').update({ status: nextStatus }).eq('id', ticketId);
        }
        return {
          ...ticket,
          status: nextStatus,
          updatedAt: 'Baru saja',
          relativeTime: 'Baru saja',
          messages: [
            ...ticket.messages,
            {
              id: `msg-${Date.now()}`,
              sender,
              senderName:
                sender === 'user'
                  ? currentUser?.name ?? profile.name
                  : currentUser?.role === 'admin'
                    ? `${currentUser.name} (Admin Support)`
                    : ticket.assignedTo,
              text: trimmed,
              timestamp: 'Baru saja',
              attachment: attachmentName
                ? { name: attachmentName, type: 'document' }
                : undefined,
            },
          ],
        };
      })
    );
  };

  const updateTicketMeta = (
    ticketId: string,
    updates: Partial<Pick<SupportTicket, 'status' | 'priority' | 'assignedTo' | 'internalNote'>>
  ) => {
    if (currentUser) {
      const dbUpdates: Record<string, unknown> = {};
      if (updates.status) dbUpdates.status = updates.status;
      if (updates.priority) dbUpdates.priority = updates.priority;
      if (updates.internalNote !== undefined) dbUpdates.internal_note = updates.internalNote;
      if (Object.keys(dbUpdates).length) void supabase.from('tickets').update(dbUpdates).eq('id', ticketId);
      if (updates.status) void supabase.from('ticket_history').insert({ ticket_id: ticketId, changed_by: currentUser.id, field: 'status', new_value: updates.status });
      if (updates.priority) void supabase.from('ticket_history').insert({ ticket_id: ticketId, changed_by: currentUser.id, field: 'priority', new_value: updates.priority });
    }
    setTickets((prev) =>
      prev.map((ticket) => {
        if (ticket.id !== ticketId) return ticket;
        const assignedTo = updates.assignedTo ?? ticket.assignedTo;
        return {
          ...ticket,
          ...updates,
          agentInitials: getAgentInitials(assignedTo),
          updatedAt: 'Baru saja',
          relativeTime: 'Baru saja',
        };
      })
    );
  };

  const submitTicketRating = (ticketId: string, rating: number, comment: string) => {
    if (currentUser) void supabase.from('tickets').update({ rating, rating_comment: comment, status: 'Selesai', is_closed: true, closed_at: new Date().toISOString() }).eq('id', ticketId);
    setTickets((prev) =>
      prev.map((ticket) =>
        ticket.id === ticketId
          ? {
              ...ticket,
              status: 'Selesai',
              rating,
              ratingComment: comment,
              isClosed: true,
              updatedAt: 'Baru saja',
            }
          : ticket
      )
    );
  };

  const reopenTicket = (ticketId: string) => {
    if (currentUser) void supabase.from('tickets').update({ status: 'Diproses', is_closed: false, closed_at: null }).eq('id', ticketId);
    setTickets((prev) =>
      prev.map((ticket) =>
        ticket.id === ticketId
          ? {
              ...ticket,
              status: 'Diproses',
              isClosed: false,
              updatedAt: 'Baru saja',
            }
          : ticket
      )
    );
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
