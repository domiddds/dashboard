-- Workflow Studio Dashboard — Supabase PostgreSQL Schema
-- Run this script once in your Supabase project's SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Global workspace settings (managed by Admin, readable by all incl. login page)
create table if not exists public.workspace_settings (
  id text primary key default 'global',
  company_name text not null default 'Workflow Studio Indonesia',
  sales_list text not null default '',
  synology_url text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.workspace_settings (id, company_name)
values ('global', 'Workflow Studio Indonesia')
on conflict (id) do nothing;

-- 2. User profiles (never store plaintext passwords here — use Supabase Auth for production login)
create table if not exists public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  role text not null default 'user' check (role in ('admin', 'user')),
  full_name text not null default '',
  job_title text not null default '',
  avatar_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Per-account dashboard data (projects, reminders, running text config, holidays)
create table if not exists public.account_dashboard_data (
  user_id uuid primary key references public.user_profiles (id) on delete cascade,
  incoming_projects jsonb not null default '[]'::jsonb,
  finished_projects jsonb not null default '[]'::jsonb,
  reminders jsonb not null default '[]'::jsonb,
  running_texts jsonb not null default '[]'::jsonb,
  daily_messages jsonb not null default '{}'::jsonb,
  custom_holidays jsonb not null default '[]'::jsonb,
  use_auto_running_text boolean not null default true,
  ongoing jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Helper function to check Admin role without recursive RLS lookup
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Enable Row Level Security (RLS) on every table
alter table public.workspace_settings enable row level security;
alter table public.user_profiles enable row level security;
alter table public.account_dashboard_data enable row level security;

-- workspace_settings policies
drop policy if exists "Anyone can read global workspace settings" on public.workspace_settings;
create policy "Anyone can read global workspace settings"
  on public.workspace_settings
  for select
  using (true);

drop policy if exists "Only admins can update workspace settings" on public.workspace_settings;
create policy "Only admins can update workspace settings"
  on public.workspace_settings
  for all
  using (public.is_admin())
  with check (public.is_admin());

-- user_profiles policies
drop policy if exists "Users read own profile or admin reads all" on public.user_profiles;
create policy "Users read own profile or admin reads all"
  on public.user_profiles
  for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users insert own profile" on public.user_profiles;
create policy "Users insert own profile"
  on public.user_profiles
  for insert
  with check (auth.uid() = id and role = 'user');

drop policy if exists "Users update own profile or admin updates all" on public.user_profiles;
create policy "Users update own profile or admin updates all"
  on public.user_profiles
  for update
  using (auth.uid() = id or public.is_admin())
  with check (
    public.is_admin()
    or (auth.uid() = id and role = 'user')
  );

drop policy if exists "Only admins can delete non-admin profiles" on public.user_profiles;
create policy "Only admins can delete non-admin profiles"
  on public.user_profiles
  for delete
  using (public.is_admin() and role <> 'admin');

-- account_dashboard_data policies
drop policy if exists "Users read own data or admin reads all" on public.account_dashboard_data;
create policy "Users read own data or admin reads all"
  on public.account_dashboard_data
  for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users insert own data" on public.account_dashboard_data;
drop policy if exists "Users insert own data or admin inserts all" on public.account_dashboard_data;
create policy "Users insert own data or admin inserts all"
  on public.account_dashboard_data
  for insert
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users update own data or admin updates all" on public.account_dashboard_data;
create policy "Users update own data or admin updates all"
  on public.account_dashboard_data
  for update
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "Only admins can delete dashboard data" on public.account_dashboard_data;
create policy "Only admins can delete dashboard data"
  on public.account_dashboard_data
  for delete
  using (public.is_admin());

-- Auto-create profile & dashboard row when a new Supabase Auth user signs up
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (id, email, role, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    'user',
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do nothing;

  insert into public.account_dashboard_data (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Ensure API roles can access the public tables (RLS still enforces ownership)
grant usage on schema public to anon, authenticated;
grant select on public.workspace_settings to anon, authenticated;
grant select, insert, update, delete on public.user_profiles to authenticated;
grant select, insert, update, delete on public.account_dashboard_data to authenticated;
grant all on public.workspace_settings, public.user_profiles, public.account_dashboard_data to service_role;

-- Backfill profiles & dashboard rows for any users created before this schema was run
insert into public.user_profiles (id, email, role, full_name)
select
  u.id,
  coalesce(u.email, ''),
  'user',
  coalesce(u.raw_user_meta_data ->> 'full_name', split_part(coalesce(u.email, ''), '@', 1))
from auth.users u
on conflict (id) do nothing;

insert into public.account_dashboard_data (user_id)
select u.id
from auth.users u
on conflict (user_id) do nothing;

-- 4. Short-lived 6-digit OTP requests (generated for Anggota, visible ONLY to Admin for 1 minute)
create table if not exists public.member_otp_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles (id) on delete cascade,
  member_name text not null,
  code text not null,
  attempts integer not null default 0,
  used boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.member_otp_requests enable row level security;

drop policy if exists "Only admins can read OTP requests" on public.member_otp_requests;
create policy "Only admins can read OTP requests"
  on public.member_otp_requests
  for select
  using (public.is_admin());

drop policy if exists "Only admins can delete OTP requests" on public.member_otp_requests;
create policy "Only admins can delete OTP requests"
  on public.member_otp_requests
  for delete
  using (public.is_admin());

grant select, delete on public.member_otp_requests to authenticated;
grant all on public.member_otp_requests to service_role;

-- 5. Shared Admin settings & live member theme colors
alter table public.workspace_settings
  add column if not exists global_reminders jsonb not null default '[]'::jsonb,
  add column if not exists global_holidays jsonb not null default '[]'::jsonb;

alter table public.user_profiles
  add column if not exists theme_color text not null default '#2563EB';

-- 6. Real-time Admin -> Anggota deadline warning notifications
create table if not exists public.deadline_warnings (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid not null references public.user_profiles (id) on delete cascade,
  sender_name text not null,
  project_id text not null,
  project_title text not null,
  section_name text not null,
  accent_color text not null default '#2563EB',
  acknowledged boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.deadline_warnings enable row level security;

drop policy if exists "Admins can insert deadline warnings" on public.deadline_warnings;
create policy "Admins can insert deadline warnings"
  on public.deadline_warnings
  for insert
  with check (public.is_admin());

drop policy if exists "Target user or admin can read deadline warnings" on public.deadline_warnings;
create policy "Target user or admin can read deadline warnings"
  on public.deadline_warnings
  for select
  using (auth.uid() = target_user_id or public.is_admin());

drop policy if exists "Target user or admin can acknowledge deadline warnings" on public.deadline_warnings;
create policy "Target user or admin can acknowledge deadline warnings"
  on public.deadline_warnings
  for update
  using (auth.uid() = target_user_id or public.is_admin())
  with check (auth.uid() = target_user_id or public.is_admin());

drop policy if exists "Admins can delete deadline warnings" on public.deadline_warnings;
create policy "Admins can delete deadline warnings"
  on public.deadline_warnings
  for delete
  using (public.is_admin());

grant select, insert, update, delete on public.deadline_warnings to authenticated;
grant all on public.deadline_warnings to service_role;

-- 7. Live online presence, 1-minute Admin broadcast running text, and real-time team chat
alter table public.user_profiles
  add column if not exists last_seen_at timestamptz;

alter table public.workspace_settings
  add column if not exists broadcast_message jsonb;

-- Allow authenticated team members to read non-sensitive directory profiles (for chat & online dots)
drop policy if exists "Authenticated users can read team profiles" on public.user_profiles;
create policy "Authenticated users can read team profiles"
  on public.user_profiles
  for select
  using (auth.role() = 'authenticated');

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.user_profiles (id) on delete cascade,
  recipient_id uuid not null references public.user_profiles (id) on delete cascade,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_pair_time
  on public.chat_messages (sender_id, recipient_id, created_at desc);

create index if not exists idx_chat_messages_recipient_unread
  on public.chat_messages (recipient_id, read_at);

alter table public.chat_messages enable row level security;

drop policy if exists "Participants can read own chat messages" on public.chat_messages;
create policy "Participants can read own chat messages"
  on public.chat_messages
  for select
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "Users can send chat messages as themselves" on public.chat_messages;
create policy "Users can send chat messages as themselves"
  on public.chat_messages
  for insert
  with check (auth.uid() = sender_id and length(trim(body)) > 0);

drop policy if exists "Recipients can mark messages read" on public.chat_messages;
create policy "Recipients can mark messages read"
  on public.chat_messages
  for update
  using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

drop policy if exists "Sender or admin can delete chat messages" on public.chat_messages;
create policy "Sender or admin can delete chat messages"
  on public.chat_messages
  for delete
  using (auth.uid() = sender_id or public.is_admin());

grant select, insert, update, delete on public.chat_messages to authenticated;
grant all on public.chat_messages to service_role;

do $$
begin
  alter publication supabase_realtime add table public.chat_messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- 8. Global login logo (Admin-editable) and per-user MP3 ringtone for Pengingat alarms
alter table public.workspace_settings
  add column if not exists login_logo_url text not null default '';

alter table public.user_profiles
  add column if not exists ringtone_url text not null default '',
  add column if not exists ringtone_name text not null default '';

-- 9. Per-user chat message deletion (soft delete for sender / recipient) & Realtime typing/delete support
alter table public.chat_messages
  add column if not exists deleted_by_sender_at timestamptz,
  add column if not exists deleted_by_recipient_at timestamptz;

alter table public.chat_messages replica identity full;

drop policy if exists "Recipients can mark messages read" on public.chat_messages;
drop policy if exists "Participants can update chat messages" on public.chat_messages;
create policy "Participants can update chat messages"
  on public.chat_messages
  for update
  using (auth.uid() = sender_id or auth.uid() = recipient_id)
  with check (auth.uid() = sender_id or auth.uid() = recipient_id);

-- Reload Supabase Data API (PostgREST) schema cache immediately
notify pgrst, 'reload schema';


