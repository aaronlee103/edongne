-- Newsroom: limited reporters, API keys, drafts, scheduled publishing, audit log.
-- Additive. Existing posts, URLs, roles and RLS policies are retained.
-- Every table below is reachable only by the server (service_role).
begin;
set local lock_timeout='5s';

-- The write guards on posts and comments call staff(). Without these grants every
-- server-side insert fails with "permission denied for schema edongne_private".
grant usage on schema edongne_private to service_role;
grant execute on function edongne_private.staff() to service_role;

alter table public.posts add column if not exists sources jsonb;
do $$ begin
  if not exists(select 1 from pg_constraint where conname='posts_sources_array') then
    alter table public.posts add constraint posts_sources_array check (sources is null or (jsonb_typeof(sources)='array' and jsonb_array_length(sources)<=20)) not valid;
  end if;
end $$;

create table public.article_reporters (
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(trim(name)) between 1 and 40),
  user_id uuid unique references public.users(id) on delete set null,
  active boolean not null default true,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.article_api_keys (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.article_reporters(id) on delete restrict,
  kind text not null default 'api' check(kind in ('api','oauth')),
  name text not null check(length(trim(name)) between 1 and 60),
  prefix text not null,
  key_hash text unique check(key_hash ~ '^[0-9a-f]{64}$'),
  can_publish boolean not null default false,
  daily_limit int not null default 10 check(daily_limit between 1 and 50),
  expires_at timestamptz,
  last_used_at timestamptz,
  window_start timestamptz,
  window_count int not null default 0,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  rotated_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references public.users(id) on delete set null,
  check(kind='oauth' or key_hash is not null)
);
create table public.article_oauth_codes (
  code_hash text primary key,
  reporter_id uuid not null references public.article_reporters(id) on delete cascade,
  client_id text not null, redirect_uri text not null, code_challenge text not null, resource text not null,
  can_publish boolean not null, daily_limit int not null,
  created_by uuid not null references public.users(id) on delete cascade,
  expires_at timestamptz not null, used_at timestamptz
);
create table public.article_oauth_tokens (
  token_hash text primary key,
  key_id uuid not null references public.article_api_keys(id) on delete cascade,
  kind text not null check(kind in ('access','refresh')),
  client_id text not null,
  expires_at timestamptz not null,
  replaced_at timestamptz,
  created_at timestamptz not null default now()
);
create index article_oauth_tokens_key on public.article_oauth_tokens(key_id);
create table public.article_meta (
  post_id uuid primary key references public.posts(id) on delete cascade,
  status text not null check(status in ('draft','scheduled','published','hidden','deleted')),
  reporter_id uuid references public.article_reporters(id) on delete set null,
  api_key_id uuid references public.article_api_keys(id) on delete set null,
  created_by uuid references public.users(id) on delete set null,
  region text not null check(region in ('NY','NJ','NYNJ')),
  scheduled_at timestamptz,
  published_at timestamptz,
  last_error text,
  title_key text not null, body_key text not null,
  idempotency_key text check(length(idempotency_key) between 1 and 120),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check(status<>'scheduled' or scheduled_at is not null)
);
create index article_meta_due on public.article_meta(scheduled_at) where status='scheduled';
create index article_meta_owner on public.article_meta(reporter_id,created_at desc);
create unique index article_meta_idempotency on public.article_meta(reporter_id,idempotency_key) where idempotency_key is not null;
create table public.article_images (
  url text primary key,
  reporter_id uuid references public.article_reporters(id) on delete set null,
  user_id uuid references public.users(id) on delete set null,
  api_key_id uuid references public.article_api_keys(id) on delete set null,
  source_hash text not null, width int not null, height int not null, bytes int not null,
  created_at timestamptz not null default now()
);
create index article_images_owner on public.article_images(reporter_id,source_hash);
create table public.article_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  action text not null,
  ok boolean not null,
  channel text not null check(channel in ('api','chatgpt','web','schedule','system')),
  post_id uuid references public.posts(id) on delete set null,
  reporter_id uuid references public.article_reporters(id) on delete set null,
  api_key_id uuid references public.article_api_keys(id) on delete set null,
  user_id uuid references public.users(id) on delete set null,
  title text, error_code text, message text, request_id text
);
create index article_events_time on public.article_events(created_at desc);
create index article_events_errors on public.article_events(created_at desc) where not ok;

