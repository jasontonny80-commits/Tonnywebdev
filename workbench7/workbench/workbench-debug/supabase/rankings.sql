-- Rank points. Run once in Supabase > SQL Editor, after setup_all.sql. Safe to run again.
create table if not exists public.ranks (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  points int not null default 10,
  updated_at timestamptz not null default now()
);
create table if not exists public.rank_awards (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  parts jsonb not null
);
alter table public.ranks enable row level security;
alter table public.rank_awards enable row level security;
drop policy if exists ranks_read on public.ranks;
create policy ranks_read on public.ranks for select using (true);
-- Nobody can write from the app: only the server function below, called by the Edge Function.
revoke all on public.ranks, public.rank_awards from anon, authenticated;
grant select on public.ranks to anon, authenticated;

create or replace function public.award_points(uid uuid, cnt jsonb, weights jsonb, marks int)
returns table (gain int, total int) language plpgsql security definer set search_path = public as $$
declare best int; g int; t int;
begin
  insert into ranks (user_id) values (uid) on conflict do nothing;
  select points into t from ranks where user_id = uid for update;
  select coalesce(max(s), 0) into best from (
    select sum((weights->>k.key)::int * least(k.value::int, coalesce((a.parts->>k.key)::int, 0))) as s
    from rank_awards a, jsonb_each_text(cnt) k where a.user_id = uid group by a.id) x;
  g := greatest(marks - best, 0);
  if g > 0 then
    insert into rank_awards (user_id, parts) values (uid, cnt);
    update ranks set points = points + g, updated_at = now() where user_id = uid returning points into t;
  end if;
  return query select g, t;
end $$;
revoke all on function public.award_points(uuid, jsonb, jsonb, int) from public, anon, authenticated;
grant execute on function public.award_points(uuid, jsonb, jsonb, int) to service_role;
