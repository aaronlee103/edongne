'use client'

import Link from 'next/link'
import { SocialHeaderLinks } from './SocialFollow'
import WinterBrand from './WinterBrand'
import { useState, useEffect } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase-client'
import { EDITIONS, parseEdition, editionHref } from '@/lib/editions'
import { boardHref, communityCategory } from '@/lib/community'

export default function Header() {
  const params=useSearchParams()
  return <HeaderView params={params}/>
}

// Static pages keep a complete masthead while the query-aware header hydrates.
export function HeaderFallback() {
  return <HeaderView params={new URLSearchParams()} authEnabled={false}/>
}
function HeaderView({params,authEnabled=true}:{params:Pick<URLSearchParams,'get'>;authEnabled?:boolean}) {
  const [menuOpen,setMenuOpen]=useState(false)
  const [searchOpen,setSearchOpen]=useState(false)
  const [search,setSearch]=useState('')
  const [user,setUser]=useState<any>(null)
  const [role,setRole]=useState('user')
  const path=usePathname()
  const router=useRouter()
  const edition=parseEdition(params.get('edition'))
  const category=params.get('category')||'all'
  const section=params.get('section')||''
  useEffect(()=>{
    if(!authEnabled)return
    const supabase=createClient()
    let active=true
    let currentId:string|null|undefined
    let loadedAt=0
    let generation=0
    const update=async(session:any)=>{
      if(!active)return
      const next=session?.user||null
      const id=next?.id||null
      setUser(next)
      // INITIAL_SESSION and SIGNED_IN/TOKEN_REFRESHED can fire back-to-back.
      // Keep the same user's role during refresh; never retain another user's.
      if(id===currentId&&Date.now()-loadedAt<60_000)return
      if(id!==currentId)setRole('user')
      currentId=id
      loadedAt=Date.now()
      const revision=++generation
      if(!id)return
      const {data,error}=await supabase.from('users').select('role').eq('id',id).single()
      if(active&&revision===generation){
        if(error)loadedAt=0
        setRole(data?.role||'user')
      }
    }
    // INITIAL_SESSION already supplies the initial session. Defer DB work
    // out of the Supabase auth callback to avoid locking the auth client.
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>update(session),0)})
    return ()=>{active=false;subscription.unsubscribe()}
  },[authEnabled])
  useEffect(()=>{setMenuOpen(false);setSearchOpen(false)},[path,edition,category,section])
  const nav=[
    {label:'홈',href:editionHref('/',edition),active:path==='/'&&category==='all'&&!section&&!params.get('search')},
    {label:'동네 탐색',href:editionHref('/',edition,{section:'town'}),active:path==='/'&&(section==='town'||category==='neighborhood')},
    {label:'부동산',href:editionHref('/',edition,{category:'realestate'}),active:path==='/'&&category==='realestate'},
    {label:'주택융자',href:editionHref('/',edition,{category:'finance'}),active:path==='/'&&category==='finance'},
    {label:'법률·세금',href:editionHref('/',edition,{category:'legal'}),active:path==='/'&&category==='legal'},
    {label:'집 관리',href:editionHref('/',edition,{category:'homecare'}),active:path==='/'&&['homecare','living','construction'].includes(category)},
    {label:'커뮤니티',href:editionHref('/board',edition),active:path==='/board'||path==='/write'},
    {label:'전문가 찾기',href:editionHref('/realtors',edition),active:['/realtors','/builders','/lawyers','/mortgage','/movers'].includes(path)},
  ]
  function submitSearch(e:React.FormEvent){e.preventDefault();if(!search.trim())return;router.push(editionHref('/',edition,{search:search.trim()}));setSearchOpen(false);setSearch('')}
  async function logout(){await createClient().auth.signOut();setUser(null);window.location.href='/'}
  return <header className="mag-header">
    <div className="mag-wrap mag-topbar"><span className="mag-top-tagline">뉴욕·뉴저지 부동산 매거진</span><div className="mag-top-social-actions"><SocialHeaderLinks/><div className="mag-toplinks">
      <Link href="#newsletter">뉴스레터</Link>
      {user?<><Link href="/mypage">마이페이지</Link>{['super','editor'].includes(role)&&<Link href="/admin">관리</Link>}<button onClick={logout}>로그아웃</button></>:<Link href="/auth">로그인</Link>}
    </div></div></div>
    <div className="mag-wrap mag-masthead">
      <WinterBrand/>
      <nav className="mag-editions" aria-label="지역 매거진">
        {EDITIONS.map(e=><Link prefetch={false} key={e.value} href={path==='/board'?boardHref(e.value,communityCategory(params.get('cat')).key):editionHref('/',e.value)} className={edition===e.value?'selected':''} aria-current={edition===e.value?'page':undefined}>{e.label}<span>{e.english}</span></Link>)}
      </nav>
      <div className="mag-head-actions">
        <button type="button" className="mag-search-toggle" onClick={()=>setSearchOpen(v=>!v)} aria-expanded={searchOpen} aria-label="기사 검색"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5" strokeLinecap="round"/></svg><span>검색</span></button>
        <Link className="mag-solid" href="/pricing">광고 문의</Link>
        <button type="button" className="mag-menu" aria-label="추가 메뉴" aria-expanded={menuOpen} onClick={()=>setMenuOpen(v=>!v)}>☰</button>
      </div>
    </div>
    <div className="mag-nav-border"><nav className="mag-wrap mag-mainnav" aria-label="부동산 카테고리">{nav.map(item=><Link prefetch={false} href={item.href} key={item.label} className={item.active?'active':''} aria-current={item.active?'page':undefined}>{item.label}</Link>)}</nav></div>
    {menuOpen&&<nav className="mag-wrap mag-extra-nav" aria-label="추가 메뉴">
      <Link href={editionHref('/',edition,{category:'editor'})}>에디터 픽</Link><Link href={editionHref('/',edition,{category:'neighborhood'})}>이동네어때</Link>
      <Link href={editionHref('/',edition,{category:'living'})}>생활정보</Link><Link href={editionHref('/',edition,{category:'construction'})}>건축·인테리어</Link>
      <Link href={editionHref('/mortgage',edition)}>융자 업체</Link><Link href={editionHref('/lawyers',edition)}>변호사</Link><Link href={editionHref('/builders',edition)}>건축 업체</Link><Link href={editionHref('/movers',edition)}>이사</Link>
      <Link href="/listings">매물</Link><Link href="/business-register">업체 등록 문의</Link>{user&&<Link href={editionHref('/write',edition)}>글쓰기</Link>}
    </nav>}
    {searchOpen&&<form className="mag-wrap mag-searchbar" onSubmit={submitSearch}><input type="search" value={search} onChange={e=>setSearch(e.target.value)} aria-label="검색어" placeholder="동네, 시세, 부동산 정보를 검색하세요" autoFocus/><button className="mag-solid" type="submit">검색</button><button type="button" onClick={()=>setSearchOpen(false)}>닫기</button></form>}
  </header>
}

