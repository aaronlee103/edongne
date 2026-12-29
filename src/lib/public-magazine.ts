import 'server-only'
import { unstable_cache } from 'next/cache'
import { createClient } from '@supabase/supabase-js'
import { stripMarkdown } from './editions'

const POST_SELECT = 'id,title,thumbnail,category,content:excerpt,created_at'

// Cache only anonymous public reads. No cookie, session, service role or
// personalized result is ever included in the shared Next.js Data Cache.
export function publicClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

export function publicMagazineQuery(client = publicClient()) {
  return client.from('posts').select(POST_SELECT)
    .eq('type', 'magazine').or('published.is.null,published.eq.true').eq('moderation_hidden',false)
    .or('region.eq.ny,region.eq.all,region.is.null')
    .order('created_at', { ascending: false })
}

export const latestPublicMagazine = unstable_cache(async (category: string, limit: number) => {
  let query = publicMagazineQuery()
  if (category !== 'all') {
    query = category === 'homecare' ? query.in('category', ['living', 'construction']) : query.eq('category', category)
  }
  const { data, error } = await query.limit(limit).abortSignal(AbortSignal.timeout(8000))
  // A failed request must not become a cached empty success.
  if (error) throw new Error('매거진 조회 실패: ' + error.code)
  return (data || []).map(p => ({ ...p, content: stripMarkdown(p.content || '').slice(0, 210) }))
}, ['public-magazine-v1'], { revalidate: 60 })

export const latestPublicQuestions = unstable_cache(async () => {
  const { data, error } = await publicClient().from('posts').select('id,title,category,created_at')
    .eq('type', 'community').eq('category', 'qna').eq('moderation_hidden',false)
    .or('published.is.null,published.eq.true').or('region.eq.ny,region.eq.all,region.is.null')
    .order('created_at', { ascending: false }).limit(40)
  if (error) throw new Error('질문 조회 실패: ' + error.code)
  return data || []
}, ['public-questions-v1'], { revalidate: 30 })

// A short cache also avoids querying the ad tables on every public home hit.
// The NY-local calendar date participates in the key, so expiration is
// respected when the day rolls over.
export const activePublicSponsors = unstable_cache(async (today: string) => {
  const supabase = publicClient()
  const { data: placements, error: placementError } = await supabase.from('ad_placements')
    .select('business_id,start_date,end_date,priority,image_url')
    .eq('placement','homepage_banner').eq('active', true)
    .order('priority',{ascending:false}).limit(30)
  if (placementError) throw new Error('광고 조회 실패: ' + placementError.code)
  const active = (placements || []).filter(p => (!p.start_date || p.start_date.slice(0,10) <= today) && (!p.end_date || p.end_date.slice(0,10) >= today))
  if (!active.length) return []
  const { data: companies, error: companyError } = await supabase.from('businesses')
    .select('id,kor_name,eng_name,region,type,area,status,published')
    .in('id', [...new Set(active.map(p => p.business_id))])
    .or('status.is.null,status.eq.active').or('published.is.null,published.eq.true')
  if (companyError) throw new Error('광고 업체 조회 실패: ' + companyError.code)
  const ordered = [...new Map(active.map(p=>[p.business_id,p])).values()]
  return ordered.flatMap(p=>{
    const b = companies?.find(c=>c.id===p.business_id)
    return b && ['NY','NJ'].includes(String(b.region).toUpperCase())
      ? [{id:b.id,name:b.kor_name||b.eng_name||'등록 업체',region:String(b.region),type:b.type,area:b.area,image:p.image_url}]
      : []
  })
}, ['public-sponsors-v1'], { revalidate: 30 })


// Reusable candidate sets keyed by category, rather than article ID.
export const relatedPublicCandidates=unstable_cache(async (category:string)=>{
  const db=publicClient()
  const base=()=>db.from('posts').select('id,title,thumbnail,created_at,category,town')
    .eq('type','magazine').or('published.is.null,published.eq.true').eq('moderation_hidden',false)
    .or('region.eq.ny,region.eq.all,region.is.null').order('created_at',{ascending:false})
  const [same,latest]=await Promise.all([base().eq('category',category).limit(25).abortSignal(AbortSignal.timeout(6500)),base().limit(33).abortSignal(AbortSignal.timeout(6500))])
  if(same.error||latest.error)throw new Error('관련 기사 조회 실패')
  return [...new Map([...(same.data||[]),...(latest.data||[])].map(p=>[p.id,p])).values()]
},['related-public-v1'],{revalidate:30})
