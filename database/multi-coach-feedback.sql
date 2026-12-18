-- KINETIQ: pilih atlet dari daftar akun, satu atlet bisa punya banyak pelatih, dan Feedback pelatih <-> atlet.
-- Jalankan di Supabase SQL Editor SETELAH schema.sql, supabase-auth-rls.sql, fix-login.sql,
-- flow-athletes.sql, dan performance-tests.sql. Aman dijalankan berulang kali.
--
-- PENTING: file ini mengganti beberapa policy & fungsi dari supabase-auth-rls.sql, flow-athletes.sql,
-- dan performance-tests.sql. Jika salah satu file itu dijalankan ulang, jalankan ulang file ini juga.
--
-- Model data:
--   athlete_coaches (athlete_id, coach_id, status)  -> relasi banyak-ke-banyak atlet <-> pelatih.
--   status 'pending'  = pelatih sudah memilih atlet, menunggu atlet menerima.
--   status 'accepted' = atlet menerima; baru setelah ini pelatih bisa melihat & mengelola data atlet.
--   athletes.coach_id tetap ada sebagai "pelatih utama" (informasi saja, tidak lagi dipakai untuk izin).

-- ============================================================
-- 1. Relasi atlet <-> pelatih
-- ============================================================
create table if not exists public.athlete_coaches (
  athlete_id  uuid not null references public.athletes(id) on delete cascade,
  coach_id    uuid not null references public.users(id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending', 'accepted')),
  invited_by  uuid references public.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (athlete_id, coach_id)
);
create index if not exists athlete_coaches_coach_idx on public.athlete_coaches (coach_id, status);

-- Pelatih utama boleh kosong (mis. pelatih pembuat sudah keluar dari tim atlet).
alter table public.athletes alter column coach_id drop not null;

-- Data lama: setiap atlet yang sudah punya pelatih otomatis diterima.
insert into public.athlete_coaches (athlete_id, coach_id, status, invited_by, accepted_at)
select a.id, a.coach_id, 'accepted', a.coach_id, now()
from public.athletes a
where a.coach_id is not null
on conflict (athlete_id, coach_id) do nothing;

-- ============================================================
-- 2. Fungsi bantu izin (security definer agar policy tidak saling memanggil secara rekursif)
-- ============================================================
create or replace function public.is_coach_of(target_athlete uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.athlete_coaches c
    where c.athlete_id = target_athlete and c.coach_id = auth.uid() and c.status = 'accepted')
$$;

create or replace function public.is_linked_coach(target_athlete uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.athlete_coaches c
    where c.athlete_id = target_athlete and c.coach_id = auth.uid())
$$;

create or replace function public.is_athlete_self(target_athlete uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.athletes a where a.id = target_athlete and a.user_id = auth.uid())
$$;

create or replace function public.can_access_athlete(target_athlete uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_athlete_self(target_athlete)
      or public.is_coach_of(target_athlete)
      or public.current_user_role() = 'admin'::public.user_role
$$;

revoke all on function public.is_coach_of(uuid) from public, anon;
revoke all on function public.is_linked_coach(uuid) from public, anon;
revoke all on function public.is_athlete_self(uuid) from public, anon;
revoke all on function public.can_access_athlete(uuid) from public, anon;
grant execute on function public.is_coach_of(uuid) to authenticated;
grant execute on function public.is_linked_coach(uuid) to authenticated;
grant execute on function public.is_athlete_self(uuid) to authenticated;
grant execute on function public.can_access_athlete(uuid) to authenticated;

-- ============================================================
-- 3. Policy: izin pelatih kini lewat athlete_coaches (status accepted), bukan athletes.coach_id
-- ============================================================
alter table public.athlete_coaches enable row level security;
drop policy if exists "athlete coaches visible" on public.athlete_coaches;
create policy "athlete coaches visible" on public.athlete_coaches for select to authenticated
using (coach_id = auth.uid() or public.is_athlete_self(athlete_id)
       or public.current_user_role() = 'admin'::public.user_role);
-- Tulis/ubah/hapus relasi hanya lewat fungsi RPC di bawah.
revoke all on public.athlete_coaches from anon;
revoke insert, update, delete on public.athlete_coaches from authenticated;
grant select on public.athlete_coaches to authenticated;

-- athletes
drop policy if exists "athletes coach athlete admin" on public.athletes;
drop policy if exists "coach manages athletes" on public.athletes;
drop policy if exists "athletes visible to linked users" on public.athletes;
drop policy if exists "athletes updated by coaches" on public.athletes;
drop policy if exists "athletes inserted by admin" on public.athletes;
drop policy if exists "athletes deleted by admin" on public.athletes;
-- Pelatih yang masih menunggu persetujuan hanya melihat nama & cabang olahraga (tabel athletes),
-- metrik/sesi/tes tetap tertutup sampai atlet menerima.
create policy "athletes visible to linked users" on public.athletes for select to authenticated
using (user_id = auth.uid() or public.is_linked_coach(id) or public.current_user_role() = 'admin'::public.user_role);
create policy "athletes updated by coaches" on public.athletes for update to authenticated
using (public.is_coach_of(id) or public.current_user_role() = 'admin'::public.user_role)
with check (public.is_coach_of(id) or public.current_user_role() = 'admin'::public.user_role);
create policy "athletes inserted by admin" on public.athletes for insert to authenticated
with check (public.current_user_role() = 'admin'::public.user_role);
create policy "athletes deleted by admin" on public.athletes for delete to authenticated
using (public.current_user_role() = 'admin'::public.user_role);

-- metrik harian
drop policy if exists "coach manages metrics" on public.athlete_daily_metrics;
create policy "coach manages metrics" on public.athlete_daily_metrics for all to authenticated
using (public.is_coach_of(athlete_id) or public.current_user_role() = 'admin'::public.user_role)
with check (public.is_coach_of(athlete_id) or public.current_user_role() = 'admin'::public.user_role);

-- sesi latihan
drop policy if exists "coach manages sessions" on public.training_sessions;
create policy "coach manages sessions" on public.training_sessions for all to authenticated
using (public.is_coach_of(athlete_id) or public.current_user_role() = 'admin'::public.user_role)
with check (public.is_coach_of(athlete_id) or public.current_user_role() = 'admin'::public.user_role);

-- hasil tes performa (tabel dari performance-tests.sql)
do $$
begin
  if to_regclass('public.performance_test_results') is not null then
    execute 'drop policy if exists "test results delete" on public.performance_test_results';
    execute $p$create policy "test results delete" on public.performance_test_results for delete to authenticated
      using (recorded_by = auth.uid() or public.is_coach_of(athlete_id)
             or public.current_user_role() = 'admin'::public.user_role)$p$;
  end if;
end $$;

-- respon adaptasi sesi: pelatih mana pun yang sudah diterima boleh menjawab
create or replace function public.respond_session_adaptation(p_session uuid, p_choice text)
returns void language plpgsql security definer set search_path = public as $$
declare
  aid uuid;
begin
  select s.athlete_id into aid from public.training_sessions s where s.id = p_session;
  if aid is null or not (public.is_athlete_self(aid) or public.is_coach_of(aid)) then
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

-- ============================================================
-- 4. Pelatih: cari & pilih akun atlet yang sudah terdaftar
-- ============================================================
create or replace function public.mask_email(p_email text)
returns text language sql immutable set search_path = public as $$
  select case
    when p_email is null or position('@' in p_email) = 0 then p_email
    else left(split_part(p_email, '@', 1), 2) || '***@' || split_part(p_email, '@', 2)
  end
$$;

create or replace function public.require_coach()
returns uuid language plpgsql stable security definer set search_path = public as $$
declare
  me uuid;
begin
  select id into me from public.users
  where id = auth.uid() and is_active and role in ('pelatih'::public.user_role, 'admin'::public.user_role);
  if me is null then
    raise exception 'Hanya pelatih yang dapat melakukan aksi ini.';
  end if;
  return me;
end;
$$;
revoke all on function public.require_coach() from public, anon;
grant execute on function public.require_coach() to authenticated;

-- Daftar akun atlet untuk dipilih. Email disamarkan agar data pribadi atlet tidak terbuka penuh.
drop function if exists public.list_athlete_accounts(text);
create or replace function public.list_athlete_accounts(p_query text default null)
returns table (
  user_id uuid, name text, email_masked text, athlete_id uuid, sport text,
  coach_count int, my_status text
)
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := public.require_coach();
  q text := nullif(trim(coalesce(p_query, '')), '');
begin
  return query
  select u.id, u.name::text, public.mask_email(u.email::text), a.id, a.sport::text,
         (select count(*)::int from public.athlete_coaches c where c.athlete_id = a.id and c.status = 'accepted'),
         (select c.status from public.athlete_coaches c where c.athlete_id = a.id and c.coach_id = me)
  from public.users u
  left join public.athletes a on a.user_id = u.id
  where u.role = 'atlet'::public.user_role and u.is_active
    and (q is null or u.name ilike '%' || q || '%' or lower(u.email) = lower(q)
         or a.sport ilike '%' || q || '%')
  order by u.name
  limit 50;
end;
$$;
revoke all on function public.list_athlete_accounts(text) from public, anon;
grant execute on function public.list_athlete_accounts(text) to authenticated;

-- Tautkan satu akun atlet ke pelatih yang sedang masuk (status pending sampai atlet menerima).
create or replace function public.link_athlete_account(p_user uuid, p_sport text default null, p_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_coach();
  t_role public.user_role;
  t_name text;
  aid uuid;
  cur_status text;
begin
  select role, name into t_role, t_name from public.users where id = p_user and is_active;
  if t_role is null then
    raise exception 'Akun atlet tidak ditemukan.';
  end if;
  if t_role <> 'atlet'::public.user_role then
    raise exception 'Akun % bukan akun atlet.', t_name;
  end if;

  select id into aid from public.athletes where user_id = p_user;
  if aid is null then
    insert into public.athletes (user_id, coach_id, name, sport)
    values (p_user, me, coalesce(nullif(trim(p_name), ''), t_name),
            coalesce(nullif(trim(p_sport), ''), 'Umum'))
    returning id into aid;
  end if;

  select status into cur_status from public.athlete_coaches where athlete_id = aid and coach_id = me;
  if cur_status = 'accepted' then
    raise exception '% sudah ada di tim Anda.', t_name;
  elsif cur_status = 'pending' then
    raise exception '% masih menunggu persetujuan atlet.', t_name;
  end if;

  insert into public.athlete_coaches (athlete_id, coach_id, status, invited_by)
  values (aid, me, 'pending', me);
  return aid;
end;
$$;
revoke all on function public.link_athlete_account(uuid, text, text) from public, anon;
grant execute on function public.link_athlete_account(uuid, text, text) to authenticated;

-- Pilih banyak atlet sekaligus. Mengembalikan jumlah yang berhasil + daftar pesan gagal.
drop function if exists public.add_athletes_from_accounts(uuid[], text);
create or replace function public.add_athletes_from_accounts(p_users uuid[], p_sport text default null)
returns table (added int, errors text[])
language plpgsql security definer set search_path = public as $$
declare
  uid uuid;
  ok int := 0;
  errs text[] := '{}';
begin
  perform public.require_coach();
  if p_users is null or cardinality(p_users) = 0 then
    raise exception 'Pilih minimal satu atlet.';
  end if;
  if cardinality(p_users) > 50 then
    raise exception 'Maksimal 50 atlet sekaligus.';
  end if;
  foreach uid in array p_users loop
    begin
      perform public.link_athlete_account(uid, p_sport, null);
      ok := ok + 1;
    exception when others then
      errs := errs || sqlerrm;
    end;
  end loop;
  return query select ok, errs;
end;
$$;
revoke all on function public.add_athletes_from_accounts(uuid[], text) from public, anon;
grant execute on function public.add_athletes_from_accounts(uuid[], text) to authenticated;

-- Tambah atlet manual (tanpa akun) atau lewat email. Versi baru: akun yang sudah punya pelatih lain
-- tidak lagi ditolak, melainkan dikirimi permintaan.
create or replace function public.add_athlete(p_name text, p_sport text, p_email text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_coach();
  target_id uuid;
  final_name text;
  new_id uuid;
begin
  if coalesce(trim(p_sport), '') = '' then
    raise exception 'Cabang olahraga wajib diisi.';
  end if;

  if coalesce(trim(p_email), '') <> '' then
    select id into target_id from public.users where lower(email) = lower(trim(p_email)) and is_active;
    if target_id is null then
      raise exception 'Akun dengan email % tidak ditemukan. Pastikan atlet sudah mendaftar di KINETIQ.', trim(p_email);
    end if;
    return public.link_athlete_account(target_id, p_sport, p_name);
  end if;

  final_name := nullif(trim(p_name), '');
  if final_name is null then
    raise exception 'Nama atlet wajib diisi.';
  end if;

  -- Atlet tanpa akun: tidak ada yang perlu dimintai persetujuan, langsung masuk tim.
  insert into public.athletes (user_id, coach_id, name, sport)
  values (null, me, final_name, trim(p_sport))
  returning id into new_id;
  insert into public.athlete_coaches (athlete_id, coach_id, status, invited_by, accepted_at)
  values (new_id, me, 'accepted', me, now());
  return new_id;
end;
$$;
revoke all on function public.add_athlete(text, text, text) from public, anon;
grant execute on function public.add_athlete(text, text, text) to authenticated;

-- ============================================================
-- 5. Melepas relasi (pelatih mengeluarkan atlet / atlet menolak atau keluar dari pelatih)
-- ============================================================
create or replace function public.detach_coach(p_athlete uuid, p_coach uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  has_account boolean;
  remaining int;
begin
  delete from public.athlete_coaches where athlete_id = p_athlete and coach_id = p_coach;
  select user_id is not null into has_account from public.athletes where id = p_athlete;
  select count(*) into remaining from public.athlete_coaches where athlete_id = p_athlete;

  if remaining = 0 and not coalesce(has_account, true) then
    -- Atlet tanpa akun dan tanpa pelatih tidak bisa diakses siapa pun lagi: hapus.
    delete from public.athletes where id = p_athlete;
    return;
  end if;

  -- Pindahkan "pelatih utama" ke pelatih lain yang sudah diterima (atau kosongkan).
  update public.athletes set coach_id = (
    select c.coach_id from public.athlete_coaches c
    where c.athlete_id = p_athlete and c.status = 'accepted'
    order by c.accepted_at nulls last, c.created_at limit 1)
  where id = p_athlete and (coach_id is null or coach_id = p_coach);
end;
$$;
revoke all on function public.detach_coach(uuid, uuid) from public, anon, authenticated;

-- Pelatih mengeluarkan atlet dari timnya (atau membatalkan permintaan yang masih pending).
-- Atlet yang punya akun tetap menyimpan datanya; hanya hubungan dengan pelatih ini yang dihapus.
create or replace function public.remove_athlete_from_team(p_athlete uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_coach();
begin
  if not exists (select 1 from public.athlete_coaches where athlete_id = p_athlete and coach_id = me) then
    raise exception 'Atlet ini tidak ada di tim Anda.';
  end if;
  perform public.detach_coach(p_athlete, me);
end;
$$;
revoke all on function public.remove_athlete_from_team(uuid) from public, anon;
grant execute on function public.remove_athlete_from_team(uuid) to authenticated;

-- Atlet: daftar pelatih (diterima & menunggu).
drop function if exists public.my_coaches();
create or replace function public.my_coaches()
returns table (coach_id uuid, name text, status text, created_at timestamptz, accepted_at timestamptz)
language sql stable security definer set search_path = public as $$
  select c.coach_id, u.name::text, c.status, c.created_at, c.accepted_at
  from public.athlete_coaches c
  join public.athletes a on a.id = c.athlete_id
  join public.users u on u.id = c.coach_id
  where a.user_id = auth.uid()
  order by c.status desc, c.created_at
$$;
revoke all on function public.my_coaches() from public, anon;
grant execute on function public.my_coaches() to authenticated;

-- Atlet menerima atau menolak permintaan pelatih.
create or replace function public.respond_coach_request(p_coach uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  aid uuid;
begin
  select id into aid from public.athletes where user_id = auth.uid();
  if aid is null or not exists (
    select 1 from public.athlete_coaches where athlete_id = aid and coach_id = p_coach and status = 'pending'
  ) then
    raise exception 'Permintaan pelatih tidak ditemukan.';
  end if;

  if p_accept then
    update public.athlete_coaches set status = 'accepted', accepted_at = now()
    where athlete_id = aid and coach_id = p_coach;
    update public.athletes set coach_id = p_coach where id = aid and coach_id is null;
  else
    perform public.detach_coach(aid, p_coach);
  end if;
end;
$$;
revoke all on function public.respond_coach_request(uuid, boolean) from public, anon;
grant execute on function public.respond_coach_request(uuid, boolean) to authenticated;

-- Atlet berhenti dilatih oleh seorang pelatih. Data atlet tetap tersimpan.
create or replace function public.leave_coach(p_coach uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  aid uuid;
begin
  select id into aid from public.athletes where user_id = auth.uid();
  if aid is null or not exists (select 1 from public.athlete_coaches where athlete_id = aid and coach_id = p_coach) then
    raise exception 'Pelatih tidak ditemukan di daftar Anda.';
  end if;
  perform public.detach_coach(aid, p_coach);
end;
$$;
revoke all on function public.leave_coach(uuid) from public, anon;
grant execute on function public.leave_coach(uuid) to authenticated;

-- Check-in harian: atlet kini bisa punya baris athletes tanpa pelatih (menunggu persetujuan); tetap boleh check-in.
-- (log_daily_checkin dari flow-athletes.sql sudah mencari atlet lewat user_id, tidak perlu diubah.)

-- ============================================================
-- 6. Feedback pelatih <-> atlet (satu percakapan per pasangan atlet-pelatih)
-- ============================================================
create table if not exists public.athlete_feedback (
  id         uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  coach_id   uuid not null references public.users(id) on delete cascade,
  author_id  uuid not null default auth.uid() references public.users(id) on delete cascade,
  category   text not null default 'umum'
             check (category in ('umum', 'latihan', 'teknik', 'pemulihan', 'mental', 'nutrisi')),
  rating     smallint check (rating is null or rating between 1 and 5),
  session_id uuid references public.training_sessions(id) on delete set null,
  body       text not null check (char_length(trim(body)) between 1 and 2000),
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists athlete_feedback_thread_idx on public.athlete_feedback (athlete_id, coach_id, created_at);
create index if not exists athlete_feedback_coach_idx on public.athlete_feedback (coach_id, created_at desc);

alter table public.athlete_feedback enable row level security;

drop policy if exists "feedback visible to participants" on public.athlete_feedback;
create policy "feedback visible to participants" on public.athlete_feedback for select to authenticated
using (
  (coach_id = auth.uid() and public.is_coach_of(athlete_id))
  or public.is_athlete_self(athlete_id)
  or public.current_user_role() = 'admin'::public.user_role
);

-- Hanya pasangan atlet-pelatih yang sudah diterima yang bisa saling memberi feedback.
drop policy if exists "feedback written by participants" on public.athlete_feedback;
create policy "feedback written by participants" on public.athlete_feedback for insert to authenticated
with check (
  author_id = auth.uid() and read_at is null
  and exists (select 1 from public.athlete_coaches c
              where c.athlete_id = athlete_feedback.athlete_id and c.coach_id = athlete_feedback.coach_id
                and c.status = 'accepted')
  and ((coach_id = auth.uid()) or public.is_athlete_self(athlete_id))
  and (session_id is null or exists (select 1 from public.training_sessions s
                                     where s.id = session_id and s.athlete_id = athlete_feedback.athlete_id))
);

drop policy if exists "feedback deleted by author" on public.athlete_feedback;
create policy "feedback deleted by author" on public.athlete_feedback for delete to authenticated
using (author_id = auth.uid() or public.current_user_role() = 'admin'::public.user_role);

revoke all on public.athlete_feedback from anon;
revoke update on public.athlete_feedback from authenticated;
grant select, insert, delete on public.athlete_feedback to authenticated;

-- Tandai feedback dari pihak lain sebagai sudah dibaca.
create or replace function public.mark_feedback_read(p_athlete uuid, p_coach uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not ((p_coach = auth.uid() and public.is_coach_of(p_athlete)) or public.is_athlete_self(p_athlete)) then
    raise exception 'Anda bukan peserta percakapan ini.';
  end if;
  update public.athlete_feedback set read_at = now()
  where athlete_id = p_athlete and coach_id = p_coach and author_id <> auth.uid() and read_at is null;
end;
$$;
revoke all on function public.mark_feedback_read(uuid, uuid) from public, anon;
grant execute on function public.mark_feedback_read(uuid, uuid) to authenticated;

-- Realtime agar feedback baru langsung muncul (aplikasi tetap polling sebagai cadangan).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                   and schemaname = 'public' and tablename = 'athlete_feedback') then
      alter publication supabase_realtime add table public.athlete_feedback;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                   and schemaname = 'public' and tablename = 'athlete_coaches') then
      alter publication supabase_realtime add table public.athlete_coaches;
    end if;
  end if;
end $$;

notify pgrst, 'reload schema';
