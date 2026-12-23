-- Electrical Workbench: profile details and community display names.
-- Run after the main schema and community_messages.sql in Supabase > SQL Editor. Safe to run again.
-- Names are public only for accounts that have a public build or community message.
-- Level and plan remain private to the account owner.

create table if not exists public.profile_details (
  id        uuid primary key references public.profiles (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 60),
  level     text not null default 'beginner' check (level in ('beginner', 'intermediate', 'master')),
  plan      text not null default 'free' check (plan in ('free'))   -- only the Free plan exists for now
);

alter table public.profile_details enable row level security;

drop policy if exists "details read own"   on public.profile_details;
drop policy if exists "details insert own" on public.profile_details;
drop policy if exists "details update own" on public.profile_details;
create policy "details read own"   on public.profile_details for select to authenticated using (id = auth.uid());
create policy "details insert own" on public.profile_details for insert to authenticated with check (id = auth.uid());
create policy "details update own" on public.profile_details for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- "plan" is not in the insert or update lists, so users cannot give themselves a plan.
revoke all on public.profile_details from anon, authenticated;
grant select on public.profile_details to authenticated;
grant insert (id, full_name, level) on public.profile_details to authenticated;
grant update (full_name, level)     on public.profile_details to authenticated;

create table if not exists public.community_names (
  id        uuid primary key references public.profiles (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 60)
);

insert into public.community_names (id, full_name)
select id, full_name from public.profile_details where full_name <> ''
on conflict (id) do update set full_name = excluded.full_name
where public.community_names.full_name = '';

alter table public.community_names enable row level security;
drop policy if exists "community names readable" on public.community_names;
drop policy if exists "community names insert own" on public.community_names;
drop policy if exists "community names update own" on public.community_names;
create policy "community names readable" on public.community_names for select to anon, authenticated using (
  id = auth.uid()
  or exists (select 1 from public.builds b where b.owner = community_names.id and b.visibility = 'public' and not b.hidden)
  or exists (select 1 from public.community_messages m where m.owner = community_names.id)
);
create policy "community names insert own" on public.community_names for insert to authenticated with check (id = auth.uid());
create policy "community names update own" on public.community_names for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke all on public.community_names from anon, authenticated;
grant select on public.community_names to anon, authenticated;
grant insert (id, full_name) on public.community_names to authenticated;
grant update (full_name) on public.community_names to authenticated;
