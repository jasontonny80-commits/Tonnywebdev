-- Run this migration in Supabase Dashboard > SQL Editor > New query.
-- Adds a signed-in community message board alongside public project sharing.
create table if not exists public.community_messages (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  message text not null check (char_length(message) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists community_messages_feed_idx on public.community_messages (created_at desc);
alter table public.community_messages enable row level security;
drop policy if exists "community messages readable" on public.community_messages;
drop policy if exists "community messages insert own" on public.community_messages;
drop policy if exists "community messages delete own" on public.community_messages;
create policy "community messages readable" on public.community_messages for select to anon, authenticated using (true);
create policy "community messages insert own" on public.community_messages for insert to authenticated with check (owner = auth.uid());
create policy "community messages delete own" on public.community_messages for delete to authenticated using (owner = auth.uid());
revoke all on public.community_messages from anon, authenticated;
grant select on public.community_messages to anon, authenticated;
grant insert (owner, message) on public.community_messages to authenticated;
grant delete on public.community_messages to authenticated;
