-- Apply after profile-avatars-applied.sql. Validate against production schema first.
-- Transactional, non-destructive: existing profiles/posts are retained.
begin;
set local lock_timeout='5s';
create schema if not exists edongne_private;
revoke all on schema edongne_private from public;
grant usage on schema edongne_private to anon,authenticated;

create table public.member_access (
  user_id uuid primary key references public.users(id) on delete cascade,
  status text not null default 'unsubmitted' check(status in ('unsubmitted','pending','approved','rejected')),
  local_state text check(local_state in ('NY','NJ')),
  town text check(length(town)<=100),
  social text check(length(social)<=300),
  introduction text check(length(introduction)<=500),
  policy_at timestamptz,
  applied_at timestamptz,
  reviewed_at timestamptz,
  grandfathered boolean not null default false,
  points_adjustment integer not null default 0 check(points_adjustment between -1000000 and 1000000),
  suspended_until timestamptz,
  blocked boolean not null default false
);
alter table public.member_access enable row level security;
create table public.member_actions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  actor_id uuid references public.users(id) on delete set null,
  action text not null,
  reason text not null check(length(reason) between 1 and 500),
  delta integer not null default 0,
  created_at timestamptz not null default now()
);
create index member_actions_user_time on public.member_actions(user_id,created_at desc);
alter table public.member_actions enable row level security;
create table public.member_visits (
  user_id uuid not null references public.users(id) on delete cascade,
  day date not null,
  primary key(user_id,day)
);
alter table public.member_visits enable row level security;
alter table public.posts add column if not exists moderation_hidden boolean not null default false;
alter table public.comments add column if not exists moderation_hidden boolean not null default false;
alter table public.comments add column if not exists updated_at timestamptz;
create index if not exists member_comments_user_created on public.comments(user_id,created_at);
create index if not exists member_posts_user_created on public.posts(user_id,created_at);
create index if not exists member_votes_post_value on public.votes(post_id,value);
-- Preserve existing member privileges; newly registered members start in application state.
insert into public.member_access(user_id,status,grandfathered,reviewed_at)
select id,'approved',true,now() from public.users on conflict do nothing;
create function edongne_private.init_member() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.member_access(user_id) values(new.id) on conflict do nothing; return new; end $$;
create trigger edongne_member_init after insert on public.users for each row execute function edongne_private.init_member();

create function edongne_private.staff() returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from public.users where id=auth.uid() and role::text in ('super','editor')) $$;
create function edongne_private.superuser() returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from public.users where id=auth.uid() and role::text='super') $$;
-- A profile is never an authorization credential. Protect all non-profile columns
-- from client updates, even if another legacy permissive RLS policy exists.
create function edongne_private.guard_user() returns trigger language plpgsql set search_path='' as $$
begin
 if current_user not in ('authenticated','anon') then return new; end if;
 if tg_op='INSERT' then
   if auth.uid() is null or new.id<>auth.uid() or new.role::text<>'user' or new.phone is not null or new.email is distinct from (auth.jwt()->>'email') then
     raise exception '회원 프로필을 생성할 권한이 없습니다.' using errcode='42501';
   end if;
   new.created_at=now(); new.region=null; new.avatar_animal='dog';
 elsif edongne_private.superuser() and old.id<>auth.uid() then
   if (to_jsonb(new)-array['role','region']) is distinct from (to_jsonb(old)-array['role','region']) then
     raise exception '관리자가 변경할 수 있는 필드가 아닙니다.' using errcode='42501';
   end if;
 elsif old.id<>auth.uid() or (to_jsonb(new)-array['nickname','avatar_animal','avatar_type','avatar_path','default_region']) is distinct from (to_jsonb(old)-array['nickname','avatar_animal','avatar_type','avatar_path','default_region']) then
   raise exception '회원 권한과 가입 정보는 직접 변경할 수 없습니다.' using errcode='42501';
 end if;
 return new;
end $$;
create trigger edongne_guard_user before insert or update on public.users for each row execute function edongne_private.guard_user();

