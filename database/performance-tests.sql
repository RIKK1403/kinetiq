-- KINETIQ: hasil Tes Performa (101 Performance Evaluation Tests, Brian Mackenzie).
-- Jalankan di Supabase SQL Editor SETELAH schema.sql, supabase-auth-rls.sql, fix-login.sql, flow-athletes.sql.
-- Aman dijalankan berulang kali.

create table if not exists public.performance_test_results (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  test_code text not null,
  test_name text not null,
  test_date date not null default current_date,
  inputs jsonb not null default '{}'::jsonb,
  score numeric not null,
  unit text not null default '',
  display_score text,
  rating_label text,
  rating_tone text check (rating_tone is null or rating_tone in ('top','good','mid','low','poor')),
  notes text,
  recorded_by uuid references public.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists performance_test_results_athlete_idx
  on public.performance_test_results (athlete_id, test_code, test_date desc);

alter table public.performance_test_results enable row level security;

-- Baca: atlet pemilik, pelatihnya, atau admin
drop policy if exists "test results readable" on public.performance_test_results;
create policy "test results readable" on public.performance_test_results for select to authenticated
using (public.can_access_athlete(athlete_id));

-- Tambah: atlet pemilik atau pelatihnya; pencatat selalu akun yang sedang masuk
drop policy if exists "test results insert" on public.performance_test_results;
create policy "test results insert" on public.performance_test_results for insert to authenticated
with check (public.can_access_athlete(athlete_id) and recorded_by = auth.uid());

-- Hapus: pencatat, pelatih atlet, atau admin
drop policy if exists "test results delete" on public.performance_test_results;
create policy "test results delete" on public.performance_test_results for delete to authenticated
using (
  recorded_by = auth.uid()
  or exists (select 1 from public.athletes a where a.id = athlete_id and a.coach_id = auth.uid())
  or public.current_user_role() = 'admin'::public.user_role
);

grant select, insert, delete on public.performance_test_results to authenticated;
revoke all on public.performance_test_results from anon;
