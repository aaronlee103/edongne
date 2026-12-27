-- Apply only after inspecting the production schema and before enabling the signup hook/UI.
begin;

-- Phone-only accounts do not have an email. Existing addresses are retained.
alter table public.users alter column email drop not null;
alter table public.users alter column avatar_animal set default 'dog';
alter table public.users add column if not exists avatar_path text;
-- Use a controlled storage object path, never an arbitrary remote image URL.
do $$
begin
  if not exists (select 1 from pg_constraint where conname='users_avatar_owned_path' and conrelid='public.users'::regclass) then
    alter table public.users add constraint users_avatar_owned_path
      check (avatar_path is null or avatar_path ~ ('^' || id::text || '/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.jpg$'));
  end if;
end $$;

-- Manual review list: operators check residence by email, then approve a US number.
-- No public browser access. An exception allows a non-local area code, NOT bypassing SMS or mobile check.
create table if not exists public.local_signup_exceptions (
  phone text primary key check (phone ~ '^\+1[2-9][0-9]{2}[2-9][0-9]{6}$'),
  approved_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  check (expires_at > approved_at)
);
alter table public.local_signup_exceptions enable row level security;
revoke all on public.local_signup_exceptions from public, anon, authenticated;
grant select, insert, update, delete on public.local_signup_exceptions to service_role;

-- Create a member profile only after Supabase Auth actually verifies the phone.
-- A verified phone is stored exclusively in Auth, not the publicly readable members table.
create or replace function public.ensure_phone_member_profile()
returns void language plpgsql security definer set search_path = ''
as $$
declare
  member_id uuid := auth.uid();
  member_phone text;
  confirmed_at timestamptz;
begin
  if member_id is null then raise exception '로그인 후 이용해 주세요.'; end if;
  if exists (select 1 from public.users where id=member_id) then return; end if;
  select phone, phone_confirmed_at into member_phone, confirmed_at
    from auth.users where id=member_id;
  if member_phone is null or confirmed_at is null then
    raise exception '휴대전화 인증을 완료해 주세요.';
  end if;
  insert into public.users (id,email,nickname,role,avatar_animal,avatar_path)
    values (member_id,null,'이웃 ' || left(member_id::text,8),'user','dog',null)
    on conflict (id) do nothing;
end;
$$;
revoke all on function public.ensure_phone_member_profile() from public, anon;
grant execute on function public.ensure_phone_member_profile() to authenticated;

-- Private write permissions, publicly viewable profile photos (only in this dedicated bucket).
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
  values ('avatars','avatars',true,1048576,array['image/jpeg'])
  on conflict (id) do nothing;
drop policy if exists "avatar member upload" on storage.objects;
create policy "avatar member upload" on storage.objects for insert to authenticated
  with check (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text
    and name ~ ('^' || auth.uid()::text || '/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.jpg$'));
drop policy if exists "avatar member delete" on storage.objects;
create policy "avatar member delete" on storage.objects for delete to authenticated
  using (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "avatar member read own" on storage.objects;
create policy "avatar member read own" on storage.objects for select to authenticated
  using (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
commit;
