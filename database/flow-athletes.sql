-- KINETIQ: alur data atlet <-> pelatih (aman dijalankan berulang kali).
-- Jalankan di Supabase SQL Editor SETELAH schema.sql, supabase-auth-rls.sql, dan fix-login.sql.
-- Isi: kolom tambahan sesi latihan, fungsi tambah atlet, check-in harian, respon adaptasi sesi.

-- 1. Pastikan kolom sesi latihan yang dipakai aplikasi ada
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='training_sessions' and column_name='warning_message') then
    alter table public.training_sessions add column warning_message text;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='training_sessions' and column_name='created_by') then
    alter table public.training_sessions add column created_by uuid references public.users(id);
  end if;
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='training_sessions' and column_name='adaptation') then
    if exists (select 1 from pg_type where typname='adaptation_choice') then
      alter table public.training_sessions add column adaptation public.adaptation_choice not null default 'pending';
    else
      alter table public.training_sessions add column adaptation text not null default 'pending';
    end if;
  end if;
end $$;

-- 2. Pelatih menambah atlet (opsional: menautkan ke akun atlet lewat email)
create or replace function public.add_athlete(p_name text, p_sport text, p_email text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me_id uuid;
  me_role public.user_role;
  target_id uuid;
  target_role public.user_role;
  target_name text;
  final_name text;
  new_id uuid;
begin
  select id, role into me_id, me_role from public.users where id = auth.uid() and is_active;
  if me_id is null or me_role not in ('pelatih'::public.user_role, 'admin'::public.user_role) then
    raise exception 'Hanya pelatih yang dapat menambah atlet.';
  end if;
  if coalesce(trim(p_sport), '') = '' then
    raise exception 'Cabang olahraga wajib diisi.';
  end if;

  if coalesce(trim(p_email), '') <> '' then
    select id, role, name into target_id, target_role, target_name
    from public.users where lower(email) = lower(trim(p_email)) and is_active;
    if target_id is null then
      raise exception 'Akun dengan email % tidak ditemukan. Pastikan atlet sudah mendaftar di KINETIQ.', trim(p_email);
    end if;
    if target_role <> 'atlet'::public.user_role then
      raise exception 'Akun % bukan akun atlet.', trim(p_email);
    end if;
    if exists (select 1 from public.athletes where user_id = target_id) then
      raise exception 'Akun atlet ini sudah terhubung ke seorang pelatih.';
    end if;
  end if;

  final_name := coalesce(nullif(trim(p_name), ''), target_name);
  if final_name is null then
    raise exception 'Nama atlet wajib diisi.';
  end if;

  insert into public.athletes (user_id, coach_id, name, sport)
  values (target_id, me_id, final_name, trim(p_sport))
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.add_athlete(text, text, text) from public, anon;
grant execute on function public.add_athlete(text, text, text) to authenticated;

-- 3. Check-in harian atlet: simpan metrik, hitung ACWR + status, beri peringatan pada sesi hari ini
create or replace function public.log_daily_checkin(
  p_readiness int, p_hrv int default null, p_rhr int default null, p_doms int default null,
  p_date date default current_date
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  aid uuid;
  acute numeric;
  chronic numeric;
  v_acwr numeric := 1.00;
  v_status public.readiness_status;
  last_text text;
begin
  select id into aid from public.athletes where user_id = auth.uid();
  if aid is null then
    raise exception 'Akun Anda belum terhubung ke pelatih. Minta pelatih menambahkan Anda dengan email akun ini.';
  end if;
  if p_readiness is null or p_readiness < 0 or p_readiness > 100 then
    raise exception 'Skor kesiapan harus 0 sampai 100.';
  end if;
  if p_doms is not null and (p_doms < 1 or p_doms > 5) then
    raise exception 'Level DOMS harus 1 sampai 5.';
  end if;

  -- beban latihan = durasi x faktor intensitas (rencana sampai hari ini)
  select
    coalesce(sum(duration_min * f) filter (where session_date > p_date - 7), 0),
    coalesce(sum(duration_min * f), 0) / 4.0
  into acute, chronic
  from (
    select session_date, duration_min,
           case intensity::text
             when 'Intensitas Tinggi' then 3 when 'Intensitas Sedang' then 2
             when 'Intensitas Rendah' then 1 else 0.5 end as f
    from public.training_sessions
    where athlete_id = aid and session_date between p_date - 27 and p_date
  ) s;
  if chronic > 0 then
    v_acwr := least(round(acute / chronic, 2), 9.99);
  end if;

  v_status := case
    when v_acwr > 1.5 or p_readiness < 50 then 'berisiko'
    when v_acwr > 1.3 or p_readiness < 70 then 'moderat'
    else 'optimal' end;

  select title || ' · ' || duration_min || ' mnt' into last_text
  from public.training_sessions
  where athlete_id = aid and session_date <= p_date
  order by session_date desc, created_at desc limit 1;

  insert into public.athlete_daily_metrics
    (athlete_id, metric_date, readiness, status, acwr, hrv_ms, rhr_bpm, doms_level, last_session)
  values (aid, p_date, p_readiness, v_status, v_acwr, p_hrv, p_rhr, p_doms, last_text)
  on conflict (athlete_id, metric_date) do update set
    readiness = excluded.readiness, status = excluded.status, acwr = excluded.acwr,
    hrv_ms = excluded.hrv_ms, rhr_bpm = excluded.rhr_bpm, doms_level = excluded.doms_level,
    last_session = excluded.last_session;

  -- peringatan adaptasi pada sesi intensitas tinggi hari ini
  update public.training_sessions set
    readiness_pct = p_readiness,
    has_warning = (v_status <> 'optimal' and intensity::text = 'Intensitas Tinggi'),
    warning_message = case
      when v_status <> 'optimal' and intensity::text = 'Intensitas Tinggi'
      then 'Kesiapan ' || p_readiness || '% dan ACWR ' || v_acwr || ' kurang ideal untuk sesi intensitas tinggi. Disarankan diganti Sesi Recovery 30 mnt.'
      else null end
  where athlete_id = aid and session_date = p_date and adaptation::text = 'pending';
end;
$$;
revoke all on function public.log_daily_checkin(int, int, int, int, date) from public, anon;
grant execute on function public.log_daily_checkin(int, int, int, int, date) to authenticated;

-- 4. Atlet memilih saran adaptasi: terima (ganti jadi Recovery) atau pertahankan jadwal awal
create or replace function public.respond_session_adaptation(p_session uuid, p_choice text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  ok boolean;
begin
  select exists (
    select 1 from public.training_sessions s join public.athletes a on a.id = s.athlete_id
    where s.id = p_session and (a.user_id = auth.uid() or a.coach_id = auth.uid())
  ) into ok;
  if not ok then
    raise exception 'Sesi tidak ditemukan atau Anda tidak berhak mengubahnya.';
  end if;

  if p_choice = 'accepted' then
    update public.training_sessions set
      title = 'Sesi Recovery', duration_min = 30, icon = 'self_improvement',
      intensity = 'Pemulihan Penuh', adaptation = 'accepted',
      warning_message = 'Sesi Recovery (30 mnt) dikonfirmasi untuk hari ini.'
    where id = p_session;
  elsif p_choice = 'kept_original' then
    update public.training_sessions set
      adaptation = 'kept_original',
      warning_message = 'Jadwal awal dipertahankan. Pantau detak jantung selama sesi.'
    where id = p_session;
  else
    raise exception 'Pilihan tidak dikenal.';
  end if;
end;
$$;
revoke all on function public.respond_session_adaptation(uuid, text) from public, anon;
grant execute on function public.respond_session_adaptation(uuid, text) to authenticated;

-- 5. Atlet boleh mengubah metrik harian miliknya sendiri (mis. grafik DOMS)
drop policy if exists "athlete inserts own metrics" on public.athlete_daily_metrics;
create policy "athlete inserts own metrics" on public.athlete_daily_metrics for insert to authenticated
with check (exists (select 1 from public.athletes a where a.id = athlete_id and a.user_id = auth.uid()));

drop policy if exists "athlete updates own metrics" on public.athlete_daily_metrics;
create policy "athlete updates own metrics" on public.athlete_daily_metrics for update to authenticated
using (exists (select 1 from public.athletes a where a.id = athlete_id and a.user_id = auth.uid()))
with check (exists (select 1 from public.athletes a where a.id = athlete_id and a.user_id = auth.uid()));
