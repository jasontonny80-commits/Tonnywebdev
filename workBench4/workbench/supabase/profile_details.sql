-- Electrical Workbench: private profile details (name, level, plan).
-- Run once in Supabase > SQL Editor > New query > Run. Safe to run again.
-- The public username stays in public.profiles. Name, level and plan live here and
-- can only be read by their owner, so they never show up in the community.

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
