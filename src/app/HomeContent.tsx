import { splitEditorialHeadline, editorialDeckPreview } from '@/lib/article-presentation'

import Link from 'next/link'
import SocialFollow from '@/components/layout/SocialFollow'
import EditorialImage from '@/components/EditorialImage'
import {
  type Edition, EDITION_LABELS, CATEGORY_LABELS, TOWNS, classifyEdition,
  articleMatches, editionHref, editionLabel, compactHeadline,
} from '@/lib/editions'

export type MagazinePost = {
  id: string
  title: string
  category: string
  thumbnail?: string | null
  created_at: string
  content?: string | null
}
export type QuestionPost = { id: string; title: string; category: string; created_at: string }
export type SponsoredBusiness = { id: string; name: string; region: string; type: string; area?: string|null; image?: string|null }
type Props = {
  posts: MagazinePost[]; allPosts: MagazinePost[]; questions: QuestionPost[]; sponsors: SponsoredBusiness[]; edition: Edition
  category: string; search: string; town: string; section: string; failed: boolean; page: number
}
const dateLabel = (date: string) => new Intl.DateTimeFormat('ko-KR', {month:'long',day:'numeric',timeZone:'America/New_York'}).format(new Date(date))
const newspaperDate = () => new Intl.DateTimeFormat('ko-KR', {year:'numeric',month:'long',day:'numeric', weekday:'long',timeZone:'America/New_York'}).format(new Date())
const label = (p: MagazinePost) => CATEGORY_LABELS[p.category] || '부동산'
function Photo({ post, feature = false, small = false }: {post: MagazinePost; feature?: boolean; small?: boolean}) {
  return <div className={`mag-photo ${feature ? 'feature-image' : ''} ${small ? 'small-photo' : ''}`}>
    <EditorialImage post={{id:post.id,title:post.title,category:post.category,thumbnail:post.thumbnail}} alt="" fill sizes={small ? '100px' : feature ? '(max-width:700px) 100vw, 410px' : '(max-width:700px) 50vw, 300px'} className={feature ? 'object-contain' : 'object-cover'} priority={feature}/>
  </div>
}
function ArticleLabel({post}: {post:MagazinePost}) {
  return <span className={`mag-label ${classifyEdition(post)}`}>{editionLabel(post)} · {label(post)}</span>
}
function ArticleCard({post}: {post:MagazinePost}) {
  return <Link prefetch={false} href={`/post/${post.id}`} className="mag-story" title={post.title}>
    <Photo post={post}/><ArticleLabel post={post}/>
    <h3>{compactHeadline(post.title, 56)}</h3><div className="mag-meta">{dateLabel(post.created_at)} · 이동네</div>
  </Link>
}
function TopicRow({post}: {post:MagazinePost}) {
  return <Link prefetch={false} href={`/post/${post.id}`} className="mag-list-item" title={post.title}>
    <div><ArticleLabel post={post}/><h3>{compactHeadline(post.title, 68)}</h3></div>
    <Photo post={post} small/>
  </Link>
}
function TownGroup({edition}: {edition:'ny'|'nj'}) {
  return <div className="mag-town-group"><h3>{EDITION_LABELS[edition]}</h3>
    <div className="mag-town-grid">
    {TOWNS[edition].map(t=><Link prefetch={false} key={t.en} href={editionHref('/',edition,{section:'town',town:t.ko})} className="mag-town">
      <strong>{t.ko}</strong><span>{t.en}</span></Link>)}
    </div>
  </div>
}
function TownSection({edition}: {edition:Edition}) {
  return <section className="mag-section" id="towns">
    <div className="mag-section-head"><h2>동네 탐색</h2><Link href={editionHref('/',edition,{section:'town'})}>지역별 가이드</Link></div>
    <div className={`mag-town-layout ${edition==='all'?'':'single'}`}>
      {(edition==='all'||edition==='ny') && <TownGroup edition="ny"/>}
      {(edition==='all'||edition==='nj') && <TownGroup edition="nj"/>}
    </div>
  </section>
}
function Community({edition,questions}: {edition:Edition;questions:QuestionPost[]}) {
  return <section className="mag-section mag-service-section">
    <div className="mag-section-head"><h2>동네에 물어봐</h2><Link href={editionHref('/board',edition,{cat:'qna'})}>커뮤니티 보기</Link></div>
    {questions.length ? questions.map(q=><Link prefetch={false} key={q.id} href={`/post/${q.id}`} className="mag-question">
      <div><small>{classifyEdition(q)==='unknown'?'지역 미분류':editionLabel(q)} · 질문답변</small><b>{q.title}</b></div><span>답변 보기</span>
    </Link>) : <div className="mag-empty-community">집이나 동네에 대해 궁금한 것을 이웃과 전문가에게 물어보세요.</div>}
    <div className="mag-ask"><span>동네에 대해 궁금한 점이 있나요?</span><Link className="mag-solid" href={editionHref('/write',edition,{category:'qna'})}>질문하기</Link></div>
  </section>
}
function Experts({edition,sponsors=[]}: {edition:Edition;sponsors?:SponsoredBusiness[]}) {
  return <section className="mag-section mag-service-section">
    <div className="mag-section-head"><h2>{edition==='all'?'지역':EDITION_LABELS[edition]} 부동산 전문가</h2><Link href={editionHref('/realtors',edition)}>전문가 찾기</Link></div>
    {sponsors.length>0&&<div className="mag-sponsors">{sponsors.map(s=><Link key={s.id} href={`/business/${s.id}`} className="mag-sponsor">
      <span>광고 · {s.region==='NY'?'뉴욕':'뉴저지'}{s.area?` · ${s.area}`:''}</span>
      <strong>{s.name}</strong><small>업체 상세 보기</small>
    </Link>)}</div>}
    <div className="mag-expert-box"><div><h3>우리 동네 전문가와 연결하세요</h3><p>부동산 · 융자 · 변호사 · 건축/인테리어</p></div><Link className="mag-solid" href="/business-register">전문가 등록</Link></div>
    <div className="mag-expert-options">
      {[[ '/realtors','리얼터 찾기'],['/mortgage','융자 전문가'],['/lawyers','부동산 변호사'],['/builders','건축·인테리어']].map(([href,name])=>
        <Link key={href} href={editionHref(href,edition)}>{name}</Link>)}
    </div>
  </section>
}
function RegionCards({edition,posts,exclude}: {edition:'ny'|'nj';posts:MagazinePost[];exclude:Set<string>}) {
  const exact=posts.filter(p=>classifyEdition(p)===edition&&!exclude.has(p.id)).slice(0,2)
  return <section className={`mag-region-col ${edition}`}>
    <div className="mag-region-title"><h2>{EDITION_LABELS[edition]} <span>{edition==='ny'?'NEW YORK':'NEW JERSEY'}</span></h2>
      <Link href={editionHref('/',edition)}>{EDITION_LABELS[edition]} 전체 보기</Link>
    </div>
    {exact.length ? <div className="mag-region-articles">{exact.map(p=><ArticleCard key={p.id} post={p}/>)}</div>
      : <p className="mag-no-results">이 지역의 최신 기사가 준비되는 중입니다. <Link href={`/realestate/${edition}`}>지역 가이드 보기</Link></p>}
  </section>
}
function MarketStrip({posts,edition}: {posts:MagazinePost[];edition:Edition}) {
  const finance=posts.find(p=>p.category==='finance'&&articleMatches(p,edition))
  const ny=posts.find(p=>p.category==='realestate'&&classifyEdition(p)==='ny')
  const nj=posts.find(p=>p.category==='realestate'&&classifyEdition(p)==='nj')
  const items = [
    {post:finance,k:'모기지',title:'주택융자 소식',href:editionHref('/',edition,{category:'finance'})},
    ...(edition==='all'||edition==='ny'?[{post:ny,k:'NEW YORK',title:'뉴욕 주택 시장',href:editionHref('/','ny',{category:'realestate'})}]:[]),
    ...(edition==='all'||edition==='nj'?[{post:nj,k:'NEW JERSEY',title:'뉴저지 주택 시장',href:editionHref('/','nj',{category:'realestate'})}]:[]),
  ]
  return <div className={`mag-markets ${edition!=='all'?'regional-markets':''}`}>
    <div className="mag-market mag-market-title"><strong>부동산 시장</strong><span>최신 기사 기반</span></div>
    {items.map(({post,k,title,href})=><Link prefetch={false} className="mag-market" key={k} href={post?`/post/${post.id}`:href}>
      <span>{k}</span><strong>{title}</strong><small>{post?compactHeadline(post.title,39):'관련 기사 보기'}</small>
    </Link>)}
  </div>
}
function Feed({posts,edition,title,page=1,href}: {posts:MagazinePost[];edition:Edition;title:string;page?:number;href?:(page:number)=>string}) {
  if (!posts.length) return <p className="mag-no-results">조건에 맞는 기사를 찾지 못했습니다. <Link href={editionHref('/',edition)}>매거진 홈으로</Link></p>
  const count=Math.ceil(posts.length/12)
  const current=Math.min(count,Math.max(1,page))
  return <>
    {title&&<div className="mag-section-head"><h2>{title}</h2></div>}
    <div id={href?"article-feed":undefined} className="mag-feed">{posts.slice((current-1)*12,current*12).map(p=><ArticleCard key={p.id} post={p}/>)}</div>
    {count>1&&href&&<nav className="mag-pagination" aria-label="기사 페이지">
      {current===1?<button disabled>이전</button>:<Link prefetch={false} href={href(current-1)}>이전</Link>}
      <span aria-current="page">{current} / {count}</span>
      {current===count?<button disabled>다음</button>:<Link prefetch={false} href={href(current+1)}>다음</Link>}
    </nav>}
  </>
}

