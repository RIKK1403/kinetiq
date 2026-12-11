-- KINETIQ: perbaikan Pusat Bantuan / Service Desk (aman dijalankan berulang kali).
-- Jalankan di Supabase SQL Editor SETELAH schema.sql dan supabase-auth-rls.sql.
-- Isi: kolom penugasan admin, aturan izin chat yang benar, updated_at otomatis, realtime chat.

-- 1. Kolom penugasan tiket ke akun admin (nama disimpan agar pelapor bisa melihatnya)
alter table public.tickets add column if not exists assigned_admin_id uuid references public.users(id) on delete set null;
alter table public.tickets add column if not exists assigned_name text;

-- 2. updated_at tiket ikut berubah saat tiket diubah atau ada pesan baru
create or replace function public.touch_ticket_updated_at()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'tickets' then
    new.updated_at := now();
    return new;
  end if;
  update public.tickets set updated_at = now() where id = new.ticket_id;
  return new;
end;
$$;
revoke all on function public.touch_ticket_updated_at() from public, anon, authenticated;

drop trigger if exists tickets_touch_updated_at on public.tickets;
create trigger tickets_touch_updated_at before update on public.tickets
for each row execute function public.touch_ticket_updated_at();

drop trigger if exists ticket_messages_touch_ticket on public.ticket_messages;
create trigger ticket_messages_touch_ticket after insert on public.ticket_messages
for each row execute function public.touch_ticket_updated_at();

-- 3. Izin tabel tiket
drop policy if exists "tickets owner or admin" on public.tickets;
create policy "tickets owner or admin" on public.tickets for select to authenticated
using (created_by = auth.uid() or public.current_user_role() = 'admin'::public.user_role);

drop policy if exists "users create own tickets" on public.tickets;
create policy "users create own tickets" on public.tickets for insert to authenticated
with check (created_by = auth.uid());

drop policy if exists "admin updates tickets" on public.tickets;
drop policy if exists "ticket owner or admin updates" on public.tickets;
create policy "ticket owner or admin updates" on public.tickets for update to authenticated
using (created_by = auth.uid() or public.current_user_role() = 'admin'::public.user_role)
with check (created_by = auth.uid() or public.current_user_role() = 'admin'::public.user_role);

-- 4. Chat: pelapor mengirim sebagai 'user', admin sebagai 'agent'
drop policy if exists "ticket messages visible to participants" on public.ticket_messages;
create policy "ticket messages visible to participants" on public.ticket_messages for select to authenticated
using (exists (select 1 from public.tickets t where t.id = ticket_id
  and (t.created_by = auth.uid() or public.current_user_role() = 'admin'::public.user_role)));

drop policy if exists "ticket participants send messages" on public.ticket_messages;
create policy "ticket participants send messages" on public.ticket_messages for insert to authenticated
with check (
  sender_user_id = auth.uid()
  and exists (select 1 from public.tickets t where t.id = ticket_id and not t.is_closed and (
    (sender = 'user'::public.message_sender and t.created_by = auth.uid())
    or (sender = 'agent'::public.message_sender and public.current_user_role() = 'admin'::public.user_role)
  ))
);

-- 5. Riwayat perubahan (admin)
drop policy if exists "ticket history visible to participants" on public.ticket_history;
create policy "ticket history visible to participants" on public.ticket_history for select to authenticated
using (exists (select 1 from public.tickets t where t.id = ticket_id
  and (t.created_by = auth.uid() or public.current_user_role() = 'admin'::public.user_role)));

drop policy if exists "admin writes ticket history" on public.ticket_history;
create policy "admin writes ticket history" on public.ticket_history for insert to authenticated
with check (public.current_user_role() = 'admin'::public.user_role);

grant select, insert, update on public.tickets to authenticated;
grant select, insert on public.ticket_messages to authenticated;
grant select, insert on public.ticket_history to authenticated;
grant usage, select on sequence public.ticket_number_seq to authenticated;
grant usage, select on sequence public.ticket_history_id_seq to authenticated;

-- 6. Realtime: chat langsung muncul tanpa menunggu (aplikasi tetap polling sebagai cadangan)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ticket_messages') then
      alter publication supabase_realtime add table public.ticket_messages;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tickets') then
      alter publication supabase_realtime add table public.tickets;
    end if;
  end if;
end $$;

notify pgrst, 'reload schema';
