-- Manual production schema change applied and verified on 2026-12-27 (edongne).
-- Profile-only phase. Do not activate SMS registration with this script.
begin;
set local lock_timeout='5s';
do $$ begin
  if not (select relrowsecurity from pg_class where oid='public.users'::regclass) then raise exception 'users RLS must be enabled'; end if;
  if not (select relrowsecurity from pg_class where oid='storage.objects'::regclass) then raise exception 'storage RLS must be enabled'; end if;
end $$;
alter table public.users alter column avatar_animal set default 'dog';
alter table public.users add column if not exists avatar_path text;
alter table public.users add constraint users_avatar_owned_path check (avatar_path is null or avatar_path ~ ('^' || id::text || '/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}[.]jpg$'));
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('avatars','avatars',true,1048576,array['image/jpeg']);
create policy "avatar member upload" on storage.objects for insert to authenticated with check (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text and name ~ ('^' || (select auth.uid())::text || '/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}[.]jpg$'));
create policy "avatar member delete" on storage.objects for delete to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "avatar member read own" on storage.objects for select to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
commit;
