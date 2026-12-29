'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase-client'
import { AdminRegionProvider, useAdminRegion } from '@/context/AdminRegionContext'
import { REGIONS } from '@/lib/regions'
import AdminIcon, {type AdminIconName} from '@/components/admin/AdminIcon'
import './admin.css'

type NavItem = {href:string; label:string; icon:AdminIconName}
const NAV: {label?:string; items:NavItem[]}[] = [
  {items:[{href:'/admin',label:'대시보드',icon:'dashboard'}]},
  {label:'콘텐츠',items:[{href:'/admin/magazine',label:'매거진',icon:'article'},{href:'/admin/newsroom',label:'발행 관리',icon:'check'},{href:'/admin/posts',label:'게시글',icon:'posts'}]},
  {label:'비즈니스',items:[{href:'/admin/businesses',label:'업체·전문가',icon:'business'},{href:'/admin/ads',label:'광고',icon:'ads'},{href:'/admin/inquiries',label:'문의',icon:'mail'}]},
  {label:'커뮤니티 운영',items:[{href:'/admin/users',label:'회원',icon:'users'},{href:'/admin/comments',label:'댓글',icon:'posts'},{href:'/admin/reports',label:'신고',icon:'report'}]},
]
const ALLOWED_ROLES = ['super', 'editor']

function AccessScreen({loading, failed, onRetry}:{loading:boolean;failed:boolean;onRetry:()=>void}) {
  return <div className="admin-access">
    <img src="/logo.svg" alt="이동네" width="108" height="45"/>
    <h1>{loading?'관리자 권한 확인 중':failed?'권한을 확인하지 못했습니다':'접근 권한이 없습니다'}</h1>
    <p>{loading?'잠시만 기다려 주세요.':failed?'연결 상태를 확인하고 다시 시도해 주세요.':'관리자(super/editor) 계정으로 로그인해주세요.'}</p>
    {!loading&&<div className="admin-access-actions">{failed?<button className="admin-primary" onClick={onRetry}>다시 시도</button>:<Link className="admin-primary" href="/auth?next=%2Fadmin">로그인</Link>}<Link className="admin-secondary" href="/">사이트로 돌아가기</Link></div>}
  </div>
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router=useRouter()
  const pathname=usePathname()
  const [authorized,setAuthorized]=useState(false)
  const [loading,setLoading]=useState(true)
  const [failed,setFailed]=useState(false)
  const [retry,setRetry]=useState(0)

  useEffect(()=>{
    let active=true
    async function checkAuth(){
      setLoading(true);setFailed(false)
      try{
        const supabase=createClient()
        const {data:{user},error}=await supabase.auth.getUser()
        if(!active)return
        if(!user){router.replace('/auth?next='+encodeURIComponent(pathname||'/admin'));return}
        if(error)throw error
        const {data:profile,error:profileError}=await supabase.from('users').select('role').eq('id',user.id).single()
        if(!active)return
        if(profileError)throw profileError
        setAuthorized(!!profile&&ALLOWED_ROLES.includes(profile.role))
      }catch{if(active){setFailed(true);setAuthorized(false)}}
      finally{if(active)setLoading(false)}
    }
    checkAuth()
    return ()=>{active=false}
  },[retry,router])
  if(loading||!authorized)return <AccessScreen loading={loading} failed={failed} onRetry={()=>setRetry(n=>n+1)}/>
  return <AdminRegionProvider><AdminLayoutInner>{children}</AdminLayoutInner></AdminRegionProvider>
}

function AdminLayoutInner({children}:{children:React.ReactNode}){
  const pathname=usePathname()
  const {selectedRegion,setSelectedRegion,userRole,isRegionAllowed,loading}=useAdminRegion()
  const [menuOpen,setMenuOpen]=useState(false)
  const [loggingOut,setLoggingOut]=useState(false)
  const region=REGIONS.find(r=>r.code===selectedRegion)?.name_ko||selectedRegion
  const current=NAV.flatMap(group=>group.items).find(item=>item.href===pathname)
  const pageLabel=current?.label||(pathname==='/admin/content'?'콘텐츠 관리':'관리자')
  useEffect(()=>setMenuOpen(false),[pathname])
  async function logout(){
    setLoggingOut(true)
    const {error}=await createClient().auth.signOut()
    if(error){setLoggingOut(false);alert('로그아웃하지 못했습니다. 다시 시도해 주세요.');return}
    window.location.href='/'
  }

  return <div className="admin-shell">
    <aside className={`admin-sidebar ${menuOpen?'is-open':''}`} id="admin-nav">
      <Link href="/admin" className="admin-brand"><img src="/logo.svg" alt="이동네" width="108" height="45"/><span>관리자</span></Link>
      <div className="admin-region">
        <span className="admin-region-dot"/>
        <div><strong>{region.replace('/','·')}</strong><small>{loading?'권한 확인 중':userRole==='super'?'슈퍼관리자':'에디터'}</small></div>
        {REGIONS.length>1&&<select aria-label="관리 지역" value={selectedRegion} onChange={e=>setSelectedRegion(e.target.value)}>{REGIONS.map(r=><option key={r.code} value={r.code} disabled={!isRegionAllowed(r.code)}>{r.name_ko}</option>)}</select>}
      </div>
      <nav aria-label="관리자 메뉴" className="admin-nav">
        {NAV.map((group,index)=><div className="admin-nav-group" key={index}>
          {group.label&&<h2>{group.label}</h2>}
          {group.items.map(item=><Link key={item.href} href={item.href} aria-current={pathname===item.href?'page':undefined} className={pathname===item.href?'is-active':''}><AdminIcon name={item.icon}/><span>{item.label}</span>{pathname===item.href&&<span className="admin-active-mark"/>}</Link>)}
        </div>)}
      </nav>
      <div className="admin-sidebar-footer"><Link href="/"><AdminIcon name="external" size={17}/> 사이트 보기</Link><button disabled={loggingOut} onClick={logout}><AdminIcon name="logout" size={17}/>{loggingOut?'로그아웃 중':'로그아웃'}</button></div>
    </aside>
    {menuOpen&&<button type="button" className="admin-menu-backdrop" aria-label="메뉴 닫기" onClick={()=>setMenuOpen(false)}/>}
    <div className="admin-workspace">
      <header className="admin-topbar">
        <div className="admin-topbar-left"><button type="button" className="admin-menu-toggle" aria-label={menuOpen?'메뉴 닫기':'메뉴 열기'} aria-controls="admin-nav" aria-expanded={menuOpen} onClick={()=>setMenuOpen(v=>!v)}><AdminIcon name={menuOpen?'close':'menu'} size={24}/></button><span className="admin-topbar-breadcrumb">관리자 <span>/</span> <strong>{pageLabel}</strong></span></div>
        <Link href="/" className="admin-topbar-site">사이트 보기 <AdminIcon name="external" size={15}/></Link>
      </header>
      <main className="admin-workspace-main">{loading?<div className="admin-panel admin-loading">관리 지역을 확인하고 있습니다.</div>:children}</main>
    </div>
  </div>
}
