-- Views count once per account, and another person's like always includes a view.
-- Run once in Supabase > SQL Editor. Safe to run again.
create table if not exists public.post_views (
  post_kind text not null,          -- 'build' or 'message'
  post_id   text not null,
  user_id   uuid not null references auth.users(id) on delete cascade,
  primary key (post_kind, post_id, user_id)
);
alter table public.post_views enable row level security;
revoke all on public.post_views from anon, authenticated;

-- Adds one view, unless the viewer owns the post or this account has already viewed it
create or replace function public.count_view(k text, pid text, viewer uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if k = 'build' then
    if not exists (select 1 from builds where id = pid::uuid and visibility = 'public' and not hidden
                   and owner is distinct from viewer) then return; end if;
  elsif k = 'message' then
    if not exists (select 1 from community_messages where id = pid::bigint and owner is distinct from viewer) then return; end if;
  else return;
  end if;
  if viewer is not null then
    insert into post_views values (k, pid, viewer) on conflict do nothing;
    if not found then return; end if;
  end if;
  if k = 'build' then update builds set views = views + 1 where id = pid::uuid;
  else update community_messages set views = views + 1 where id = pid::bigint; end if;
end $$;
revoke all on function public.count_view(text, text, uuid) from public, anon, authenticated;

create or replace function public.bump_views(kind text, ids text[]) returns void
language plpgsql security definer set search_path = public as $$
declare one text;
begin
  if coalesce(array_length(ids, 1), 0) > 50 then raise exception 'Too many posts at once.'; end if;
  foreach one in array coalesce(ids, '{}') loop perform count_view(kind, one, auth.uid()); end loop;
end $$;

create or replace function public.like_counts_view() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'build_likes' then perform count_view('build', new.build_id::text, new.user_id);
  else perform count_view('message', new.message_id::text, new.user_id); end if;
  return new;
end $$;
drop trigger if exists like_view on public.build_likes;
create trigger like_view after insert on public.build_likes for each row execute function public.like_counts_view();
drop trigger if exists like_view on public.community_likes;
create trigger like_view after insert on public.community_likes for each row execute function public.like_counts_view();

-- Repair old posts: everyone who liked someone else's post has seen it
insert into public.post_views
  select 'build', l.build_id::text, l.user_id from public.build_likes l join public.builds b on b.id = l.build_id where b.owner <> l.user_id
  union all
  select 'message', l.message_id::text, l.user_id from public.community_likes l join public.community_messages m on m.id = l.message_id where m.owner <> l.user_id
on conflict do nothing;
update public.builds b set views = greatest(views, (select count(*) from public.post_views v where v.post_kind = 'build' and v.post_id = b.id::text));
update public.community_messages m set views = greatest(views, (select count(*) from public.post_views v where v.post_kind = 'message' and v.post_id = m.id::text));