do $$ declare t text; begin
  foreach t in array array['article_reporters','article_api_keys','article_oauth_codes','article_oauth_tokens','article_meta','article_images','article_events'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to service_role',t);
  end loop;
end $$;

create function public.newsroom_norm(t text) returns text language sql immutable set search_path='' as $$
select regexp_replace(lower(coalesce(t,'')),'[^0-9a-z가-힣]+','','g') $$;
-- The headline is the part before the first em dash (same convention as the site).
create function public.newsroom_title_key(t text) returns text language sql immutable set search_path='' as $$
select public.newsroom_norm(split_part(coalesce(t,''),'—',1)) $$;

create function public.newsroom_is_admin(uid uuid) returns boolean language sql stable set search_path='' as $$
select exists(select 1 from public.users where id=uid and role::text in ('super','editor')) $$;
create function public.newsroom_is_super(uid uuid) returns boolean language sql stable set search_path='' as $$
select exists(select 1 from public.users where id=uid and role::text='super') $$;
create function public.newsroom_reporter_ok(rid uuid) returns boolean language sql stable set search_path='' as $$
select exists(select 1 from public.article_reporters r left join public.member_access a on a.user_id=r.user_id
 where r.id=rid and r.active and not coalesce(a.blocked,false) and (a.suspended_until is null or a.suspended_until<=now())) $$;

-- Resolve a hashed bearer token. Returns null for anything unknown, expired or revoked.
create function public.newsroom_auth(p_hash text) returns jsonb language plpgsql set search_path='' as $$
declare k public.article_api_keys%rowtype; r public.article_reporters%rowtype;
begin
 select * into k from public.article_api_keys where kind='api' and key_hash=p_hash;
 if not found then
  select a.* into k from public.article_oauth_tokens t join public.article_api_keys a on a.id=t.key_id
   where t.token_hash=p_hash and t.kind='access' and t.expires_at>now();
  if not found then return null; end if;
 end if;
 if k.revoked_at is not null or (k.expires_at is not null and k.expires_at<=now()) or not public.newsroom_reporter_ok(k.reporter_id) then return null; end if;
 update public.article_api_keys set last_used_at=now(),
  window_count=case when window_start is null or window_start<now()-interval '1 minute' then 1 else window_count+1 end,
  window_start=case when window_start is null or window_start<now()-interval '1 minute' then now() else window_start end
  where id=k.id returning * into k;
 select * into r from public.article_reporters where id=k.reporter_id;
 return jsonb_build_object('key_id',k.id,'kind',k.kind,'reporter_id',r.id,'reporter_name',r.name,'user_id',r.user_id,
  'can_publish',k.can_publish,'daily_limit',k.daily_limit,'limited',k.window_count>60);
end $$;

-- The single write path. Re-checks identity, ownership and limits inside the
-- transaction, so a mistake in a route cannot widen a reporter's permissions.
create function public.newsroom_save(p jsonb) returns jsonb language plpgsql set search_path='' as $$
declare
 v_admin uuid := nullif(p->>'admin_id','')::uuid;
 v_reporter uuid := nullif(p->>'reporter_id','')::uuid;
 v_key public.article_api_keys%rowtype;
 v_id uuid := nullif(p->>'id','')::uuid;
 v_idem text := nullif(p->>'idempotency_key','');
 v_action text := p->>'action';
 v_title text := p->>'title'; v_content text := p->>'content';
 v_region text := p->>'region';
 v_when timestamptz := nullif(p->>'scheduled_at','')::timestamptz;
 v_town text; v_tkey text; v_bkey text; v_status text; v_dup uuid; v_user uuid;
 m public.article_meta%rowtype; o public.posts%rowtype;
begin
 if v_admin is not null then
  if not public.newsroom_is_admin(v_admin) then raise exception 'FORBIDDEN'; end if;
  v_reporter := null; v_user := v_admin;
 else
  if v_reporter is null or not public.newsroom_reporter_ok(v_reporter) then raise exception 'FORBIDDEN'; end if;
  select user_id into v_user from public.article_reporters where id=v_reporter;
  if nullif(p->>'key_id','') is not null then
   select * into v_key from public.article_api_keys where id=(p->>'key_id')::uuid and reporter_id=v_reporter and revoked_at is null and (expires_at is null or expires_at>now());
   if not found then raise exception 'FORBIDDEN'; end if;
  end if;
 end if;
 if v_action is null or v_action not in ('draft','publish','schedule','keep') then raise exception 'INVALID_ACTION'; end if;
 -- Serialises article writes so that two simultaneous requests cannot both pass
 -- the duplicate and daily-limit checks.
 perform pg_advisory_xact_lock(724190531);
 if v_idem is not null and v_id is null and v_reporter is not null then
  select * into m from public.article_meta where reporter_id=v_reporter and idempotency_key=v_idem;
  if found then return jsonb_build_object('id',m.post_id,'status',m.status,'version',m.version,'replayed',true); end if;
 end if;
 if v_id is not null then
  select * into m from public.article_meta where post_id=v_id for update;
  if not found then
   if v_admin is null then raise exception 'NOT_FOUND'; end if;
   raise exception 'NOT_MANAGED';
  end if;
  -- Do not reveal whether somebody else's article exists.
  if v_admin is null and m.reporter_id is distinct from v_reporter then raise exception 'NOT_FOUND'; end if;
  if m.status='deleted' or (v_admin is null and m.status='hidden') then raise exception 'LOCKED'; end if;
  if nullif(p->>'version','') is not null and (p->>'version')::int<>m.version then raise exception 'VERSION_CONFLICT'; end if;
  select * into o from public.posts where id=v_id for update;
  if v_admin is null and m.status='published' and v_action in ('draft','schedule') then raise exception 'UNPUBLISH_FORBIDDEN'; end if;
 elsif v_action='keep' then v_action:='draft';
 end if;
 v_status := case v_action when 'draft' then 'draft' when 'publish' then 'published' when 'schedule' then 'scheduled' else m.status end;
 if v_key.id is not null and not v_key.can_publish and v_status in ('published','scheduled') then raise exception 'PUBLISH_FORBIDDEN'; end if;
 if v_action='schedule' and (v_when is null or v_when<now()+interval '1 minute' or v_when>now()+interval '90 days') then raise exception 'INVALID_SCHEDULE'; end if;
 if v_title is null or length(trim(v_title)) not between 1 and 230 or v_content is null or length(trim(v_content)) not between 1 and 30000
   or v_region is null or v_region not in ('NY','NJ','NYNJ')
   or coalesce(p->>'category','') not in ('editor','neighborhood','realestate','living','legal','construction','finance','topic','info')
 then raise exception 'INVALID_ARTICLE'; end if;
 if v_admin is null and v_status in ('published','scheduled') and (jsonb_typeof(p->'sources') is distinct from 'array' or jsonb_array_length(p->'sources')=0) then raise exception 'SOURCES_REQUIRED'; end if;
 if v_id is null and v_key.id is not null and
  (select count(*) from public.article_meta where api_key_id=v_key.id and created_at >= (date_trunc('day',now() at time zone 'America/New_York') at time zone 'America/New_York'))>=v_key.daily_limit
 then raise exception 'DAILY_LIMIT'; end if;
 v_tkey := public.newsroom_title_key(v_title); v_bkey := md5(public.newsroom_norm(v_content));
 select x.id into v_dup from public.posts x left join public.article_meta y on y.post_id=x.id
  where x.type::text='magazine' and x.id is distinct from v_id and y.status is distinct from 'deleted'
   and coalesce(x.region,'ny') in ('ny','all')
   and (y.post_id is not null or x.published is distinct from false)
   and (coalesce(y.title_key,public.newsroom_title_key(x.title))=v_tkey or coalesce(y.body_key,md5(public.newsroom_norm(x.content)))=v_bkey)
  limit 1;
 if v_dup is not null then raise exception 'DUPLICATE_ARTICLE' using detail=v_dup::text; end if;
 v_town := case v_region when 'NY' then '뉴욕' when 'NJ' then '뉴저지' else '뉴욕·뉴저지' end;
 perform set_config('newsroom.write','1',true);
 if v_id is null then
  insert into public.posts(user_id,type,category,title,content,town,region,views,thumbnail,tags,published,sources)
  values(v_user,'magazine',(p->>'category')::public.post_category,trim(v_title),trim(v_content),v_town,'ny',0,nullif(p->>'thumbnail',''),
   (select array_agg(x) from jsonb_array_elements_text(case when jsonb_typeof(p->'tags')='array' then p->'tags' else '[]' end) x),
   v_status='published',case when jsonb_typeof(p->'sources')='array' then p->'sources' end) returning * into o;
  insert into public.article_meta(post_id,status,reporter_id,api_key_id,created_by,region,scheduled_at,published_at,title_key,body_key,idempotency_key)
  values(o.id,v_status,v_reporter,v_key.id,v_user,v_region,case when v_status='scheduled' then v_when end,case when v_status='published' then now() end,v_tkey,v_bkey,v_idem) returning * into m;
 else
  update public.posts set title=trim(v_title),content=trim(v_content),category=(p->>'category')::public.post_category,town=v_town,thumbnail=nullif(p->>'thumbnail',''),
   tags=(select array_agg(x) from jsonb_array_elements_text(case when jsonb_typeof(p->'tags')='array' then p->'tags' else '[]' end) x),
   sources=case when jsonb_typeof(p->'sources')='array' then p->'sources' end,
   published=(v_status='published'),
   created_at=case when v_status='published' and m.published_at is null then now() else created_at end
  where id=v_id returning * into o;
  update public.article_meta set status=v_status,region=v_region,title_key=v_tkey,body_key=v_bkey,version=version+1,updated_at=now(),last_error=null,
   scheduled_at=case when v_status='scheduled' then coalesce(v_when,scheduled_at) end,
   published_at=case when v_status='published' then coalesce(published_at,now()) else published_at end
  where post_id=v_id returning * into m;
 end if;
 insert into public.article_events(action,ok,channel,post_id,reporter_id,api_key_id,user_id,title,request_id)
 values(case when v_id is null then 'create_' else 'update_' end||m.status,true,coalesce(p->>'channel','web'),o.id,v_reporter,v_key.id,v_admin,left(o.title,300),left(p->>'request_id',80));
 return jsonb_build_object('id',o.id,'status',m.status,'version',m.version,'scheduled_at',m.scheduled_at,'replayed',false);
end $$;

create function public.newsroom_delete(p_id uuid,p_admin uuid,p_restore boolean) returns text language plpgsql set search_path='' as $$
declare m public.article_meta%rowtype; t text;
begin
 if not public.newsroom_is_admin(p_admin) then raise exception 'FORBIDDEN'; end if;
 select * into m from public.article_meta where post_id=p_id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if p_restore = (m.status<>'deleted') then return m.status; end if;
 perform set_config('newsroom.write','1',true);
 update public.posts set published=false,moderation_hidden=not p_restore where id=p_id returning title into t;
 update public.article_meta set status=case when not p_restore then 'deleted' when published_at is not null then 'hidden' else 'draft' end,scheduled_at=null,version=version+1,updated_at=now() where post_id=p_id returning * into m;
 insert into public.article_events(action,ok,channel,post_id,user_id,title) values(case when p_restore then 'restore' else 'delete' end,true,'web',p_id,p_admin,left(t,300));
 return m.status;
end $$;

-- Existing admin screens update posts directly. Keep the newsroom status in step,
-- and date a draft from the moment it first becomes public.
create function edongne_private.sync_article_meta() returns trigger language plpgsql security definer set search_path='' as $$
declare m public.article_meta%rowtype;
begin
 if coalesce(current_setting('newsroom.write',true),'')='1' then return new; end if;
 select * into m from public.article_meta where post_id=new.id;
 if not found then return new; end if;
 if new.published is distinct from false and old.published=false and m.published_at is null then new.created_at=now(); end if;
 update public.article_meta set
  status=case when new.published is distinct from false then 'published' when old.published is distinct from false then 'hidden' else status end,
  published_at=case when new.published is distinct from false then coalesce(published_at,now()) else published_at end,
  scheduled_at=case when new.published is distinct from false then null else scheduled_at end,
  title_key=public.newsroom_title_key(new.title),body_key=md5(public.newsroom_norm(new.content)),version=version+1,updated_at=now()
 where post_id=new.id;
 return new;
end $$;
create trigger edongne_sync_article before update of published,title,content on public.posts for each row when (new.type='magazine'::public.post_type) execute function edongne_private.sync_article_meta();

-- Community members may not attach editorial source lists.
create function edongne_private.guard_sources() returns trigger language plpgsql set search_path='' as $$
begin
 if current_user in ('authenticated','anon') and not edongne_private.staff() then
  if tg_op='INSERT' then new.sources=null; elsif new.sources is distinct from old.sources then raise exception '출처는 직접 변경할 수 없습니다.' using errcode='42501'; end if;
 end if;
 return new;
end $$;
create trigger edongne_guard_sources before insert or update on public.posts for each row execute function edongne_private.guard_sources();

create function public.newsroom_publish_due() returns int language plpgsql set search_path='' as $$
declare m record; n int:=0; t text;
begin
 for m in select a.* from public.article_meta a where a.status='scheduled' and a.scheduled_at<=now() order by a.scheduled_at limit 20 for update skip locked loop
  begin
   if m.reporter_id is not null and not public.newsroom_reporter_ok(m.reporter_id) then raise exception '기자 권한이 중지되어 발행하지 않았습니다.'; end if;
   perform set_config('newsroom.write','1',true);
   update public.posts set published=true,created_at=m.scheduled_at where id=m.post_id and not moderation_hidden returning title into t;
   if not found then raise exception '숨김 처리된 기사입니다.'; end if;
   update public.article_meta set status='published',published_at=now(),scheduled_at=null,version=version+1,updated_at=now() where post_id=m.post_id;
   insert into public.article_events(action,ok,channel,post_id,reporter_id,api_key_id,title) values('scheduled_publish',true,'schedule',m.post_id,m.reporter_id,m.api_key_id,left(t,300));
   n:=n+1;
  exception when others then
   update public.article_meta set status='draft',scheduled_at=null,last_error=left(sqlerrm,300),version=version+1,updated_at=now() where post_id=m.post_id;
   insert into public.article_events(action,ok,channel,post_id,reporter_id,api_key_id,error_code,message) values('scheduled_publish',false,'schedule',m.post_id,m.reporter_id,m.api_key_id,'SCHEDULE_FAILED',left(sqlerrm,300));
  end;
 end loop;
 return n;
end $$;

-- Revoking stops the key and returns its waiting articles to drafts.
create function public.newsroom_revoke_key(p_id uuid,p_admin uuid) returns int language plpgsql set search_path='' as $$
declare k public.article_api_keys%rowtype; n int;
begin
 if not public.newsroom_is_super(p_admin) then raise exception 'FORBIDDEN'; end if;
 update public.article_api_keys set revoked_at=now(),revoked_by=p_admin where id=p_id and revoked_at is null returning * into k;
 if not found then raise exception 'NOT_FOUND'; end if;
 delete from public.article_oauth_tokens where key_id=p_id;
 update public.article_meta set status='draft',scheduled_at=null,last_error='인증키가 폐기되어 예약이 취소되었습니다.',version=version+1,updated_at=now() where api_key_id=p_id and status='scheduled';
 get diagnostics n=row_count;
 insert into public.article_events(action,ok,channel,reporter_id,api_key_id,user_id,message) values('key_revoke',true,'system',k.reporter_id,k.id,p_admin,k.name||' ('||k.prefix||') · 예약 취소 '||n||'건');
 return n;
end $$;
-- Reissue: the previous secret stops working in the same transaction.
create function public.newsroom_rotate_key(p_id uuid,p_admin uuid,p_hash text,p_prefix text) returns void language plpgsql set search_path='' as $$
declare k public.article_api_keys%rowtype;
begin
 if not public.newsroom_is_super(p_admin) then raise exception 'FORBIDDEN'; end if;
 update public.article_api_keys set key_hash=p_hash,prefix=p_prefix,rotated_at=now(),last_used_at=null where id=p_id and kind='api' and revoked_at is null returning * into k;
 if not found then raise exception 'NOT_FOUND'; end if;
 insert into public.article_events(action,ok,channel,reporter_id,api_key_id,user_id,message) values('key_reissue',true,'system',k.reporter_id,k.id,p_admin,k.name||' ('||p_prefix||')');
end $$;

-- OAuth: exchange a one-time code, or a refresh token, for hashed tokens.
create function public.newsroom_oauth_exchange(p_code text,p_client text,p_redirect text,p_challenge text,p_resource text,p_access text,p_refresh text) returns jsonb language plpgsql set search_path='' as $$
declare c public.article_oauth_codes%rowtype; k uuid;
begin
 update public.article_oauth_codes set used_at=now() where code_hash=p_code and used_at is null and expires_at>now() returning * into c;
 if not found or c.client_id<>p_client or c.redirect_uri<>p_redirect or c.code_challenge<>p_challenge or c.resource<>p_resource or not public.newsroom_reporter_ok(c.reporter_id) then return null; end if;
 insert into public.article_api_keys(reporter_id,kind,name,prefix,can_publish,daily_limit,created_by) values(c.reporter_id,'oauth','ChatGPT 연결','ChatGPT',c.can_publish,c.daily_limit,c.created_by) returning id into k;
 insert into public.article_oauth_tokens(token_hash,key_id,kind,client_id,expires_at) values(p_access,k,'access',c.client_id,now()+interval '1 hour'),(p_refresh,k,'refresh',c.client_id,now()+interval '180 days');
 insert into public.article_events(action,ok,channel,reporter_id,api_key_id,user_id,message) values('chatgpt_connect',true,'system',c.reporter_id,k,c.created_by,'ChatGPT 연결 승인');
 return jsonb_build_object('can_publish',c.can_publish);
end $$;
create function public.newsroom_oauth_refresh(p_old text,p_client text,p_access text,p_refresh text) returns jsonb language plpgsql set search_path='' as $$
declare t public.article_oauth_tokens%rowtype; k public.article_api_keys%rowtype;
begin
 select * into t from public.article_oauth_tokens where token_hash=p_old and kind='refresh' for update;
 -- A short grace period tolerates a client retrying after a lost response.
 if not found or t.client_id<>p_client or t.expires_at<=now() or (t.replaced_at is not null and t.replaced_at<now()-interval '2 minutes') then return null; end if;
 select * into k from public.article_api_keys where id=t.key_id and revoked_at is null;
 if not found or not public.newsroom_reporter_ok(k.reporter_id) then return null; end if;
 update public.article_oauth_tokens set replaced_at=coalesce(replaced_at,now()) where token_hash=p_old;
 delete from public.article_oauth_tokens where key_id=k.id and (expires_at<now()-interval '1 day' or replaced_at<now()-interval '1 day');
 insert into public.article_oauth_tokens(token_hash,key_id,kind,client_id,expires_at) values(p_access,k.id,'access',p_client,now()+interval '1 hour'),(p_refresh,k.id,'refresh',p_client,now()+interval '180 days');
 return jsonb_build_object('can_publish',k.can_publish);
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'newsroom\_%' loop
    execute format('revoke all on function %s from public,anon,authenticated',f);
    execute format('grant execute on function %s to service_role',f);
  end loop;
end $$;
revoke all on function edongne_private.sync_article_meta(),edongne_private.guard_sources() from public;
commit;
