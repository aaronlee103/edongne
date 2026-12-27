import type { SupabaseClient } from '@supabase/supabase-js'
import { emptyActivity, type MemberActivity } from './member-level'

const PROMOTIONS=['[업체홍보]%','[뉴욕] [업체홍보]%','[뉴저지] [업체홍보]%']
function postsQuery(db:SupabaseClient, head=false) {
  let q=db.from('posts').select('user_id',head?{count:'exact',head:true}:{}).eq('type','community').or('published.is.null,published.eq.true')
  for(const prefix of PROMOTIONS) q=q.not('title','like',prefix)
  return q
}
function commentsQuery(db:SupabaseClient, head=false) {
  let q=db.from('comments').select('user_id,posts!inner(id)',head?{count:'exact',head:true}:{}).eq('posts.type','community').or('published.is.null,published.eq.true',{referencedTable:'posts'})
  for(const prefix of PROMOTIONS) q=q.not('posts.title','like',prefix)
  return q
}
export async function ownMemberActivity(db:SupabaseClient,id:string):Promise<MemberActivity|null>{
  try {
    const signal=AbortSignal.timeout(8000)
    const [posts,comments]=await Promise.all([postsQuery(db,true).eq('user_id',id).abortSignal(signal),commentsQuery(db,true).eq('user_id',id).abortSignal(signal)])
    if(posts.error||comments.error||posts.count===null||comments.count===null)return null
    return {posts:posts.count,comments:comments.count}
  }catch{return null}
}
// Batched read of only public community activity. No user emails, private drafts
// or client-writable points column. A busy/failed batch is omitted, not shown as 0.
type ActivityRow={user_id:string|null}
const PAGE=500
const MAX_PAGES=4
async function batchRows(db:SupabaseClient,ids:string[],kind:'posts'|'comments',signal:AbortSignal):Promise<ActivityRow[]|null>{
  const all:ActivityRow[]=[]
  for(let page=0;page<MAX_PAGES;page++){
    const q=kind==='posts'?postsQuery(db):commentsQuery(db)
    const {data,error}=await q.in('user_id',ids).order('id',{ascending:true}).range(page*PAGE,(page+1)*PAGE-1).abortSignal(signal)
    if(error||!data)return null
    all.push(...data as ActivityRow[])
    if(data.length<PAGE)return all
  }
  return null
}
const recent=new Map<string,{at:number;activity:MemberActivity}>()
export async function publicMemberActivities(db:SupabaseClient,userIds:(string|null|undefined)[]):Promise<Record<string,MemberActivity>>{
  const ids=[...new Set(userIds.filter((x):x is string=>!!x))].slice(0,30)
  const result:Record<string,MemberActivity>={}
  const missing=ids.filter(id=>{
    const hit=recent.get(id)
    if(hit&&Date.now()-hit.at<60_000){result[id]=hit.activity;return false}
    return true
  })
  if(!missing.length)return result
  try{
    const signal=AbortSignal.timeout(6500)
    const [posts,comments]=await Promise.all([batchRows(db,missing,'posts',signal),batchRows(db,missing,'comments',signal)])
    if(posts===null||comments===null)return result
    const counts=new Map(missing.map(id=>[id,emptyActivity()]))
    for(const row of posts){const a=row.user_id&&counts.get(row.user_id);if(a)a.posts++}
    for(const row of comments){const a=row.user_id&&counts.get(row.user_id);if(a)a.comments++}
    for(const [id,activity] of counts){recent.set(id,{at:Date.now(),activity});result[id]=activity}
    if(recent.size>300)for(const key of recent.keys()){if(recent.size<=200)break;recent.delete(key)}
  }catch{/* optional display must not block the feed */}
  return result
}
