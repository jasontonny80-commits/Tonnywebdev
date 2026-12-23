-- Electrical Workbench: cloud schema for Supabase.
-- Paste this whole file into Supabase > SQL Editor > New query > Run. Safe to run once on a fresh project.

-- ============ Tables ============
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);

create table public.builds (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 80),
  data         jsonb not null check (octet_length(data::text) <= 100000),   -- about 100 KB cap
  visibility   text not null default 'private' check (visibility in ('private', 'public')),
  hidden       boolean not null default false,                              -- set by reports or by you; owner cannot change it
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index builds_owner_idx on public.builds (owner);
create index builds_feed_idx  on public.builds (published_at desc) where visibility = 'public' and not hidden;

create table public.build_shares (
  build_id   uuid not null references public.builds (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (build_id, user_id)
);
create index build_shares_user_idx on public.build_shares (user_id);

create table public.reports (
  id         bigint generated always as identity primary key,
  build_id   uuid not null references public.builds (id) on delete cascade,
  reporter   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason     text not null default '' check (char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  unique (build_id, reporter)
);

-- ============ Helper (avoids policy recursion between builds and build_shares) ============
create function public.is_build_owner(bid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.builds where id = bid and owner = auth.uid());
$$;

-- ============ Abuse limits ============
create function public.builds_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.builds where owner = new.owner) >= 50 then
      raise exception 'Cloud limit reached (50 builds). Delete one first.';
    end if;
  else
    new.updated_at := now();
  end if;
  if new.visibility = 'public' and (tg_op = 'INSERT' or old.visibility <> 'public') then
    if (select count(*) from public.builds
         where owner = new.owner and published_at > now() - interval '1 day') >= 10 then
      raise exception 'Daily publish limit reached (10). Try again tomorrow.';
    end if;
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger builds_guard before insert or update on public.builds
  for each row execute function public.builds_guard();

create function public.shares_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.user_id = (select owner from public.builds where id = new.build_id) then
    raise exception 'You already own this build.';
  end if;
  if (select count(*) from public.build_shares where build_id = new.build_id) >= 25 then
    raise exception 'A build can be shared with at most 25 people.';
  end if;
  return new;
end $$;
create trigger shares_guard before insert on public.build_shares
  for each row execute function public.shares_guard();

-- Three different people reporting a build hides it from the community until you review it.
create function public.reports_autohide() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.reports where build_id = new.build_id) >= 3 then
    update public.builds set hidden = true where id = new.build_id;
  end if;
  return new;
end $$;
create trigger reports_autohide after insert on public.reports
  for each row execute function public.reports_autohide();

-- ============ Row Level Security ============
alter table public.profiles     enable row level security;
alter table public.builds       enable row level security;
alter table public.build_shares enable row level security;
alter table public.reports      enable row level security;

-- profiles: usernames are public (emails live in auth.users and are never exposed)
create policy "profiles readable"   on public.profiles for select to anon, authenticated using (true);
create policy "profiles insert own" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- builds: read if you own it, it is public and not hidden, or it was shared with you
create policy "builds read" on public.builds for select to anon, authenticated using (
  owner = auth.uid()
  or (visibility = 'public' and not hidden)
  or exists (select 1 from public.build_shares s where s.build_id = builds.id and s.user_id = auth.uid())
);
create policy "builds insert own" on public.builds for insert to authenticated with check (owner = auth.uid());
create policy "builds update own" on public.builds for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "builds delete own" on public.builds for delete to authenticated using (owner = auth.uid());

-- shares: the owner manages them, the recipient can read (and drop) the ones addressed to them
create policy "shares read"   on public.build_shares for select to authenticated using (user_id = auth.uid() or public.is_build_owner(build_id));
create policy "shares insert" on public.build_shares for insert to authenticated with check (public.is_build_owner(build_id));
create policy "shares delete" on public.build_shares for delete to authenticated using (user_id = auth.uid() or public.is_build_owner(build_id));

-- reports: anyone signed in can file one; nobody can read them from the app (use the dashboard)
create policy "reports insert" on public.reports for insert to authenticated with check (reporter = auth.uid());

-- ============ Column-level privileges (so "hidden" and "owner" cannot be tampered with) ============
revoke all on public.profiles, public.builds, public.build_shares, public.reports from anon, authenticated;
grant select on public.profiles, public.builds to anon, authenticated;
grant insert (id, username) on public.profiles to authenticated;
grant update (username)     on public.profiles to authenticated;
grant insert (id, owner, name, data, visibility) on public.builds to authenticated;
grant update (name, data, visibility)            on public.builds to authenticated;
grant delete on public.builds to authenticated;
grant select, insert, delete on public.build_shares to authenticated;
grant insert (build_id, reason) on public.reports to authenticated;
revoke all on function public.is_build_owner(uuid) from public;
grant execute on function public.is_build_owner(uuid) to authenticated;

-- ============ Moderation from the dashboard (Table Editor or SQL Editor) ============
-- See reports:        select r.*, b.name, b.hidden from reports r join builds b on b.id = r.build_id order by r.created_at desc;
-- Hide a build:       update builds set hidden = true  where id = '...';
-- Restore a build:    update builds set hidden = false where id = '...';
-- Delete a build:     delete from builds where id = '...';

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

-- ============ Private profile details (name, level, plan) ============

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

-- ============ Community display names (level and plan stay private) ============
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

-- ============ Community likes and views ============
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

-- ============ Profile photos and build pictures ============

alter table public.profiles add column if not exists avatar_at timestamptz;   -- set when the person has a profile photo
alter table public.builds   add column if not exists image_at  timestamptz;   -- set when the build has a picture

grant update (avatar_at) on public.profiles to authenticated;
grant update (image_at)  on public.builds   to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars',      'avatars',      true, 204800, array['image/webp', 'image/jpeg', 'image/png']),
  ('build-images', 'build-images', true, 204800, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Files are stored as <your user id>/<file>. You can only write inside your own folder.
drop policy if exists "wb images read"   on storage.objects;
drop policy if exists "wb images insert" on storage.objects;
drop policy if exists "wb images update" on storage.objects;
drop policy if exists "wb images delete" on storage.objects;
create policy "wb images read"   on storage.objects for select to anon, authenticated
  using (bucket_id in ('avatars', 'build-images'));
create policy "wb images insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars', 'build-images') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wb images update" on storage.objects for update to authenticated
  using (bucket_id in ('avatars', 'build-images') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wb images delete" on storage.objects for delete to authenticated
  using (bucket_id in ('avatars', 'build-images') and (storage.foldername(name))[1] = auth.uid()::text);
