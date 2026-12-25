import { cookies } from 'next/headers'
import { createServerSupabase } from '@/lib/supabase-server'
import { DEFAULT_REGION, REGION_COOKIE } from '@/lib/regions'
import { parseEdition, stripMarkdown, articleMatches, classifyEdition, CATEGORY_LABELS, questionMatches, TOWNS } from '@/lib/editions'
import type { Metadata } from 'next'
import HomeContent, { type MagazinePost, type QuestionPost, type SponsoredBusiness } from './HomeContent'

export const revalidate = 60
const POST_SELECT = 'id, title, thumbnail, category, content:excerpt, created_at'
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.edongne.com'
type Params = Record<string, string | string[] | undefined>
function param(params: Params, key: string): string {
  const v = params[key]
  return typeof v === 'string' ? v : ''
}
function regionFilter(region: string) {
  return region === DEFAULT_REGION ? 'region.eq.ny,region.eq.all,region.is.null' : `region.eq.${region},region.eq.all`
}
export function generateMetadata({ searchParams }: { searchParams: Params }): Metadata {
  const edition = parseEdition(param(searchParams, 'edition'))
  if (edition === 'all') return {}
  const label = edition === 'ny' ? '뉴욕' : '뉴저지'
  return {
    title: `${label} 부동산 매거진`,
    description: `${label} 부동산 소식, 동네별 시장 동향, 주택융자, 부동산 법률 및 커뮤니티.`,
    alternates: { canonical: `${SITE_URL}/?edition=${edition}` },
  }
}
export default async function Home({ searchParams }: { searchParams: Params }) {
  const region = cookies().get(REGION_COOKIE)?.value || DEFAULT_REGION
  const edition = parseEdition(param(searchParams, 'edition'))
  const search = param(searchParams, 'search').trim().slice(0, 100)
  const town = param(searchParams, 'town').slice(0, 60)
  const section = param(searchParams, 'section')
  const requestedCategory = param(searchParams, 'category')
  const category = Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, requestedCategory) ? requestedCategory : 'all'
  const supabase = createServerSupabase()
  const base = () => supabase.from('posts').select(POST_SELECT)
    .eq('type', 'magazine').or('published.is.null,published.eq.true')
    .or(regionFilter(region)).order('created_at', { ascending: false })
  // Avoid modifying the old DB region field. Classify existing articles on
  // the server from public titles; keep cross-state/generic articles available.
  let query = base()
  if (!search && category !== 'all') {
    query = category === 'homecare' ? query.in('category', ['living', 'construction']) : query.eq('category', category)
  }
  let posts: MagazinePost[] = []
  let failed = false
  // Preserve existing title and body search without constructing a raw
  // PostgREST filter from user input. Two parameterized ilike queries merge.
  const needle = search || town
  if (needle) {
    const translated = !search && town ? [...TOWNS.ny, ...TOWNS.nj].find(t => t.ko === town || t.en === town) : undefined
    const terms = translated ? [translated.ko, translated.en] : [needle]
    const results = await Promise.all(terms.flatMap(term => {
      const escaped = term.replace(/[\\%_]/g, '\\$&')
      return [
        base().ilike('title', `%${escaped}%`).limit(150),
        base().ilike('content', `%${escaped}%`).limit(150),
      ]
    }))
    failed = results.every(r => !!r.error)
    posts = [...new Map(results.flatMap(r => r.data || []).map(p => [p.id, p])).values()]
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)) as MagazinePost[]
  } else {
    const result = await query.limit(edition === 'all' ? 120 : 300)
    failed = !!result.error
    posts = (result.data || []) as MagazinePost[]
  }
  const showHome = !search && !town && !section && category === 'all'
  // Start with actual community posts instead of artificial questions, ranks
  // or comment counts. A failed/empty query is handled by an honest CTA.
  const community = showHome ? await supabase.from('posts')
    .select('id,title,category,created_at')
    .eq('type', 'community').eq('category', 'qna')
    .or('published.is.null,published.eq.true').or(regionFilter(region))
    .order('created_at', {ascending: false}).limit(40) : { data: [] }
  let sponsors: SponsoredBusiness[] = []
  if (showHome) {
    const { data: placements } = await supabase.from('ad_placements')
      .select('business_id,start_date,end_date,priority,image_url')
      .eq('placement','homepage_banner').eq('active', true)
      .order('priority',{ascending:false}).limit(30)
    const today = new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
    const active = (placements || []).filter(p => (!p.start_date || p.start_date.slice(0,10) <= today) && (!p.end_date || p.end_date.slice(0,10) >= today))
    if (active.length) {
      const { data: companies } = await supabase.from('businesses')
        .select('id,kor_name,eng_name,region,type,area,status,published')
        .in('id', [...new Set(active.map(p => p.business_id))])
        .or('status.is.null,status.eq.active').or('published.is.null,published.eq.true')
      const ordered = [...new Map(active.map(p=>[p.business_id,p])).values()]
      sponsors = ordered.flatMap(p=>{
        const b = companies?.find(c=>c.id===p.business_id)
        return b && ['NY','NJ'].includes(String(b.region).toUpperCase()) && (edition==='all'||String(b.region).toLowerCase()===edition)
          ? [{id:b.id,name:b.kor_name||b.eng_name||'등록 업체',region:String(b.region),type:b.type,area:b.area,image:p.image_url}]
          : []
      }).slice(0,3)
    }
  }
  const questions = ((community.data || []) as QuestionPost[])
    .filter(p => questionMatches(p, edition)).slice(0, 3)
  if (category !== 'all' && needle) posts = posts.filter(p => category === 'homecare' ? ['living','construction'].includes(p.category) : p.category === category)
  const raw = posts.map(p => ({ ...p, content: stripMarkdown(p.content || '').slice(0, 210) }))
  const filtered = raw.filter(p => articleMatches(p, edition))
  // On a regional homepage, locally identified news should come first.
  const ordered = edition !== 'all' && showHome
    ? [...filtered.filter(p => classifyEdition(p) === edition), ...filtered.filter(p => classifyEdition(p) !== edition)]
    : filtered
  return <HomeContent posts={ordered} allPosts={raw} questions={questions} sponsors={sponsors} edition={edition}
    category={category} search={search} town={town} section={section} failed={failed} />
}
