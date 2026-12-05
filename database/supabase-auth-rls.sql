-- Jalankan setelah database/schema.sql di Supabase SQL Editor (aman diulang).
-- Autentikasi ditangani Supabase Auth; kolom password legacy tidak dipakai client.
alter table public.users alter column password_salt drop not null;
alter table public.users alter column password_hash drop not null;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_role public.user_role;
begin
  safe_role := case
    when new.raw_user_meta_data ->> 'role' = 'pelatih' then 'pelatih'::public.user_role
    else 'atlet'::public.user_role
  end;
  insert into public.users (id, name, email, password_salt, password_hash, role, is_active)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'name',''), split_part(new.email,'@',1)),
          new.email, null, null, safe_role, true)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

create or replace function public.current_user_role()
returns public.user_role
language sql stable security definer
set search_path = public
as $$ select role from public.users where id = auth.uid() and is_active = true $$;

create or replace function public.can_access_athlete(target_athlete uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.athletes a where a.id = target_athlete
    and (a.user_id = auth.uid() or a.coach_id = auth.uid()))
  or public.current_user_role() = 'admin'::public.user_role
$$;

alter table public.users enable row level security;
alter table public.profiles enable row level security;
alter table public.athletes enable row level security;
alter table public.athlete_daily_metrics enable row level security;
alter table public.training_sessions enable row level security;
alter table public.recovery_items enable row level security;
alter table public.recovery_checks enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_messages enable row level security;
alter table public.ticket_history enable row level security;

drop policy if exists "users read own safe profile" on public.users;
create policy "users read own safe profile" on public.users for select to authenticated
using (id = auth.uid() or public.current_user_role() = 'admin'::public.user_role);
drop policy if exists "profiles own or admin" on public.profiles;
create policy "profiles own or admin" on public.profiles for all to authenticated
using (user_id = auth.uid() or public.current_user_role() = 'admin'::public.user_role)
with check (user_id = auth.uid() or public.current_user_role() = 'admin'::public.user_role);
drop policy if exists "athletes coach athlete admin" on public.athletes;
create policy "athletes coach athlete admin" on public.athletes for select to authenticated
using (user_id = auth.uid() or coach_id = auth.uid() or public.current_user_role() = 'admin'::public.user_role);
drop policy if exists "coach manages athletes" on public.athletes;
create policy "coach manages athletes" on public.athletes for all to authenticated
using (coach_id = auth.uid() or public.current_user_role() = 'admin'::public.user_role)
with check (coach_id = auth.uid() or public.current_user_role() = 'admin'::public.user_role);
drop policy if exists "metrics athlete access" on public.athlete_daily_metrics;
create policy "metrics athlete access" on public.athlete_daily_metrics for select to authenticated
using (public.can_access_athlete(athlete_id));
drop policy if exists "coach manages metrics" on public.athlete_daily_metrics;
create policy "coach manages metrics" on public.athlete_daily_metrics for all to authenticated
using (exists(select 1 from public.athletes a where a.id=athlete_id and (a.coach_id=auth.uid() or public.current_user_role()='admin'::public.user_role)))
with check (exists(select 1 from public.athletes a where a.id=athlete_id and (a.coach_id=auth.uid() or public.current_user_role()='admin'::public.user_role)));
drop policy if exists "sessions athlete access" on public.training_sessions;
create policy "sessions athlete access" on public.training_sessions for select to authenticated
using (public.can_access_athlete(athlete_id));
drop policy if exists "coach manages sessions" on public.training_sessions;
create policy "coach manages sessions" on public.training_sessions for all to authenticated
using (exists(select 1 from public.athletes a where a.id=athlete_id and (a.coach_id=auth.uid() or public.current_user_role()='admin'::public.user_role)))
with check (exists(select 1 from public.athletes a where a.id=athlete_id and (a.coach_id=auth.uid() or public.current_user_role()='admin'::public.user_role)));
drop policy if exists "recovery items readable" on public.recovery_items;
create policy "recovery items readable" on public.recovery_items for select to authenticated using (true);
drop policy if exists "recovery checks athlete access" on public.recovery_checks;
create policy "recovery checks athlete access" on public.recovery_checks for all to authenticated
using (public.can_access_athlete(athlete_id)) with check (public.can_access_athlete(athlete_id));
drop policy if exists "tickets owner or admin" on public.tickets;
create policy "tickets owner or admin" on public.tickets for select to authenticated
using (created_by=auth.uid() or public.current_user_role()='admin'::public.user_role);
drop policy if exists "users create own tickets" on public.tickets;
create policy "users create own tickets" on public.tickets for insert to authenticated with check (created_by=auth.uid());
drop policy if exists "admin updates tickets" on public.tickets;
create policy "admin updates tickets" on public.tickets for update to authenticated
using (public.current_user_role()='admin'::public.user_role) with check (public.current_user_role()='admin'::public.user_role);
drop policy if exists "ticket messages visible to participants" on public.ticket_messages;
create policy "ticket messages visible to participants" on public.ticket_messages for select to authenticated
using (exists(select 1 from public.tickets t where t.id=ticket_id and (t.created_by=auth.uid() or public.current_user_role()='admin'::public.user_role)));
drop policy if exists "ticket participants send messages" on public.ticket_messages;
create policy "ticket participants send messages" on public.ticket_messages for insert to authenticated
with check (sender_user_id=auth.uid() and exists(select 1 from public.tickets t where t.id=ticket_id and (t.created_by=auth.uid() or public.current_user_role()='admin'::public.user_role)));
drop policy if exists "ticket history visible to participants" on public.ticket_history;
create policy "ticket history visible to participants" on public.ticket_history for select to authenticated
using (exists(select 1 from public.tickets t where t.id=ticket_id and (t.created_by=auth.uid() or public.current_user_role()='admin'::public.user_role)));
drop policy if exists "admin writes ticket history" on public.ticket_history;
create policy "admin writes ticket history" on public.ticket_history for insert to authenticated
with check (public.current_user_role()='admin'::public.user_role);

-- Kolom password_hash/password_salt hanya untuk kompatibilitas skema lama.
-- Jangan pernah membuat policy SELECT publik atau mengirim kedua kolom tersebut ke aplikasi.

-- Batasi kolom yang bisa dibaca lewat PostgREST; kredensial legacy tidak dapat di-select.
revoke select on public.users from anon, authenticated;
grant select (id, name, email, role, is_active, created_at, last_login_at) on public.users to authenticated;

alter table public.user_preferences enable row level security;
drop policy if exists "preferences own row" on public.user_preferences;
create policy "preferences own row" on public.user_preferences for all to authenticated
using (user_id = auth.uid() or public.current_user_role() = 'admin'::public.user_role)
with check (user_id = auth.uid() or public.current_user_role() = 'admin'::public.user_role);
-- Pemilik tiket boleh memperbarui tiket miliknya (mis. memberi rating / membuka kembali).
drop policy if exists "admin updates tickets" on public.tickets;
drop policy if exists "ticket owner or admin updates" on public.tickets;
create policy "ticket owner or admin updates" on public.tickets for update to authenticated
using (created_by = auth.uid() or public.current_user_role() = 'admin'::public.user_role)
with check (created_by = auth.uid() or public.current_user_role() = 'admin'::public.user_role);

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.current_user_role() from public, anon;
revoke all on function public.can_access_athlete(uuid) from public, anon;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.can_access_athlete(uuid) to authenticated;
