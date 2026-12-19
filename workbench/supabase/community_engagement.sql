-- Electrical Workbench: likes and views for community posts (published builds and messages).
-- Run once in Supabase > SQL Editor > New query > Run. Safe to run again.

-- ============ Views counters ============
alter table public.builds             add column if not exists views integer not null default 0;
alter table public.community_messages add column if not exists views integer not null default 0;

-- ============ Likes (one like per person per post) ============
create table if not exists public.build_likes (
  build_id   uuid not null references public.builds (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (build_id, user_id)
);
create table if not exists public.community_likes (
  message_id bigint not null references public.community_messages (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

alter table public.build_likes   enable row level security;
alter table public.community_likes enable row level security;

drop policy if exists "build likes read"    on public.build_likes;
drop policy if exists "build likes insert"  on public.build_likes;
drop policy if exists "build likes delete"  on public.build_likes;
drop policy if exists "message likes read"   on public.community_likes;
drop policy if exists "message likes insert" on public.community_likes;
drop policy if exists "message likes delete" on public.community_likes;

create policy "build likes read"   on public.build_likes for select to anon, authenticated using (true);
create policy "build likes insert" on public.build_likes for insert to authenticated with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.builds b
    where b.id = build_id
      and (
        public.is_build_owner(b.id)
        or (b.visibility = 'public' and not b.hidden)
      )
  )
);
create policy "build likes delete" on public.build_likes for delete to authenticated using (user_id = auth.uid());

create policy "message likes read"   on public.community_likes for select to anon, authenticated using (true);
create policy "message likes insert" on public.community_likes for insert to authenticated with check (user_id = auth.uid());
create policy "message likes delete" on public.community_likes for delete to authenticated using (user_id = auth.uid());

revoke all on public.build_likes, public.community_likes from anon, authenticated;
grant select on public.build_likes, public.community_likes to anon, authenticated;
grant insert (build_id, user_id)   on public.build_likes   to authenticated;
grant insert (message_id, user_id) on public.community_likes to authenticated;
grant delete on public.build_likes, public.community_likes to authenticated;

-- ============ Count views (the app sends each post at most once per device) ============
create or replace function public.bump_views(kind text, ids text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(array_length(ids, 1), 0) > 50 then
    raise exception 'Too many posts at once.';
  end if;
  if kind = 'build' then
    update public.builds set views = views + 1
     where id = any (ids::uuid[]) and visibility = 'public' and not hidden;
  elsif kind = 'message' then
    update public.community_messages set views = views + 1
     where id = any (ids::bigint[]);
  end if;
end $$;
revoke all on function public.bump_views(text, text[]) from public;
grant execute on function public.bump_views(text, text[]) to anon, authenticated;
