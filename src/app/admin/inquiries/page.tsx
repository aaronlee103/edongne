'use client'
import {useEffect,useState} from 'react'
import Link from 'next/link'
import {INQUIRY_TOPICS,TOPIC_LABELS,type InquiryRow} from '@/lib/inquiries'

type Summary=Omit<InquiryRow,'message'>
const formatDate=(date:string)=>new Intl.DateTimeFormat('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'America/New_York'}).format(new Date(date))
async function request(url:string,init?:RequestInit){
  const res=await fetch(url,{cache:'no-store',...init})
  const data=await res.json()
  if(!res.ok)throw new Error(data.error||'요청을 처리하지 못했습니다.')
  return data
}
export default function AdminInquiriesPage(){
  const [rows,setRows]=useState<Summary[]>([])
  const [selected,setSelected]=useState<InquiryRow|null>(null)
  const [topic,setTopic]=useState('')
  const [status,setStatus]=useState('')
  const [page,setPage]=useState(0)
  const [count,setCount]=useState(0)
  const [unread,setUnread]=useState<number|null>(null)
  const [loading,setLoading]=useState(true)
  const [detailLoading,setDetailLoading]=useState(false)
  const [error,setError]=useState('')
  const [revision,setRevision]=useState(0)
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    let active=true
    setLoading(true);setError('')
    request('/api/admin/inquiries?'+new URLSearchParams({page:String(page),topic,status})).then(data=>{
      if(active){setRows(data.inquiries||[]);setCount(data.count||0);setUnread(data.unread)}
    }).catch(e=>{if(active)setError(e.message)}).finally(()=>{if(active)setLoading(false)})
    return()=>{active=false}
  },[page,topic,status,revision])
  async function open(id:string){
    setDetailLoading(true);setSelected(null);setError('')
    try{const data=await request('/api/admin/inquiries?id='+encodeURIComponent(id));setSelected(data.inquiry)}
    catch(e){setError(e instanceof Error?e.message:'문의를 불러오지 못했습니다.')}
    finally{setDetailLoading(false)}
  }
  async function changeStatus(next:string){
    if(!selected)return
    setBusy(true);setError('')
    try{await request('/api/admin/inquiries',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:selected.id,status:next})});setSelected({...selected,status:next});setRevision(r=>r+1)}
    catch(e){setError(e instanceof Error?e.message:'상태 변경에 실패했습니다.')}
    finally{setBusy(false)}
  }
  async function remove(){
    if(!selected||!confirm('이 문의를 영구 삭제하시겠습니까?'))return
    setBusy(true);setError('')
    try{await request('/api/admin/inquiries',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:selected.id})});setSelected(null);setPage(0);setRevision(r=>r+1)}
    catch(e){setError(e instanceof Error?e.message:'삭제에 실패했습니다.')}
    finally{setBusy(false)}
  }
  return <div>
    <div className="admin-page-heading"><div><h1>문의 관리</h1><p className="admin-view-description">전문가 등록, 광고·제휴 및 고객 문의를 확인하고 답변하세요.</p></div><Link href="/contact" className="admin-secondary">문의 폼 보기 ↗</Link></div>
    <div className="grid grid-cols-2 gap-3 mb-5">
      <div className="admin-panel p-4"><span className="text-sm text-muted">미확인 문의</span><strong className="block text-2xl mt-1">{unread===null?'—':unread.toLocaleString()}</strong></div>
      <div className="admin-panel p-4"><span className="text-sm text-muted">현재 조건의 문의</span><strong className="block text-2xl mt-1">{loading?'—':count.toLocaleString()}</strong></div>
    </div>
    <div className="admin-panel p-4 mb-4 flex flex-wrap gap-3 items-center">
      <label className="text-sm flex items-center gap-2">유형 <select className="border px-3 py-2 rounded bg-white" value={topic} onChange={e=>{setTopic(e.target.value);setPage(0)}}><option value="">전체</option>{INQUIRY_TOPICS.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
      <label className="text-sm flex items-center gap-2">상태 <select className="border px-3 py-2 rounded bg-white" value={status} onChange={e=>{setStatus(e.target.value);setPage(0)}}><option value="">전체</option><option value="unread">미확인</option><option value="read">확인</option></select></label>
      <button className="admin-secondary ml-auto" onClick={()=>setRevision(r=>r+1)}>새로고침</button>
    </div>
    {error&&<p role="alert" className="text-sm text-red-700 bg-red-50 p-3 mb-3">{error}</p>}
    <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-5">
      <div className="admin-panel overflow-hidden">
        {loading?<p className="p-10 text-center text-muted text-sm">불러오는 중…</p>:rows.length===0?<p className="p-10 text-center text-muted text-sm">해당 문의가 없습니다.</p>:rows.map(row=><button key={row.id} disabled={detailLoading||busy} onClick={()=>open(row.id)} className={`w-full text-left p-4 border-b border-border hover:bg-gray-50 ${selected?.id===row.id?'bg-gray-100':''}`}>
          <div className="flex items-center justify-between gap-2"><span className={`text-xs font-semibold ${row.status==='read'?'text-muted':'text-red-700'}`}>{row.status==='read'?'확인':'● 미확인'} · {TOPIC_LABELS[row.topic]||row.topic}</span><time className="text-xs text-muted">{formatDate(row.created_at)}</time></div>
          <strong className="block mt-2 text-sm break-all">{row.name}</strong><span className="text-xs text-muted break-all">{row.email}</span>
        </button>)}
        <div className="admin-pagination p-3"><span>{count? page*30+1+'–'+Math.min((page+1)*30,count)+' / '+count:'0개'}</span><div><button className="admin-secondary" disabled={loading||page===0} onClick={()=>setPage(p=>p-1)}>이전</button><button className="admin-secondary" disabled={loading||(page+1)*30>=count} onClick={()=>setPage(p=>p+1)}>다음</button></div></div>
      </div>
      <section className="admin-panel p-5 min-w-0">
        {detailLoading?<p className="p-8 text-sm text-muted text-center">문의 확인 중…</p>:selected?<div>
          <div className="flex items-center justify-between gap-3 mb-4"><span className="text-sm font-semibold text-muted">{TOPIC_LABELS[selected.topic]||selected.topic}</span><button disabled={busy} onClick={remove} className="text-xs text-red-700 underline">삭제</button></div>
          <h2 className="font-bold text-xl mb-4 break-all">{selected.name}</h2>
          <dl className="grid grid-cols-[70px_1fr] gap-3 text-sm mb-5"><dt className="text-muted">이메일</dt><dd className="break-all">{selected.email}</dd><dt className="text-muted">전화</dt><dd>{selected.phone||'미입력'}</dd><dt className="text-muted">접수일</dt><dd>{formatDate(selected.created_at)}</dd></dl>
          <div className="border-t border-border py-5"><h3 className="font-semibold text-sm mb-3">신청·문의 내용</h3><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{selected.message}</p></div>
          <div className="flex flex-wrap gap-2"><a className="admin-primary" href={`mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent('[이동네] 문의 답변')}`}>이메일 답변</a>{selected.phone&&<a className="admin-secondary" href={`tel:${selected.phone.replace(/[^+0-9]/g,'')}`}>전화</a>}<button className="admin-secondary" disabled={busy} onClick={()=>changeStatus(selected.status==='read'?'unread':'read')}>{selected.status==='read'?'미확인으로 변경':'확인 처리'}</button></div>
          {selected.topic==='business_register'&&<div className="mt-6 bg-gray-50 p-4 border border-border"><p className="text-sm mb-3">공개 동의 및 면허 등을 확인한 뒤 전문가 정보를 등록하세요. 문의 접수만으로 공개되지 않습니다.</p><Link className="admin-secondary" href="/admin/businesses">전문가 관리 →</Link></div>}
        </div>:<p className="text-center text-sm text-muted py-12">목록에서 문의를 선택해주세요.</p>}
      </section>
    </div>
  </div>
}
