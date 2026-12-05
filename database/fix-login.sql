-- KINETIQ: perbaikan login (aman dijalankan berulang kali).
-- Jalankan SEKALI di Supabase SQL Editor. Tidak menghapus data apa pun.
-- Syarat: database/schema.sql sudah pernah dijalankan.

-- 1. Kolom password legacy tidak dipakai lagi (Supabase Auth yang mengelola password)
alter table public.users alter column password_salt drop not null;
alter table public.users alter column password_hash drop not null;

-- 2. Trigger: setiap akun baru di auth.users otomatis masuk ke public.users + profiles
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_role public.user_role;
begin
  -- Role admin TIDAK boleh datang dari formulir daftar.
  safe_role := case
    when new.raw_user_meta_data ->> 'role' = 'pelatih' then 'pelatih'::public.user_role
    else 'atlet'::public.user_role
  end;

  insert into public.users (id, name, email, password_salt, password_hash, role, is_active)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)),
    new.email, null, null, safe_role, true
  )
  on conflict (id) do update set email = excluded.email;

  insert into public.profiles (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

-- 3. Isi akun yang SUDAH ada di auth.users tapi belum punya baris di public.users
insert into public.users (id, name, email, password_salt, password_hash, role, is_active)
select au.id,
       coalesce(nullif(au.raw_user_meta_data ->> 'name', ''), split_part(au.email, '@', 1)),
       au.email, null, null,
       case when au.raw_user_meta_data ->> 'role' = 'pelatih'
            then 'pelatih'::public.user_role else 'atlet'::public.user_role end,
       true
from auth.users au
where not exists (select 1 from public.users u where u.id = au.id)
on conflict do nothing;

insert into public.profiles (user_id)
select u.id from public.users u
where not exists (select 1 from public.profiles p where p.user_id = u.id)
on conflict do nothing;

-- 4. Fungsi cadangan: kalau profil hilang, aplikasi membuatnya sendiri saat login
create or replace function public.ensure_my_profile()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  au auth.users%rowtype;
begin
  select * into au from auth.users where id = auth.uid();
  if not found then return; end if;

  insert into public.users (id, name, email, password_salt, password_hash, role, is_active)
  values (
    au.id,
    coalesce(nullif(au.raw_user_meta_data ->> 'name', ''), split_part(au.email, '@', 1)),
    au.email, null, null,
    case when au.raw_user_meta_data ->> 'role' = 'pelatih'
         then 'pelatih'::public.user_role else 'atlet'::public.user_role end,
    true
  )
  on conflict do nothing;

  insert into public.profiles (user_id) values (au.id) on conflict do nothing;
end;
$$;

revoke all on function public.ensure_my_profile() from public, anon;
grant execute on function public.ensure_my_profile() to authenticated;

-- 5. Cek hasilnya
select id, email, role, is_active from public.users order by created_at desc;

-- 6. Menjadikan akun sebagai admin / pelatih (hapus tanda -- lalu ganti email jika perlu):
-- update public.users set role = 'admin'   where email = 'erikfirdaus03@gmail.com';
-- update public.users set role = 'pelatih' where email = 'erikfirdaus03@gmail.com';
