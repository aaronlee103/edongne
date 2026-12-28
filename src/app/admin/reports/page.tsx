'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase-client'

export default function AdminReportsPage() {
  const supabase = createClient()
  const [reports, setReports] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)

  const [page,setPage]=useState(0),[count,setCount]=useState(0)
  useEffect(() => { fetchReports() }, [page])

  async function fetchReports() {
    setLoading(true)
    const { data,error,count:total } = await supabase
      .from('reports')
      .select('*',{count:'exact'})
      .order('created_at', { ascending: false })
      .order('id',{ascending:false}).range(page*25,page*25+24)
    setCount(total||0);setError(error?.message||'');if (data) setReports(data)
    setLoading(false)
  }

  async function hideReportTarget(r:any){
    if(busy)return;const reason=prompt('숨김 사유를 입력해 주세요.');if(!reason?.trim())return;setBusy(true);
    const {error}=await supabase.rpc('admin_moderate_content',{kind:r.target_type,item:r.target_id,hide:true,reason_text:reason.trim()});setBusy(false);if(error)alert(error.message);else await updateStatus(r.id,'resolved')
  }
  async function updateStatus(id: string, status: string) {
    const { error } = await supabase.from('reports').update({ status }).eq('id', id)
    if (error) alert('상태 변경 실패: ' + error.message)
    else fetchReports()
  }

  return (
    <div>
      <div className="admin-page-heading"><div><h1>신고 관리</h1><p>접수된 신고의 상태를 확인하고 처리하세요.</p></div></div>

      <div className="border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-bg-light border-b border-border">
            <tr>
              <th className="text-left px-4 py-2 font-medium text-muted">유형</th>
              <th className="text-left px-4 py-2 font-medium text-muted">사유</th>
              <th className="text-left px-4 py-2 font-medium text-muted w-20">상태</th>
              <th className="text-left px-4 py-2 font-medium text-muted w-24">날짜</th>
              <th className="text-left px-4 py-2 font-medium text-muted w-28">처리</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-muted">불러오는 중...</td></tr>
            ) : error ? (<tr><td colSpan={5}>{error}</td></tr>) : reports.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-muted">신고 내역이 없습니다</td></tr>
            ) : reports.map((r) => (
              <tr key={r.id} className="border-b border-border last:border-0 hover:bg-gray-50">
                <td className="px-4 py-2.5 text-xs">{r.target_type==='post'?<Link href={`/post/${r.target_id}`} className="underline" target="_blank" rel="noopener noreferrer">게시글 보기</Link>:r.target_type==='comment'?<Link href={`/admin/comments?comment=${r.target_id}`}>댓글 관리</Link>:r.target_type}</td>
                <td className="px-4 py-2.5 max-w-[360px] whitespace-pre-wrap break-words">{r.reason}</td>
                <td className="px-4 py-2.5">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    r.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                    r.status === 'resolved' ? 'bg-green-100 text-green-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {r.status === 'pending' ? '대기' : r.status === 'resolved' ? '처리완료' : '기각'}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-xs text-muted">{new Date(r.created_at).toLocaleDateString('ko-KR')}</td>
                <td className="px-4 py-2.5">
                  {r.status === 'pending' && (
                    <div className="flex gap-1">
                      {['post','comment'].includes(r.target_type)&&<button disabled={busy} className="text-red-600" onClick={()=>hideReportTarget(r)}>숨김</button>}<button onClick={() => updateStatus(r.id, 'resolved')} className="text-xs text-green-600 hover:underline">처리</button>
                      <button onClick={() => updateStatus(r.id, 'dismissed')} className="text-xs text-muted hover:underline">기각</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="admin-pagination"><span>{count}개</span><div><button className="admin-secondary" disabled={loading||page===0} onClick={()=>setPage(n=>n-1)}>이전</button><button className="admin-secondary" disabled={loading||(page+1)*25>=count} onClick={()=>setPage(n=>n+1)}>다음</button></div></div>
    </div>
  )
}