create function edongne_private.promo(t text) returns boolean language sql immutable set search_path='' as $$
select coalesce(t,'') ~ '^[[:space:]]*(\[(뉴욕|뉴저지)\][[:space:]]*)?\[업체홍보\]' $$;
create function edongne_private.score(uid uuid) returns table(posts integer,comments integer,points integer) language sql stable security definer set search_path='' as $$
with p as (select count(*)::int n,coalesce(sum(least(cnt,5)),0)::int capped from
 (select count(*)::int cnt from public.posts where user_id=uid and type::text='community' and published is distinct from false and not moderation_hidden and not edongne_private.promo(title) group by (created_at at time zone 'America/New_York')::date) d),
 c as (select coalesce(sum(cnt),0)::int n,coalesce(sum(least(cnt,10)),0)::int capped from
 (select count(*)::int cnt from public.comments c join public.posts p on p.id=c.post_id where c.user_id=uid and p.type::text='community' and p.published is distinct from false and not p.moderation_hidden and not c.moderation_hidden and not edongne_private.promo(p.title) group by (c.created_at at time zone 'America/New_York')::date) d),
 likes as (select coalesce(sum(least(cnt,10)),0)::int n from
 (select count(*)::int cnt from public.votes v join public.posts p on p.id=v.post_id where p.user_id=uid and v.user_id<>uid and v.value=1 and p.type::text='community' and p.published is distinct from false and not p.moderation_hidden and not edongne_private.promo(p.title) group by p.id) d),
 visits as (select count(*)::int n from public.member_visits where user_id=uid)
select (select count(*)::int from public.posts where user_id=uid and type::text='community' and published is distinct from false and not moderation_hidden and not edongne_private.promo(title)), c.n,
 p.capped*5+c.capped*2+likes.n*2+visits.n+coalesce((select points_adjustment from public.member_access where user_id=uid),0)
from p,c,likes,visits $$;

create function edongne_private.can_participate() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (edongne_private.staff() or exists(select 1 from public.member_access where user_id=auth.uid() and status='approved' and not blocked and (suspended_until is null or suspended_until<=now()))) $$;
create function edongne_private.can_post(cat text, title text) returns boolean language plpgsql stable security definer set search_path='' as $$
declare a public.member_access%rowtype; r text; joined timestamptz; s record;
begin
 if edongne_private.staff() then return true; end if;
 if not edongne_private.can_participate() then return false; end if;
 select role::text,created_at into r,joined from public.users where id=auth.uid();
 select * into a from public.member_access where user_id=auth.uid();
 if r='business' then return true; end if;
 if edongne_private.promo(title) then return false; end if;
 if cat not in ('free','qna','info','housing','buysell','jobs','topic') then return false; end if;
 if a.grandfathered then return true; end if;
 select * into s from edongne_private.score(auth.uid());
 return greatest(joined,a.reviewed_at) <= now()-interval '30 days' and s.comments>=5 and s.points>=case when cat in ('housing','buysell','jobs') then 100 else 20 end;
end $$;
create function edongne_private.guard_post() returns trigger language plpgsql set search_path='' as $$
begin
 if current_user not in ('authenticated','anon') or edongne_private.staff() then return new; end if;
 if tg_op='INSERT' then
   if new.user_id is distinct from auth.uid() or new.type::text<>'community' or new.moderation_hidden or not edongne_private.can_post(new.category::text,new.title) then
     raise exception '현재 글쓰기 권한이 없습니다.' using errcode='42501';
   end if;
   new.created_at=now(); new.views=0;
 elsif old.user_id is distinct from auth.uid() or old.type::text<>'community' then
   raise exception '본인 커뮤니티 글만 수정할 수 있습니다.' using errcode='42501';
 else
   if old.moderation_hidden or not edongne_private.can_participate() or (to_jsonb(new)-array['title','content','category','image_url','published']) is distinct from (to_jsonb(old)-array['title','content','category','image_url','published']) or (old.published=false and new.published is distinct from false) then
     raise exception '게시글 상태나 권한을 변경할 수 없습니다.' using errcode='42501';
   end if;
   if (new.category is distinct from old.category or edongne_private.promo(new.title) is distinct from edongne_private.promo(old.title)) and not edongne_private.can_post(new.category::text,new.title) then
     raise exception '이 게시판에 글을 쓸 수 없습니다.' using errcode='42501';
   end if;
 end if;
 if length(trim(new.title)) not between 1 and 200 or length(trim(new.content)) not between 1 and 10000 then raise exception '제목 또는 본문 길이를 확인해 주세요.'; end if;
 return new;