export default function HomeContent({posts,allPosts,questions,sponsors,edition,category,search,town,section,failed,page}: Props) {
  const today=newspaperDate()
  const pageHref=(n:number)=>editionHref('/',edition,{category:category==='all'?undefined:category,search,town,section,page:n===1?undefined:String(n)})+'#article-feed'
  const home=!search&&!town&&!section&&category==='all'
  const name=EDITION_LABELS[edition]
  const title=search?'기사 검색':town?`${town} 동네 가이드`:section==='town'?`${name} 동네 탐색`:category!=='all'?`${name} ${CATEGORY_LABELS[category]}`:`${name} 부동산`
  const lead=home?(edition==='all'?posts.find(p=>p.category==='editor')||posts[0]:posts.find(p=>classifyEdition(p)===edition&&p.category==='editor')||posts.find(p=>classifyEdition(p)===edition)||posts[0]):null
  const leadSummary=lead?(editorialDeckPreview(splitEditorialHeadline(lead.title).deck).summary||((lead.content||'').length>130?(lead.content||'').slice(0,129)+'…':lead.content||'')):''
  const highlights=posts.filter(p=>p.id!==lead?.id).slice(0,3)
  const shown=new Set([lead?.id,...highlights.map(p=>p.id)].filter(Boolean) as string[])
  const sharedGuides=allPosts.filter(p=>!shown.has(p.id)&&['finance','living','construction','editor'].includes(p.category)&&['shared','unknown'].includes(classifyEdition(p))).slice(0,4)
  const remaining=posts.filter(p=>!shown.has(p.id)&&!sharedGuides.some(g=>g.id===p.id))
  return <div className="mag-wrap mag-home">
    <div className="mag-edition-head"><h1>{title}</h1>{today&&<p>{today}</p>}</div>
    {failed&&<div className="mag-warning" role="alert">기사를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.</div>}
    {home ? <>
      {lead && <div className="mag-lead-grid">
        <Link prefetch={false} href={`/post/${lead.id}`} className="mag-feature" title={lead.title}>
          <Photo post={lead} feature/><div><ArticleLabel post={lead}/><h2>{compactHeadline(lead.title, 78)}</h2>{leadSummary&&<p>{leadSummary}</p>}<div className="mag-meta">{dateLabel(lead.created_at)} · 이동네</div></div>
        </Link>
        <aside className="mag-lead-list"><div className="mag-section-head"><h2>오늘의 주요 소식</h2><Link href={editionHref('/',edition,{section:'latest'})}>더 보기</Link></div>
          {highlights.map(p=><TopicRow key={p.id} post={p}/>)}
        </aside>
      </div>}
      {!lead&&!failed&&<p className="mag-no-results">아직 표시할 기사가 없습니다.</p>}
      <MarketStrip posts={allPosts} edition={edition}/>
      {edition==='all'&&<div className="mag-edition-block"><RegionCards edition="ny" posts={allPosts} exclude={shown}/><RegionCards edition="nj" posts={allPosts} exclude={shown}/></div>}
      <SocialFollow/>
      <TownSection edition={edition}/>
      <div className="mag-service-grid"><Community edition={edition} questions={questions}/><Experts edition={edition} sponsors={sponsors}/></div>
      {sharedGuides.length>0&&<section className="mag-section"><Feed posts={sharedGuides} edition={edition} title="집을 위한 가이드"/></section>}
      <section className="mag-section"><Feed posts={remaining} edition={edition} title="최신 기사" page={page} href={pageHref}/></section>
    </> : section==='town'&&!town ? <TownSection edition={edition}/> :
    <div className="mag-results">
      {town&&<div className="mag-town-intro"><h2>{town}</h2><p>선택한 동네의 관련 기사와 지역 가이드를 확인하세요.</p><Link className="mag-solid" href={`/realestate/${edition==='ny'?'ny':'nj'}`}>{name} 부동산 가이드</Link></div>}
      {search&&<p className="mag-search-summary">“{search}” 검색 결과 · {posts.length}건{posts.length>=150?' 이상':''}</p>}
      <Feed posts={posts} edition={edition} title="" page={page} href={pageHref}/>
      {town&&<div className="mag-service-grid"><Community edition={edition} questions={questions}/><Experts edition={edition}/></div>}
    </div>}
  </div>
}

