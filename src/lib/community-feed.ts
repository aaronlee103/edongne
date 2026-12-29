import type { SupabaseClient } from '@supabase/supabase-js'
import { communityStoredCategory, type CommunitySummary } from './community'

export const FETCH_LIMIT=80
const FIELDS='id,title,content,town,image_url,created_at,category,user_id,users(nickname,avatar_animal,avatar_type,avatar_path)'

export async function fetchCommunityFeed(db:SupabaseClient,category:string):Promise<CommunitySummary[]> {
  // Embedded counts use a left relation: zero votes/comments do not exclude
  // the parent post. Restrict child rows to public comments and positive votes.
  let query=db.from('posts').select(FIELDS+',votes(count),comments(count)')
    .eq('type','community').or('published.is.null,published.eq.true')
    .eq('moderation_hidden',false).or('region.eq.ny,region.eq.all,region.is.null')
    .eq('votes.value',1).eq('comments.moderation_hidden',false)
    .order('created_at',{ascending:false}).limit(FETCH_LIMIT)
  if(category==='promo')query=query.or('title.like.[업체홍보]%,title.like.[뉴욕] [업체홍보]%,title.like.[뉴저지] [업체홍보]%')
  else if(category!=='all')query=query.eq('category',communityStoredCategory(category))
  if(category!=='promo')query=query.not('title','like','[업체홍보]%').not('title','like','[뉴욕] [업체홍보]%').not('title','like','[뉴저지] [업체홍보]%')
  const {data,error}=await query.abortSignal(AbortSignal.timeout(8000))
  if(error)throw error
  return (data||[]).map((p:any)=>({
    id:p.id,title:p.title,content:p.content,town:p.town,category:p.category,created_at:p.created_at,image_url:p.image_url,
    author:p.users?.nickname||null,authorId:p.user_id,authorAvatar:p.users?.avatar_animal,
    authorAvatarType:p.users?.avatar_type,authorAvatarPath:p.users?.avatar_path,
    likes:Number(p.votes?.[0]?.count)||0,replies:Number(p.comments?.[0]?.count)||0,
  }))
}
