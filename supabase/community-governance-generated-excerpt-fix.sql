begin;
set local lock_timeout='5s';
-- Generated excerpt is populated after BEFORE triggers and cannot be edited directly.
create or replace function edongne_private.guard_post() returns trigger language plpgsql set search_path='' as $$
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
   if old.moderation_hidden or not edongne_private.can_participate() or (to_jsonb(new)-array['title','content','category','image_url','published','excerpt']) is distinct from (to_jsonb(old)-array['title','content','category','image_url','published','excerpt']) or (old.published=false and new.published is distinct from false) then
     raise exception '게시글 상태나 권한을 변경할 수 없습니다.' using errcode='42501';
   end if;
   if (new.category is distinct from old.category or edongne_private.promo(new.title) is distinct from edongne_private.promo(old.title)) and not edongne_private.can_post(new.category::text,new.title) then
     raise exception '이 게시판에 글을 쓸 수 없습니다.' using errcode='42501';
   end if;
 end if;
 if length(trim(new.title)) not between 1 and 200 or length(trim(new.content)) not between 1 and 10000 then raise exception '제목 또는 본문 길이를 확인해 주세요.'; end if;
 return new;
end $$;

commit;