end $$;
create trigger edongne_guard_post before insert or update on public.posts for each row execute function edongne_private.guard_post();
create function edongne_private.guard_comment() returns trigger language plpgsql set search_path='' as $$
begin
 if current_user not in ('authenticated','anon') or edongne_private.staff() then return new; end if;
 if not edongne_private.can_participate() or new.user_id is distinct from auth.uid() then raise exception '댓글 활동 권한이 없습니다.' using errcode='42501'; end if;
 if tg_op='INSERT' then
   if new.moderation_hidden or (new.parent_id is not null and not exists(select 1 from public.comments c where c.id=new.parent_id and c.post_id=new.post_id and not c.moderation_hidden)) then raise exception '잘못된 댓글 상태입니다.'; end if;
   new.created_at=now();new.updated_at=null;
 else
   if old.user_id is distinct from auth.uid() or old.moderation_hidden or (to_jsonb(new)-array['content','moderation_hidden','updated_at']) is distinct from (to_jsonb(old)-array['content','moderation_hidden','updated_at']) then raise exception '본인 댓글만 수정할 수 있습니다.' using errcode='42501'; end if;
   new.updated_at=now();
 end if;
 if length(trim(new.content)) not between 1 and 2000 then raise exception '댓글 길이를 확인해 주세요.'; end if;
 return new;
end $$;
create trigger edongne_guard_comment before insert or update on public.comments for each row execute function edongne_private.guard_comment();

-- Restrictive policies AND legacy permissive policies, preventing legacy-policy bypass.
create policy edongne_user_update_allow on public.users for update to authenticated using (id=auth.uid() or edongne_private.superuser()) with check (id=auth.uid() or edongne_private.superuser());
create policy edongne_user_update_limit on public.users as restrictive for update to authenticated using (id=auth.uid() or edongne_private.superuser()) with check (id=auth.uid() or edongne_private.superuser());
create policy edongne_user_no_hard_delete on public.users as restrictive for delete to anon,authenticated using(false);
create policy edongne_post_visibility on public.posts as restrictive for select to anon,authenticated using ((published is distinct from false and not moderation_hidden) or (user_id=auth.uid() and type::text='community' and not moderation_hidden) or edongne_private.staff());
create policy edongne_post_insert_allow on public.posts for insert to authenticated with check (user_id=auth.uid());
create policy edongne_post_insert_limit on public.posts as restrictive for insert to authenticated with check (user_id=auth.uid() and (edongne_private.staff() or (type::text='community' and not moderation_hidden and edongne_private.can_post(category::text,title))));
create policy edongne_post_update_allow on public.posts for update to authenticated using (edongne_private.staff() or (type::text='community' and user_id=auth.uid())) with check (edongne_private.staff() or (type::text='community' and user_id=auth.uid()));
create policy edongne_post_update_limit on public.posts as restrictive for update to authenticated using (edongne_private.staff() or (type::text='community' and user_id=auth.uid() and not moderation_hidden and edongne_private.can_participate())) with check (edongne_private.staff() or (type::text='community' and user_id=auth.uid() and not moderation_hidden and edongne_private.can_participate()));
create policy edongne_post_no_hard_delete on public.posts as restrictive for delete to anon,authenticated using(false);
create policy edongne_comment_visibility on public.comments as restrictive for select to anon,authenticated using (edongne_private.staff() or user_id=auth.uid() or (not moderation_hidden and exists(select 1 from public.posts p where p.id=post_id and p.published is distinct from false and not p.moderation_hidden)));
create policy edongne_comment_insert_limit on public.comments as restrictive for insert to authenticated with check (user_id=auth.uid() and edongne_private.can_participate() and not moderation_hidden and exists(select 1 from public.posts p where p.id=post_id and p.published is distinct from false and not p.moderation_hidden));
create policy edongne_comment_update on public.comments for update to authenticated using(edongne_private.staff() or user_id=auth.uid()) with check(edongne_private.staff() or user_id=auth.uid());
create policy edongne_comment_update_limit on public.comments as restrictive for update to authenticated using(edongne_private.staff() or (user_id=auth.uid() and not moderation_hidden and edongne_private.can_participate())) with check(edongne_private.staff() or (user_id=auth.uid() and edongne_private.can_participate()));
create policy edongne_comment_no_hard_delete on public.comments as restrictive for delete to anon,authenticated using(false);
create policy edongne_vote_limit on public.votes as restrictive for insert to authenticated with check (user_id=auth.uid() and edongne_private.can_participate() and exists(select 1 from public.posts p where p.id=post_id and p.user_id is distinct from auth.uid() and p.published is distinct from false and not p.moderation_hidden));
create policy edongne_vote_delete_limit on public.votes as restrictive for delete to authenticated using(user_id=auth.uid());
create policy edongne_vote_update_limit on public.votes as restrictive for update to authenticated using(user_id=auth.uid() and edongne_private.can_participate()) with check(user_id=auth.uid() and edongne_private.can_participate() and exists(select 1 from public.posts p where p.id=post_id and p.user_id is distinct from auth.uid() and p.published is distinct from false and not p.moderation_hidden));
create policy edongne_report_insert_limit on public.reports as restrictive for insert to authenticated with check (reporter_id=auth.uid() and status::text='pending' and length(trim(reason)) between 1 and 500);
create policy edongne_report_select_limit on public.reports as restrictive for select to anon,authenticated using (reporter_id=auth.uid() or edongne_private.staff());
create policy edongne_report_update on public.reports for update to authenticated using(edongne_private.staff()) with check(edongne_private.staff());
create policy edongne_report_update_limit on public.reports as restrictive for update to authenticated using(edongne_private.staff()) with check(edongne_private.staff());

