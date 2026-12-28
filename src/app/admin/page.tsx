'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase-client'
import { useAdminRegion } from '@/context/AdminRegionContext'
import { CATEGORY_LABELS, classifyEdition, EDITION_LABELS } from '@/lib/editions'
import { splitEditorialHeadline, editorialTitleError, editorialTitleOnSave } from '@/lib/article-presentation'
import { aggregateViews, type ViewEvent } from '@/lib/admin-analytics'
import AdminIcon, {type AdminIconName} from '@/components/admin/AdminIcon'

const PAGE_SIZE=1000
const MAX_VIEW_ROWS=20000
const fmt=(value:number|null)=>value===null?'—':value.toLocaleString('en-US')
const dateFmt=(value:string)=>new Intl.DateTimeFormat('ko-KR',{month:'short',day:'numeric',timeZone:'America/New_York'}).format(new Date(value))
const labels:Record<string,string>={'/':'메인 페이지','/realtors':'부동산·리얼터','/builders':'건축·인테리어','/lawyers':'변호사','/mortgage':'주택융자','/movers':'이사','/businesses':'업체 디렉토리','/board':'커뮤니티','/listings':'부동산 매물','/mypage':'마이페이지','/auth':'로그인','/write':'글쓰기','/pricing':'광고 요금','/contact':'문의','/about':'소개','/business-register':'업체 등록','/privacy':'개인정보처리방침','/realestate/ny':'뉴욕 부동산 가이드','/realestate/nj':'뉴저지 부동산 가이드'}
type Stats={posts:number|null;users:number|null;businesses:number|null;reports:number|null;inquiries:number|null;pending:number|null;restricted:number|null}
type RecentPost={id:string;title:string;category:string;type:string;created_at:string;published:boolean|null;town?:string|null}
type Analytics=Omit<ReturnType<typeof aggregateViews>,'topPages'>&{partial:boolean;topPages:{path:string;count:number;label:string}[]}
const initialStats:Stats={posts:null,users:null,businesses:null,reports:null,inquiries:null,pending:null,restricted:null}
const TYPE_LABELS:Record<string,string>={community:'커뮤니티',notice:'공지',magazine:'매거진'}

function regionFilter(selectedRegion:string){
  return selectedRegion==='ny'?'region.eq.ny,region.eq.all,region.is.null':`region.eq.${selectedRegion},region.eq.all`
}
function StatCard({label,value,href,icon,attention}:{label:string;value:number|null;href:string;icon:AdminIconName;attention?:boolean}){
  return <Link href={href} className="admin-stat">
    <div className="admin-stat-top"><span>{label}</span><AdminIcon name={icon} size={20}/></div>
    <strong className={attention&&!!value?'admin-stat-attention':''}>{fmt(value)}</strong>
    <span className="admin-stat-link">관리하기 <AdminIcon name="arrow" size={14}/></span>
  </Link>
}

async function getAnalytics(supabase:ReturnType<typeof createClient>):Promise<Analytics>{
  // Supabase limits a select to 1,000 rows. Page through the same cohort for
  // every metric, using a bounded snapshot so totals cannot be smaller than week.
  const rows:ViewEvent[]=[]
  const now=new Date()
  let partial=false
  for(let from=0;from<=MAX_VIEW_ROWS;from+=PAGE_SIZE){
    const to=Math.min(from+PAGE_SIZE-1,MAX_VIEW_ROWS)
    const {data,error}=await supabase.from('page_views').select('path,visitor_id,created_at').not('visitor_id','is',null).lte('created_at',now.toISOString()).order('created_at',{ascending:false}).order('id',{ascending:false}).range(from,to)
    if(error)throw error
    if(!data?.length)break
    rows.push(...data as ViewEvent[])
    if(rows.length>MAX_VIEW_ROWS){rows.pop();partial=true;break}
    if(data.length<to-from+1)break
  }
  const summary=aggregateViews(rows,now)
  const topPages=summary.topPages.map(p=>({...p,label:labels[p.path]||p.path}))
  const uuid='[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'
  const postIds=topPages.filter(p=>new RegExp('^/post/'+uuid+'$').test(p.path)).map(p=>p.path.slice(6))
  const businessIds=topPages.filter(p=>new RegExp('^/business/'+uuid+'$').test(p.path)).map(p=>p.path.slice(10))
  const [posts,businesses]=await Promise.all([
    postIds.length?supabase.from('posts').select('id,title').in('id',postIds):Promise.resolve({data:[]}),
    businessIds.length?supabase.from('businesses').select('id,kor_name').in('id',businessIds):Promise.resolve({data:[]}),
  ])
  const postNames=new Map((posts.data||[]).map(p=>[p.id,p.title]))
  const businessNames=new Map((businesses.data||[]).map(p=>[p.id,p.kor_name]))
  topPages.forEach(p=>{
    if(p.path.startsWith('/post/'))p.label=postNames.get(p.path.slice(6))||p.label
    if(p.path.startsWith('/business/'))p.label=businessNames.get(p.path.slice(10))||p.label
  })
  return {...summary,partial,topPages}
}

