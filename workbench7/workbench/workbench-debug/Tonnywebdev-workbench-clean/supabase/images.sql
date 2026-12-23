-- Electrical Workbench: profile photos and build pictures.
-- Run once in Supabase > SQL Editor > New query > Run. Safe to run again.
-- Pictures live in Storage (1 GB on the free plan, separate from the 500 MB database).
-- The app shrinks every picture before upload, and these buckets also refuse files over 200 KB.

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
