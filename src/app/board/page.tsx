'use client'

import Link from 'next/link'
import { MemberAvatar, MemberBadge } from '@/components/MemberBadge'
import { useMemberPreferences, type MemberPreferences } from '@/lib/member-preferences'
import { publicMemberActivities } from '@/lib/member-activity'
import { activityPoints, type MemberActivity } from '@/lib/member-level'
import SocialFollow from '@/components/layout/SocialFollow'
import { useState, useEffect, useMemo, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { parseEdition, editionHref, EDITION_LABELS, CATEGORY_LABELS, classifyEdition, questionMatches, type Edition } from '@/lib/editions'
import { createClient } from '@/lib/supabase-client'
import { useRegion } from '@/context/RegionContext'
import { COMMUNITY_CATEGORIES, communityCategory, communityTitle, communityPostCategory, communityStoredCategory, boardHref, relativeDate, filterCommunity, type CommunitySummary } from '@/lib/community'

const PAGE_SIZE = 12
const FETCH_LIMIT = 80

function Bubble({ size = 18 }: { size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.8-3.3A8.5 8.5 0 1 1 21 11.5Z"/></svg>
}
function Heart() {
  return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round"><path d="M20.5 8.5c0 3.5-4.4 7.5-8.5 11-4.1-3.5-8.5-7.5-8.5-11a4.6 4.6 0 0 1 8.5-2.4 4.6 4.6 0 0 1 8.5 2.4Z"/></svg>
}
function SearchIcon() {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
}
function regionName(p: CommunitySummary) {
  const region = classifyEdition(p)
  return region === 'ny' ? '뉴욕' : region === 'nj' ? '뉴저지' : region === 'shared' ? '공통' : '지역 미분류'
}
function ThreadCard({ post, activity, prefs }: {post: CommunitySummary; activity?:MemberActivity; prefs:MemberPreferences}) {
  const category = communityPostCategory(post)
  return <article className="community-thread">
    <div className="community-thread-main">
      <div className="community-thread-labels">
        <span className={`community-region-label ${classifyEdition(post)}`}>{regionName(post)}</span>
        <span className={category==='promo'?'community-category-label promo-label':'community-category-label'}>{communityCategory(category).key === 'all' ? CATEGORY_LABELS[category] || category : communityCategory(category).label}</span>
      </div>
      <Link prefetch={false} href={`/post/${post.id}`} className="community-thread-link">
        <h3>{communityTitle(post.title)}</h3>
        {prefs.showPreviews && post.content && <p>{post.content.replace(/\s+/g,' ').slice(0, 190)}{post.content.length > 190 ? '…' : ''}</p>}
      </Link>
      <div className="community-thread-meta">
        <span className="member-author-inline">{prefs.showAvatars&&<MemberAvatar path={post.authorAvatarPath} avatarType={post.authorAvatarType}/>}<span>{post.author || '이동네 회원'}</span>{prefs.showLevels&&activity&&<MemberBadge points={activityPoints(activity)}/>}</span><span className="community-meta-dot">·</span><time dateTime={post.created_at}>{relativeDate(post.created_at)}</time>
        <Link prefetch={false} href={`/post/${post.id}#article-comments`} className="community-replies" aria-label={`댓글 ${post.replies}개`}><Bubble/><span>{post.replies}</span></Link>
        <span className="community-likes" aria-label={`좋아요 ${post.likes}개`}><Heart/><span>{post.likes}</span></span>
      </div>
    </div>
    {post.image_url && <Link prefetch={false} href={`/post/${post.id}`} className="community-thread-image" aria-label="첨부 이미지 보기"><img src={post.image_url} alt="" loading="lazy" /></Link>}
  </article>
}
function BoardSkeleton() {
  return <div className="community-loading" role="status" aria-label="게시글 불러오는 중">{Array.from({length:4},(_,i)=><div key={i} className="community-skeleton"><span/><span/><span/></div>)}</div>
}
function SideRail({ edition, posts, loading, error, category }: {edition:Edition;posts:CommunitySummary[];loading:boolean;error:boolean;category:string}) {
  const unanswered = posts.filter(p=>p.category==='qna' && p.replies===0).slice(0,3)
  const questionLink = editionHref('/write', edition, {category:'qna'})
  return <aside className="community-rail">
    <section className="community-rail-section">
      <div className="community-rail-title"><h2>답변을 기다리는 질문</h2><Bubble/></div>
      {!loading&&!error&&unanswered.length>0 ? unanswered.map(p=><Link href={`/post/${p.id}`} className="community-rail-question" key={p.id}><span>{regionName(p)}</span><strong>{communityTitle(p.title)}</strong><small>첫 답변 남기기 →</small></Link>) : <p className="community-rail-copy">{loading?'질문을 불러오는 중입니다.':error || category!=='all'&&category!=='qna'?'질문답변 게시판에서 이웃들의 궁금증을 만나보세요.':'아직 답변을 기다리는 질문이 보이지 않아요. 궁금한 점을 먼저 물어보세요.'}</p>}
      <Link className="community-text-link" href={boardHref(edition,'qna')}>질문답변 게시판 →</Link>
    </section>
    <section className="community-rail-section">
      <h2>집을 찾고 계세요?</h2>
      <div className="community-property-links">
        <Link href="/listings?type=sale"><strong>매매 매물</strong><span>→</span></Link>
        <Link href="/listings?type=rent"><strong>렌트 매물</strong><span>→</span></Link>
        <Link href={editionHref('/realtors',edition)}><strong>{edition==='all'?'지역':EDITION_LABELS[edition]} 전문가 찾기</strong><span>→</span></Link>
      </div>
    </section>
    <section className="community-rail-section community-rail-guide">
      <h2>함께 만드는 동네 이야기</h2>
      <p>집을 구하며 알게 된 정보, 이사 경험, 동네 생활에 관한 질문을 나눠보세요.</p>
      <Link href={questionLink} className="community-outline">질문하기</Link>
      <Link href="/community-guidelines" className="community-text-link block mt-4">커뮤니티 운영 안내 →</Link>
      <Link href={boardHref(edition,'promo')} className="community-text-link block mt-2">업체홍보 게시판 →</Link>
    </section>
    <section className="community-rail-section member-rail"><MemberAvatar large/><h2>나의 동네 레벨</h2><p>이웃과 이야기를 나눌수록 동네 레벨이 올라가요.</p><Link href="/mypage" className="member-primary">내 동네 보기 →</Link><Link href="/levels" className="community-text-link">레벨 안내 →</Link></section>
    <SocialFollow variant="compact"/>
  </aside>
}

export default function BoardPage() {
  return <Suspense fallback={<div className="mag-wrap community-page"><div className="community-page-header"><h1>동네 커뮤니티</h1></div><BoardSkeleton/></div>}><BoardContent /></Suspense>
}

function BoardContent() {
  const params = useSearchParams()
  const edition = parseEdition(params.get('edition'))
  const activeCategory = communityCategory(params.get('cat')).key
  const { regionCode } = useRegion()
  const [posts, setPosts] = useState<CommunitySummary[]>([])
  const [loading,setLoading] = useState(true)
  const [loadError,setLoadError] = useState(false)
  const [retry,setRetry] = useState(0)
  const [search,setSearch] = useState('')
  const [sort,setSort] = useState<'latest'|'replies'|'unanswered'>('latest')
  const [limit,setLimit] = useState(PAGE_SIZE)
  const prefs=useMemberPreferences()
  const [activities,setActivities]=useState<Record<string,MemberActivity>>({})

  useEffect(()=>{
    let active = true
    setLoading(true)
    setLoadError(false)
    setPosts([])
    async function fetchPosts() {
      try {
        const supabase=createClient()
        const regionFilter=regionCode==='ny'?'region.eq.ny,region.eq.all,region.is.null':`region.eq.${regionCode},region.eq.all`
        let query = supabase.from('posts').select('id,title,content,town,image_url,created_at,category,user_id,users(nickname,avatar_animal,avatar_type,avatar_path),votes(value),comments(id)').eq('type','community').or('published.is.null,published.eq.true').or(regionFilter).order('created_at',{ascending:false}).limit(FETCH_LIMIT)
        // Promotion-specific results use existing DB values. No schema changes.
        if(activeCategory==='promo') query=query.or('title.like.[업체홍보]%,title.like.[뉴욕] [업체홍보]%,title.like.[뉴저지] [업체홍보]%')
        else if(activeCategory!=='all') query=query.eq('category',communityStoredCategory(activeCategory))
        if(activeCategory!=='promo') query=query.not('title','like','[업체홍보]%').not('title','like','[뉴욕] [업체홍보]%').not('title','like','[뉴저지] [업체홍보]%')
        const {data,error}=await query
        if(!active) return
        if(error){setLoadError(true);return}
        setPosts((data||[]).map((p:any)=>({
          id:p.id,title:p.title,content:p.content,town:p.town,category:p.category,created_at:p.created_at,image_url:p.image_url,
          author:p.users?.nickname||null,authorId:p.user_id,authorAvatar:p.users?.avatar_animal,authorAvatarType:p.users?.avatar_type,authorAvatarPath:p.users?.avatar_path,likes:p.votes?.filter((v:any)=>v.value===1).length||0,replies:p.comments?.length||0,
        })))
      } catch {
        if(active)setLoadError(true)
      } finally {
        if(active)setLoading(false)
      }
    }
    fetchPosts()
    return ()=>{active=false}
  },[activeCategory,regionCode,retry])

  useEffect(()=>{setLimit(PAGE_SIZE);setSearch('');setSort(prefs.boardSort)},[edition,activeCategory,prefs.boardSort])
  const localPosts = useMemo(()=>posts.filter(p=>questionMatches(p,edition) && (activeCategory === 'promo' ? communityPostCategory(p) === 'promo' : communityPostCategory(p) !== 'promo')),[posts,edition,activeCategory])
  const visible = useMemo(()=>filterCommunity(localPosts,search,sort),[localPosts,search,sort])
  const authorIds=useMemo(()=>visible.slice(0,limit).map(p=>p.authorId),[visible,limit])
  useEffect(()=>{let active=true;if(prefs.showLevels&&authorIds.length)publicMemberActivities(createClient(),authorIds).then(data=>{if(active)setActivities(data)});else setActivities({});return()=>{active=false}},[authorIds,prefs.showLevels])
  const writeLink=editionHref('/write',edition,{category:activeCategory==='all'?undefined:activeCategory})
  const questionLink=editionHref('/write',edition,{category:'qna'})

  return <div className="mag-wrap community-page">
    <div className="community-page-header">
      <div><h1>{edition==='all'?'동네 커뮤니티':`${EDITION_LABELS[edition]} 커뮤니티`}</h1><p>뉴욕·뉴저지 이웃과 집, 이사, 동네 생활에 관한 이야기를 나누세요.</p></div>
      <Link href={writeLink} className="community-primary"><span aria-hidden="true">＋</span> 글쓰기</Link>
    </div>
    <div className="community-layout">
      <div className="community-feed">
        <div className="community-composer">
          <div className="community-composer-icon"><Bubble size={29}/></div>
          <div className="community-composer-text"><strong>우리 동네에 물어보세요.</strong><p>집을 구하거나 이사를 준비할 때 궁금했던 것들</p></div>
          <Link href={questionLink} className="community-primary">질문하기 <span aria-hidden="true">→</span></Link>
        </div>
        <nav className="community-tabs" aria-label="커뮤니티 게시판">
          {COMMUNITY_CATEGORIES.map(c=><Link href={boardHref(edition,c.key)} key={c.key} className={c.key===activeCategory?'selected':''} aria-current={c.key===activeCategory?'page':undefined}>{c.label}</Link>)}
        </nav>
        {activeCategory === 'promo' && <div className="community-policy-note"><strong>업체홍보 게시판</strong><p>회원이 작성한 업체 소개입니다. 이동네의 인증이나 추천을 의미하지 않습니다. <Link href="/community-guidelines">홍보 기준</Link> · <Link href="/pricing">유료 광고 문의</Link></p></div>}
        <div className="community-toolbar">
          <div className="community-feed-title"><h2>{activeCategory==='all'?'최근 이야기':communityCategory(activeCategory).label}</h2>{!loading&&!loadError&&<span>{visible.length}개{posts.length===FETCH_LIMIT?' (최근 글 기준)':''}</span>}</div>
          <div className="community-filter-controls">
            <label className="community-feed-search"><SearchIcon/><input aria-label="불러온 게시글 검색" type="search" placeholder="최근 글 검색" value={search} onChange={e=>{setSearch(e.target.value);setLimit(PAGE_SIZE)}}/></label>
            <select aria-label="게시글 정렬" value={sort} onChange={e=>{setSort(e.target.value as typeof sort);setLimit(PAGE_SIZE)}}>
              <option value="latest">최신순</option><option value="replies">댓글 많은 순</option>{['all','qna'].includes(activeCategory)&&<option value="unanswered">답변 없는 질문</option>}
            </select>
          </div>
        </div>
        {loading?<BoardSkeleton/>:loadError?<div className="community-empty"><h3>게시글을 불러오지 못했습니다.</h3><p>잠시 후 다시 시도해 주세요.</p><button type="button" className="community-outline" onClick={()=>setRetry(n=>n+1)}>다시 불러오기</button></div>:visible.length===0?<div className="community-empty"><div className="community-empty-symbol"><Bubble size={32}/></div><h3>{search?'검색 결과가 없습니다.':sort==='unanswered'?'답변이 없는 질문이 없습니다.':'아직 여기에 등록된 글이 없습니다.'}</h3><p>{search?'다른 단어로 검색해 보세요.':'이웃들에게 첫 이야기를 남겨보세요.'}</p>{search?<button type="button" className="community-outline" onClick={()=>setSearch('')}>검색 초기화</button>:<div className="community-empty-actions"><Link href={writeLink} className="community-primary">글쓰기</Link>{edition!=='all'&&<Link href={boardHref('all',activeCategory)} className="community-outline">전체 지역 보기</Link>}</div>}</div>:<div className="community-threads" role="feed" aria-label="게시글 목록">{visible.slice(0,limit).map(p=><ThreadCard key={p.id} post={p} prefs={prefs} activity={p.authorId?activities[p.authorId]:undefined}/>)}</div>}
        {!loading&&!loadError&&visible.length>limit&&<button type="button" className="community-more" onClick={()=>setLimit(n=>n+PAGE_SIZE)}>이야기 더 보기 <span>↓</span></button>}
      </div>
      <SideRail edition={edition} posts={localPosts} loading={loading} error={loadError} category={activeCategory}/>
    </div>
  </div>
}