export default function AdminDashboard(){
  const {selectedRegion}=useAdminRegion()
  const [stats,setStats]=useState<Stats>(initialStats)
  const [recent,setRecent]=useState<RecentPost[]>([])
  const [analytics,setAnalytics]=useState<Analytics|null>(null)
  const [dataLoading,setDataLoading]=useState(true)
  const [analyticsLoading,setAnalyticsLoading]=useState(true)
  const [dataError,setDataError]=useState(false)
  const [recentError,setRecentError]=useState(false)
  const [analyticsError,setAnalyticsError]=useState(false)
  const [refresh,setRefresh]=useState(0)
  const refreshDashboard=useCallback(()=>setRefresh(n=>n+1),[])

  useEffect(()=>{
    let active=true
    const supabase=createClient(),rf=regionFilter(selectedRegion)
    setStats(initialStats);setRecent([]);setDataLoading(true);setDataError(false);setRecentError(false)
    async function load(){
      try{
        const [posts,businesses,reports,users,inquiries,latest,pending,restricted]=await Promise.all([
          supabase.from('posts').select('id',{count:'exact',head:true}).or(rf),
          supabase.from('businesses').select('id',{count:'exact',head:true}),
          supabase.from('reports').select('id',{count:'exact',head:true}).eq('status','pending'),
          supabase.from('users').select('id',{count:'exact',head:true}),
          supabase.from('inquiries').select('id',{count:'exact',head:true}).or('status.neq.read,status.is.null'),
          supabase.from('posts').select('id,title,category,type,created_at,published,town').or(rf).order('created_at',{ascending:false}).limit(6),
          supabase.from('member_access').select('user_id',{count:'exact',head:true}).eq('status','pending'),
          supabase.from('member_access').select('user_id',{count:'exact',head:true}).or('blocked.eq.true,suspended_until.gt.'+new Date().toISOString()),
        ])
        if(!active)return
        setStats({posts:posts.error?null:posts.count,users:users.error?null:users.count,businesses:businesses.error?null:businesses.count,reports:reports.error?null:reports.count,inquiries:inquiries.error?null:inquiries.count,pending:pending.error?null:pending.count,restricted:restricted.error?null:restricted.count})
        setDataError([posts,businesses,reports,users,inquiries,pending,restricted].some(r=>!!r.error))
        setRecentError(!!latest.error);setRecent((latest.data||[]) as RecentPost[])
      }catch{if(active){setDataError(true);setRecentError(true)}}
      finally{if(active)setDataLoading(false)}
    }
    load()
    return ()=>{active=false}
  },[selectedRegion,refresh])

  useEffect(()=>{
    let active=true
    setAnalyticsLoading(true);setAnalyticsError(false);setAnalytics(null)
    getAnalytics(createClient()).then(a=>{if(active)setAnalytics(a)}).catch(()=>{if(active)setAnalyticsError(true)}).finally(()=>{if(active)setAnalyticsLoading(false)})
    return ()=>{active=false}
  },[refresh])

  const today=new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'long',timeZone:'America/New_York'}).format(new Date())
  const maxDay=Math.max(1,...(analytics?.days.map(d=>d.count)||[]))
  const maxPage=Math.max(1,...(analytics?.topPages.map(p=>p.count)||[]))
  return <div className="admin-dashboard">
    <div className="admin-page-heading">
      <div><p className="admin-heading-date">{today}</p><h1>대시보드</h1><p>이동네의 발행 현황과 운영 정보를 확인하세요.</p></div>
      <div className="admin-heading-actions"><button className="admin-secondary" disabled={dataLoading||analyticsLoading} onClick={refreshDashboard}><AdminIcon name="refresh" size={17}/> 새로고침</button><Link className="admin-primary" href="/admin/magazine?new=1"><AdminIcon name="plus" size={18}/> 새 기사 작성</Link></div>
    </div>
    <div className="admin-stats-grid">
      <StatCard label="전체 게시글" value={stats.posts} href="/admin/posts" icon="article"/>
      <StatCard label="가입 회원" value={stats.users} href="/admin/users" icon="users"/>
      <StatCard label="가입 승인 대기" value={stats.pending} href="/admin/users?status=pending" icon="users" attention/>
      <StatCard label="활동 제한 회원" value={stats.restricted} href="/admin/users?status=restricted" icon="report" attention/>
      <StatCard label="등록 업체" value={stats.businesses} href="/admin/businesses" icon="business"/>
      <StatCard label="미처리 신고" value={stats.reports} href="/admin/reports" icon="report" attention/>
      <StatCard label="미확인 문의" value={stats.inquiries} href="/admin/inquiries" icon="mail" attention/>
    </div>
    {dataError&&<p className="admin-inline-error" role="status">일부 운영 현황을 불러오지 못했습니다. — 표시는 확인되지 않은 수치입니다.</p>}
    <section className="admin-panel admin-analytics-panel">
      <div className="admin-panel-heading"><div><h2>방문자 분석</h2><p>사이트 방문 세션 기준 · 뉴욕 시간</p></div><a href="https://analytics.google.com" target="_blank" rel="noopener noreferrer" className="admin-text-link">Google Analytics <AdminIcon name="external" size={16}/></a></div>
      {analyticsLoading?<div className="admin-loading">방문자 데이터를 불러오는 중입니다.</div>:analyticsError||!analytics?<div className="admin-loading">방문자 데이터를 불러오지 못했습니다. <button className="admin-text-link" onClick={refreshDashboard}>다시 시도</button></div>:<>
        <div className="admin-metrics">
          {[['오늘',analytics.today],['최근 7일',analytics.week],['전체 기록',analytics.total]].map(([label,num],i)=><div key={label}><span>{label}</span><strong>{fmt(num as number)}{analytics.partial&&i===2?<small>+</small>:null}</strong></div>)}
        </div>
        <div className="admin-analytics-grid">
          <div className="admin-chart">
            <h3>최근 7일 방문 추이</h3><p>일별 고유 방문 세션</p>
            <div className="admin-chart-bars" role="img" aria-label={analytics.days.map(({date,count})=>date+' '+count+'회').join(', ')}>
              {analytics.days.map(({date,count},i)=><div className="admin-chart-column" key={date}><span className="admin-chart-value">{count}</span><div className="admin-chart-track"><div className={`admin-chart-bar ${i===6?'today':''}`} style={{height:Math.max(count?3:0,count/maxDay*100)+'%'}}/></div><span className="admin-chart-date">{Number(date.slice(5,7))}/{Number(date.slice(8))}</span></div>)}
            </div>
          </div>
          <div className="admin-popular"><h3>최근 7일 많이 본 페이지</h3>{analytics.topPages.length?<div className="admin-popular-list">{analytics.topPages.map((page,i)=><Link key={page.path} href={page.path} title={page.label}><span className="admin-popular-rank">{i+1}</span><div><span className="admin-popular-title">{page.label}</span><div className="admin-popular-track"><span style={{width:page.count/maxPage*100+'%'}}/></div></div><strong>{fmt(page.count)}</strong></Link>)}</div>:<p className="admin-loading">최근 방문 기록이 없습니다.</p>}</div>
        </div>
        <p className="admin-analytics-note">{analytics.partial?'최근 최대 20,000개 방문 기록 기준. 이전 기록이 더 있어 전체 수치는 최소값입니다. ':'전체 조회 가능한 방문 기록 기준. '}한 세션에서 여러 페이지를 보면 페이지별 집계에는 각각 포함됩니다.</p>
      </>}
    </section>
    <div className="admin-lower-grid">
      <section className="admin-panel admin-recent-panel">
        <div className="admin-panel-heading"><div><h2>최근 게시글</h2><p>가장 최근에 등록된 글</p></div><Link href="/admin/posts" className="admin-text-link">전체 보기 <AdminIcon name="arrow" size={16}/></Link></div>
        {dataLoading?<p className="admin-loading">불러오는 중...</p>:recentError?<p className="admin-loading">게시글을 불러오지 못했습니다.</p>:!recent.length?<p className="admin-loading">등록된 게시글이 없습니다.</p>:<div className="admin-recent-list">{recent.map(post=>{
          const edition=classifyEdition(post)
          const title=post.type==='magazine'||post.type==='notice'?splitEditorialHeadline(post.title).headline:post.title
          return <div key={post.id} className="admin-recent-row"><div className="admin-recent-info"><div className="admin-recent-meta">{edition==='ny'||edition==='nj'?EDITION_LABELS[edition]:'공통·미분류'} · {CATEGORY_LABELS[post.category]||TYPE_LABELS[post.type]||post.category}</div><Link href={`/post/${post.id}`} title={post.title}>{title}</Link><span>{dateFmt(post.created_at)}</span></div><span className={`admin-status ${post.published===false?'draft':'live'}`}>{post.published===false?'비공개':'공개'}</span><Link className="admin-recent-edit" href={`/post/${post.id}/edit`}>수정</Link></div>
        })}</div>}
      </section>
      <QuickWrite onWrite={refreshDashboard}/>
    </div>
  </div>
}

