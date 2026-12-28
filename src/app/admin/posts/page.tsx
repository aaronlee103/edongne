'use client'

import {useState,useEffect} from 'react'
import Link from 'next/link'
import {createClient} from '@/lib/supabase-client'
import {useAdminRegion} from '@/context/AdminRegionContext'
import {CATEGORY_LABELS,classifyEdition,EDITION_LABELS} from '@/lib/editions'
import {communityPostCategory,communityTitle} from '@/lib/community'
import {splitEditorialHeadline} from '@/lib/article-presentation'
import AdminIcon from '@/components/admin/AdminIcon'

const TYPES:Record<string,string>={all:'전체',community:'커뮤니티',promo:'업체홍보',notice:'공지',magazine:'매거진'}
const PAGE_SIZE=25
function regionFilterStr(selectedRegion:string){
  return selectedRegion==='ny'?'region.eq.ny,region.eq.all,region.is.null':`region.eq.${selectedRegion},region.eq.all`
}

export default function AdminPostsPage(){
  const {selectedRegion}=useAdminRegion()
  const [posts,setPosts]=useState<any[]>([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState(false)
  const [filter,setFilter]=useState('all')
  const [searchInput,setSearchInput]=useState('')
  const [search,setSearch]=useState('')
  const [page,setPage]=useState(0)
  const [count,setCount]=useState<number|null>(null)
  const [revision,setRevision]=useState(0)
  const [deleting,setDeleting]=useState<string|null>(null)
  useEffect(()=>{
    let active=true
    setLoading(true);setError(false);setPosts([])
    async function fetchPosts(){
      try{
        let query=createClient().from('posts').select('id,title,category,type,created_at,town,published,moderation_hidden,comments(id),votes(value)',{count:'exact'}).or(regionFilterStr(selectedRegion))
        if(filter==='promo')query=query.eq('type','community').or('title.like.[업체홍보]%,title.like.[뉴욕] [업체홍보]%,title.like.[뉴저지] [업체홍보]%')
        else if(filter!=='all')query=query.eq('type',filter)
        if(search)query=query.ilike('title','%'+search+'%')
        const {data,error,count}=await query.order('created_at',{ascending:false}).order('id',{ascending:false}).range(page*PAGE_SIZE,(page+1)*PAGE_SIZE-1)
        if(!active)return
        if(error){setError(true);return}
        setPosts(data||[]);setCount(count)
        if(count!==null&&page>0&&page*PAGE_SIZE>=count)setPage(Math.max(0,Math.ceil(count/PAGE_SIZE)-1))
      }catch{if(active)setError(true)}
      finally{if(active)setLoading(false)}
    }
    fetchPosts()
    return ()=>{active=false}
  },[filter,search,page,selectedRegion,revision])
  async function deletePost(post:any){
    const id=post.id; if(deleting)return
    const hide=post.published!==false&&!post.moderation_hidden
    const reason=prompt(hide?'숨김 사유를 입력하세요.':'복구 사유를 입력하세요.'); if(!reason?.trim())return
    setDeleting(id)
    try{
      const {error}=post.type==='community'?await createClient().rpc('admin_moderate_content',{kind:'post',item:id,hide,reason_text:reason.trim()}):await createClient().from('posts').update({published:!hide}).eq('id',id)
      if(error){alert('삭제 실패: '+error.message);return}
      setRevision(n=>n+1)
    }catch{alert('삭제하지 못했습니다. 다시 시도해 주세요.')}
    finally{setDeleting(null)}
  }
  return <div className="admin-posts-page">
    <div className="admin-page-heading"><div><h1>게시글 관리</h1><p>커뮤니티부터 매거진까지 모든 게시글을 관리하세요.</p></div><Link className="admin-secondary" href="/admin/magazine">매거진 관리 <AdminIcon name="arrow" size={16}/></Link></div>
    <div className="admin-list-toolbar">
      <div className="admin-filter-tabs" aria-label="게시글 유형">{Object.entries(TYPES).map(([key,label])=><button key={key} aria-pressed={key===filter} onClick={()=>{setFilter(key);setPage(0)}}>{label}</button>)}</div>
      <form className="admin-list-search" onSubmit={e=>{e.preventDefault();setPage(0);setSearch(searchInput.trim())}}><input aria-label="게시글 제목 검색" value={searchInput} onChange={e=>setSearchInput(e.target.value)} placeholder="게시글 제목 검색"/><button type="submit" className="admin-secondary" aria-label="검색"><AdminIcon name="search" size={17}/></button>{search&&<button type="button" className="admin-secondary" onClick={()=>{setSearchInput('');setSearch('');setPage(0)}}>초기화</button>}</form>
    </div>
    <p className="admin-list-count mb-3">{loading?'불러오는 중':error?'조회 실패':count===null?'게시글 목록':`전체 ${count.toLocaleString()}개`}</p>
    <div className="admin-list-table"><table><colgroup><col style={{width:'38%'}}/><col style={{width:'10%'}}/><col style={{width:'12%'}}/><col style={{width:'10%'}}/><col style={{width:'8%'}}/><col style={{width:'10%'}}/><col style={{width:'12%'}}/></colgroup>
      <thead><tr><th>제목</th><th>유형</th><th>분류</th><th>지역</th><th>댓글</th><th>등록일</th><th>관리</th></tr></thead>
      <tbody>{loading?<tr><td colSpan={7} className="admin-loading">불러오는 중입니다.</td></tr>:error?<tr><td colSpan={7} className="admin-loading">불러오지 못했습니다. <button className="admin-text-link" onClick={()=>setRevision(n=>n+1)}>다시 시도</button></td></tr>:!posts.length?<tr><td colSpan={7} className="admin-loading">조건에 맞는 게시글이 없습니다.</td></tr>:posts.map(post=>{
        const edition=classifyEdition(post)
        const displayCategory=post.type==='community'?communityPostCategory(post):post.category
        const {headline,deck}=post.type==='community'?{headline:communityTitle(post.title),deck:''}:splitEditorialHeadline(post.title)
        return <tr key={post.id}><td><div className="admin-article-cell"><div><Link href={`/post/${post.id}`} title={post.title}>{headline}</Link>{deck&&<span className="admin-list-subtitle">{deck}</span>}{post.published===false&&<span className="admin-status draft mt-1">비공개</span>}</div></div></td><td className="admin-nowrap">{TYPES[post.type]||post.type}</td><td className="admin-nowrap">{displayCategory==='promo'?'업체홍보':CATEGORY_LABELS[displayCategory]||(displayCategory==='topic'?'토픽':displayCategory)}</td><td className="admin-nowrap">{edition==='ny'||edition==='nj'?EDITION_LABELS[edition]:'공통·미분류'}</td><td><Link href={`/admin/comments?post=${post.id}`}>{post.comments?.length||0}개</Link><div className="admin-list-subtitle">비추천 {post.votes?.filter((v:any)=>v.value===-1).length||0}</div></td><td className="admin-date admin-nowrap">{new Date(post.created_at).toLocaleDateString('ko-KR',{timeZone:'America/New_York'})}</td><td><div className="admin-list-actions"><Link href={`/post/${post.id}/edit`}>수정</Link><button disabled={!!deleting} className="text-red-500" onClick={()=>deletePost(post)}>{post.published===false||post.moderation_hidden?'복구':'숨김'}</button></div></td></tr>
      })}</tbody>
    </table></div>
    <div className="admin-pagination"><span>{count===null||error?'':count===0?'0개':`${(page*PAGE_SIZE+1).toLocaleString()}–${Math.min((page+1)*PAGE_SIZE,count).toLocaleString()} / ${count.toLocaleString()}개`}</span><div><button className="admin-secondary" disabled={loading||page===0} onClick={()=>setPage(p=>p-1)}>이전</button><button className="admin-secondary" disabled={loading||error||count===null||(page+1)*PAGE_SIZE>=count} onClick={()=>setPage(p=>p+1)}>다음</button></div></div>
  </div>
}
