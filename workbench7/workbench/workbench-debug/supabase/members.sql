-- Community member list and "active" count. Run once in Supabase > SQL Editor, after rankings.sql.
create table if not exists public.member_seen (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  at timestamptz not null default now()
);
alter table public.member_seen enable row level security;
revoke all on public.member_seen from anon, authenticated;

create or replace function public.touch_seen() returns void
language sql security definer set search_path = public as $$
  insert into member_seen (user_id) select id from profiles where id = auth.uid()
  on conflict (user_id) do update set at = now();
$$;

-- Public facts only (never emails). Highest rank first.
create or replace function public.members()
returns table (username text, full_name text, id uuid, avatar_at timestamptz, points int, active boolean)
language sql security definer set search_path = public as $$
  select p.username, coalesce(nullif(d.full_name, ''), n.full_name, ''), p.id, p.avatar_at,
         coalesce(r.points, 10), coalesce(s.at > now() - interval '7 days', false)
  from profiles p
  left join profile_details d on d.id = p.id
  left join community_names n on n.id = p.id
  left join ranks r on r.user_id = p.id
  left join member_seen s on s.user_id = p.id
  order by coalesce(r.points, 10) desc, r.updated_at asc nulls last, p.username
  limit 500;
$$;
revoke all on function public.touch_seen(), public.members() from public;
grant execute on function public.touch_seen() to authenticated;
grant execute on function public.members() to anon, authenticated;