create policy member_access_read on public.member_access for select to authenticated using(user_id=auth.uid() or edongne_private.staff());
create policy member_actions_read on public.member_actions for select to authenticated using(user_id=auth.uid() or edongne_private.staff());
revoke all on public.member_access,public.member_actions,public.member_visits from anon,authenticated;
grant select on public.member_access,public.member_actions to authenticated;
-- Avoid leakage of private profile contact fields through the public users table.
revoke select on public.users from public,anon,authenticated;
revoke select(email,phone) on public.users from public,anon,authenticated;
grant select(id,nickname,avatar_animal,avatar_type,avatar_path,role,region,created_at,default_region) on public.users to anon,authenticated;

create function edongne_private.application(s text,t text,social_handle text,intro text,agreed boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception '이메일 확인이 필요합니다.'; end if;
 if s is null or s not in ('NY','NJ') or not coalesce(agreed,false) or length(trim(coalesce(t,''))) not between 1 and 100 or length(coalesce(social_handle,''))>300 or length(coalesce(intro,''))>500 then raise exception '신청 정보를 확인해 주세요.'; end if;
 update public.member_access set local_state=s,town=trim(t),social=nullif(trim(social_handle),''),introduction=nullif(trim(intro),''),policy_at=now(),applied_at=now(),status='pending' where user_id=auth.uid() and status in ('unsubmitted','rejected') and not blocked;
 if not found then raise exception '이미 신청했거나 승인된 회원입니다.'; end if;
end $$;
create function edongne_private.visit() returns void language plpgsql security definer set search_path='' as $$
 begin if edongne_private.can_participate() then insert into public.member_visits values(auth.uid(),(now() at time zone 'America/New_York')::date) on conflict do nothing; end if; end $$;
create function edongne_private.my_status() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a record; s record; joined timestamptz; r text;
begin
 if auth.uid() is null then return null; end if;
 select * into a from public.member_access where user_id=auth.uid();
 if not found then return null; end if;
 select * into s from edongne_private.score(auth.uid());
 select role::text,created_at into r,joined from public.users where id=auth.uid();
 return jsonb_build_object('status',a.status,'local_state',a.local_state,'town',a.town,'grandfathered',a.grandfathered,'suspended_until',a.suspended_until,'blocked',a.blocked,'role',r,'joined_at',joined,'points',s.points,'posts',s.posts,'comments',s.comments,'can_comment',edongne_private.can_participate(),'can_post',edongne_private.can_post('free','x'),'can_trade',edongne_private.can_post('housing','x'),'can_promote',edongne_private.can_post('info','[업체홍보] x'));
end $$;
create function edongne_private.scores(ids uuid[]) returns table(user_id uuid,posts int,comments int,points int) language sql stable security definer set search_path='' as $$
select u.id,s.posts,s.comments,greatest(s.points,0) from (select distinct x as id from unnest(ids) x limit 30) u join public.users p on p.id=u.id cross join lateral edongne_private.score(u.id) s $$;
-- Staff directory is the only browser-accessible route to email and application details.
create function edongne_private.admin_members(q text,offset_n int,limit_n int,filter_status text) returns table(id uuid,nickname text,email text,role text,region text,created_at timestamptz,status text,local_state text,town text,social text,introduction text,applied_at timestamptz,grandfathered boolean,points int,posts int,comments int,suspended_until timestamptz,blocked boolean,total bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if not edongne_private.staff() then raise exception '관리자만 조회할 수 있습니다.' using errcode='42501'; end if;
 return query select u.id,u.nickname,u.email,u.role::text,u.region::text,u.created_at,a.status,a.local_state,a.town,a.social,a.introduction,a.applied_at,a.grandfathered,s.points,s.posts,s.comments,a.suspended_until,a.blocked,count(*) over()
 from public.users u join public.member_access a on a.user_id=u.id cross join lateral edongne_private.score(u.id) s
 where (coalesce(q,'')='' or u.nickname ilike '%'||left(q,100)||'%' or u.email ilike '%'||left(q,100)||'%' or u.id::text=q) and (coalesce(filter_status,'all')='all' or a.status=filter_status or (filter_status='restricted' and (a.blocked or a.suspended_until>now())))
 order by (a.status='pending') desc,u.created_at desc,u.id limit least(greatest(coalesce(limit_n,25),1),100) offset greatest(coalesce(offset_n,0),0);
end $$;
create function edongne_private.admin_action(target uuid,action_name text,reason_text text,delta_n int default 0) returns void language plpgsql security definer set search_path='' as $$
declare a public.member_access%rowtype; target_role text; effective_score int;
begin
 if not edongne_private.staff() or target=auth.uid() or length(trim(coalesce(reason_text,''))) not between 1 and 500 then raise exception '관리 권한 또는 사유를 확인해 주세요.' using errcode='42501'; end if;
 select role::text into target_role from public.users where id=target;
 if target_role in ('super','editor') or target_role is null then raise exception '관리자 계정은 커뮤니티 제재 대상이 아닙니다.'; end if;
 select * into a from public.member_access where user_id=target for update;
 if not found then raise exception '회원을 찾을 수 없습니다.'; end if;
 if action_name in ('approve','reject') and a.status<>'pending' then raise exception '승인 대기 상태의 회원만 심사할 수 있습니다.'; end if;
 if action_name='approve' then update public.member_access set status='approved',reviewed_at=now() where user_id=target and status='pending';
 elsif action_name='reject' then update public.member_access set status='rejected',reviewed_at=now() where user_id=target and status='pending';
 elsif action_name='warn' then null;
 elsif action_name='adjust' then
   if delta_n is null or delta_n=0 or abs(delta_n)>1000 then raise exception '포인트 범위를 확인해 주세요.'; end if;
   update public.member_access set points_adjustment=points_adjustment+delta_n where user_id=target;
   if delta_n<0 then
     select points into effective_score from edongne_private.score(target);
     if effective_score<=-50 then update public.member_access set blocked=true where user_id=target;
     elsif effective_score<=-30 then update public.member_access set suspended_until=greatest(suspended_until,now()+interval '7 days') where user_id=target;
     elsif effective_score<=-10 then update public.member_access set suspended_until=greatest(suspended_until,now()+interval '1 day') where user_id=target; end if;
   end if;
 elsif action_name='suspend1' then update public.member_access set suspended_until=greatest(suspended_until,now()+interval '1 day') where user_id=target;
 elsif action_name='suspend7' then update public.member_access set suspended_until=greatest(suspended_until,now()+interval '7 days') where user_id=target;
 elsif action_name='block' then update public.member_access set blocked=true where user_id=target;
 elsif action_name='restore' then update public.member_access set blocked=false,suspended_until=null where user_id=target;
 elsif action_name='business' then
   if not edongne_private.superuser() or a.status<>'approved' then raise exception '승인된 회원만 슈퍼관리자가 업체회원으로 등록할 수 있습니다.'; end if;
   update public.users set role='business' where id=target;
 elsif action_name='ordinary' then
   if not edongne_private.superuser() or target_role<>'business' then raise exception '슈퍼관리자만 업체회원 지정을 해제할 수 있습니다.'; end if;
   update public.users set role='user' where id=target;
 else raise exception '알 수 없는 작업입니다.'; end if;
 insert into public.member_actions(user_id,actor_id,action,reason,delta) values(target,auth.uid(),action_name,trim(reason_text),case when action_name='adjust' then delta_n else 0 end);
end $$;
create function edongne_private.moderate_content(kind text,item uuid,hide boolean,reason_text text) returns void language plpgsql security definer set search_path='' as $$
declare owner_id uuid;
begin
 if not edongne_private.staff() or length(trim(coalesce(reason_text,''))) not between 1 and 500 or hide is null then raise exception '관리 권한 또는 사유를 확인해 주세요.' using errcode='42501'; end if;
 if kind='post' then
   update public.posts set moderation_hidden=hide,published=not hide where id=item and type::text='community' returning user_id into owner_id;
 elsif kind='comment' then
   update public.comments set moderation_hidden=hide where id=item returning user_id into owner_id;
 else raise exception '지원하지 않는 유형입니다.'; end if;
 if not found then raise exception '게시글 또는 댓글을 찾을 수 없습니다.'; end if;
 if owner_id is not null then insert into public.member_actions(user_id,actor_id,action,reason) values(owner_id,auth.uid(),case when hide then 'hide_'||kind else 'restore_'||kind end,left(trim(reason_text)||' ('||item::text||')',500)); end if;
end $$;
-- Public invoker wrappers expose only audited private functions, not raw tables.
create function public.submit_member_application(s text,t text,social_handle text,intro text,agreed boolean) returns void language sql security invoker set search_path='' as $$ select edongne_private.application(s,t,social_handle,intro,agreed) $$;
create function public.record_member_visit() returns void language sql security invoker set search_path='' as $$ select edongne_private.visit() $$;
create function public.get_member_status() returns jsonb language sql stable security invoker set search_path='' as $$ select edongne_private.my_status() $$;
create function public.get_member_scores(ids uuid[]) returns table(user_id uuid,posts int,comments int,points int) language sql stable security invoker set search_path='' as $$ select * from edongne_private.scores(ids) $$;
create function public.admin_member_list(q text,offset_n int,limit_n int,filter_status text) returns table(id uuid,nickname text,email text,role text,region text,created_at timestamptz,status text,local_state text,town text,social text,introduction text,applied_at timestamptz,grandfathered boolean,points int,posts int,comments int,suspended_until timestamptz,blocked boolean,total bigint) language sql stable security invoker set search_path='' as $$ select * from edongne_private.admin_members(q,offset_n,limit_n,filter_status) $$;
create function public.admin_member_action(target uuid,action_name text,reason_text text,delta_n int default 0) returns void language sql security invoker set search_path='' as $$ select edongne_private.admin_action(target,action_name,reason_text,delta_n) $$;
create function public.admin_moderate_content(kind text,item uuid,hide boolean,reason_text text) returns void language sql security invoker set search_path='' as $$ select edongne_private.moderate_content(kind,item,hide,reason_text) $$;
revoke all on function public.admin_moderate_content(text,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.admin_moderate_content(text,uuid,boolean,text) to authenticated;
revoke all on all functions in schema edongne_private from public;
grant execute on function edongne_private.moderate_content(text,uuid,boolean,text) to authenticated;
grant execute on function edongne_private.staff() to anon,authenticated;
grant execute on function edongne_private.superuser(),edongne_private.can_participate(),edongne_private.can_post(text,text),edongne_private.promo(text),edongne_private.application(text,text,text,text,boolean),edongne_private.visit(),edongne_private.my_status(),edongne_private.admin_members(text,int,int,text),edongne_private.admin_action(uuid,text,text,int) to authenticated;
grant execute on function edongne_private.scores(uuid[]) to anon,authenticated;
revoke all on function public.submit_member_application(text,text,text,text,boolean),public.record_member_visit(),public.get_member_status(),public.get_member_scores(uuid[]),public.admin_member_list(text,int,int,text),public.admin_member_action(uuid,text,text,int) from public,anon,authenticated;
grant execute on function public.submit_member_application(text,text,text,text,boolean),public.record_member_visit(),public.get_member_status(),public.admin_member_list(text,int,int,text),public.admin_member_action(uuid,text,text,int) to authenticated;
grant execute on function public.get_member_scores(uuid[]) to anon,authenticated;
revoke insert,update,delete on public.users,public.posts,public.comments,public.reports,public.votes from anon;
-- Existing views must honor row-level visibility; inspect real definitions before activation.
do $$ begin
 if to_regclass('public.posts_with_stats') is not null then
   execute 'alter view public.posts_with_stats set (security_invoker=true)';
 end if;
end $$;
commit;
