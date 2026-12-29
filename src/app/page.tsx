import { publicClient, publicMagazineQuery, latestPublicMagazine, latestPublicQuestions, activePublicSponsors } from '@/lib/public-magazine'
import { parseEdition, stripMarkdown, articleMatches, classifyEdition, CATEGORY_LABELS, questionMatches, TOWNS } from '@/lib/editions'
import type { Metadata } from 'next'
import { editorialThumbnail } from '@/lib/editorial-thumbnail'
import HomeContent, { type MagazinePost, type QuestionPost, type SponsoredBusiness } from './HomeContent'

export const revalidate = 60
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.edongne.com'
type Params = Record<string, string | string[] | undefined>
function param(params: Params, key: string): string {
  const v = params[key]
  return typeof v === 'string' ? v : ''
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
  const edition = parseEdition(param(searchParams, 'edition'))
  const page = Math.max(1,Math.min(1000,Math.floor(Number(param(searchParams,'page')))||1))
  const search = param(searchParams, 'search').trim().slice(0, 100)
  const town = param(searchParams, 'town').slice(0, 60)
  const section = param(searchParams, 'section')
  const requestedCategory = param(searchParams, 'category')
  const category = Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, requestedCategory) ? requestedCategory : 'all'
  const showHome = !search && !town && !section && category === 'all'
  const needle = search || town
  // The town-directory page has no article feed, so skip database access.
  if (section === 'town' && !town && !search) {
    return <HomeContent posts={[]} allPosts={[]} questions={[]} sponsors={[]} edition={edition}
      category={category} search={search} town={town} section={section} failed={false} page={page} />
  }

  async function loadArticles(): Promise<{ posts: MagazinePost[]; failed: boolean }> {
    if (!needle) {
      try {
        const posts = await latestPublicMagazine(category, edition === 'all' ? 120 : 300)
        return {posts, failed: false}
      } catch {
        return {posts: [], failed: true}
      }
    }
    // Search remains fresh and is not stored in a shared cache. Keep existing
    // title and body search with parameterized PostgREST queries.
    const client = publicClient()
    const translated = !search && town ? [...TOWNS.ny, ...TOWNS.nj].find(t => t.ko === town || t.en === town) : undefined
    const terms = translated ? [translated.ko, translated.en] : [needle]
    const results = await Promise.all(terms.flatMap(term => {
      const escaped = term.replace(/[\\%_]/g, '\\$&')
      return [
        publicMagazineQuery(client).ilike('title', `%${escaped}%`).limit(150),
        publicMagazineQuery(client).ilike('content', `%${escaped}%`).limit(150),
      ]
    }))
    const posts = [...new Map(results.flatMap(r => r.data || []).map(p => [p.id, p])).values()]
      .sort((a,b) => Date.parse(b.created_at) - Date.parse(a.created_at)) as MagazinePost[]
    return {posts, failed: results.every(r => !!r.error)}
  }

  async function loadSponsors(): Promise<SponsoredBusiness[]> {
    if (!showHome) return []
    const today = new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
    const sponsors = await activePublicSponsors(today)
    return sponsors.filter(s=>edition==='all'||s.region.toLowerCase()===edition).slice(0,3)
  }
  // Independent panels are fetched concurrently instead of waiting for each
  // other. Public article, question and ad reads have short cache lifetimes.
  const [articleResult, community, sponsors] = await Promise.all([
    loadArticles(),
    showHome ? latestPublicQuestions().catch(() => []) : Promise.resolve([]),
    loadSponsors().catch(() => []),
  ])
  let { posts } = articleResult
  const failed = articleResult.failed
  const questions = (community as QuestionPost[]).filter(p => questionMatches(p, edition)).slice(0, 3)
  if (category !== 'all' && needle) posts = posts.filter(p => category === 'homecare' ? ['living','construction'].includes(p.category) : p.category === category)
  const raw: MagazinePost[] = posts.map(p => ({ ...p, thumbnail: editorialThumbnail(p), content: stripMarkdown(p.content || '').slice(0, 210) }))
  const filtered = raw.filter(p => articleMatches(p, edition))
  // On a regional homepage, locally identified news should come first.
  const ordered = edition !== 'all' && showHome
    ? [...filtered.filter(p => classifyEdition(p) === edition), ...filtered.filter(p => classifyEdition(p) !== edition)]
    : filtered
  // HomeContent stays on the server; keep just the featured summary.
  const feature = showHome ? (edition==='all'
    ? ordered.find(p=>p.category==='editor')||ordered[0]
    : ordered.find(p=>classifyEdition(p)===edition&&p.category==='editor')||ordered.find(p=>classifyEdition(p)===edition)||ordered[0]) : undefined
  for (const p of raw) if (p.id !== feature?.id) delete p.content
  return <HomeContent posts={ordered} allPosts={raw} questions={questions} sponsors={sponsors} edition={edition}
    category={category} search={search} town={town} section={section} failed={failed} page={page} />
}