function QuickWrite({onWrite}:{onWrite:()=>void}){
  const [title,setTitle]=useState(''),[content,setContent]=useState(''),[deck,setDeck]=useState('')
  const [type,setType]=useState<'community'|'notice'|'magazine'>('community')
  const [loading,setLoading]=useState(false)
  const [message,setMessage]=useState('')
  async function handleSubmit(e:React.FormEvent){
    e.preventDefault()
    if(!title.trim()||!content.trim()||loading)return
    const titleError=type==='magazine'?editorialTitleError(title,deck):null
    if(titleError){setMessage(titleError);return}
    setLoading(true);setMessage('')
    try{
      const supabase=createClient()
      const {data:{user}}=await supabase.auth.getUser()
      if(!user){setMessage('로그인이 필요합니다.');return}
      const {error}=await supabase.from('posts').insert({user_id:user.id,type,category:type==='community'?'free':'topic',title:type==='magazine'?editorialTitleOnSave(title,deck):title.trim(),content:content.trim()})
      if(error){setMessage('게시하지 못했습니다: '+error.message);return}
      setTitle('');setDeck('');setContent('');setMessage('게시되었습니다.');onWrite()
    }catch{setMessage('게시하지 못했습니다. 다시 시도해 주세요.')}
    finally{setLoading(false)}
  }
  return <section className="admin-panel admin-quick-write">
    <div className="admin-panel-heading"><div><h2>빠른 글쓰기</h2><p>간단한 공지나 이야기를 게시하세요.</p></div></div>
    <form onSubmit={handleSubmit}>
      <div className="admin-segments" aria-label="글 유형">{(['community','notice','magazine'] as const).map(t=><button key={t} type="button" aria-pressed={type===t} className={type===t?'selected':''} onClick={()=>setType(t)}>{TYPE_LABELS[t]}</button>)}</div>
      <label htmlFor="quick-title">제목</label><input id="quick-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="제목 입력" required/>
      {type==='magazine'&&<><label htmlFor="quick-deck">부제목 (선택)</label><textarea id="quick-deck" rows={2} value={deck} onChange={e=>setDeck(e.target.value)} placeholder="핵심 수치 또는 기사 설명" /></>}
      <label htmlFor="quick-content">내용</label><textarea id="quick-content" rows={5} value={content} onChange={e=>setContent(e.target.value)} placeholder="내용 입력" required/>
      {message&&<p role="status" className="admin-quick-message">{message}</p>}
      <button className="admin-primary" type="submit" disabled={loading||!title.trim()||!content.trim()}>{loading?'게시 중...':'게시하기'} <AdminIcon name="arrow" size={16}/></button>
    </form>
  </section>
}
