'use client'
import { useState } from 'react'
import AccessForm, { type Access } from '@/components/newsroom/AccessForm'
import { api } from '@/components/newsroom/client'
export default function ConnectForm({ request, reporters }: { request: object; reporters: { id: string; name: string; active: boolean }[] }) {
  const [access, setAccess] = useState<Access>({ reporter_id: reporters.find(r => r.name === 'ChatGPT')?.id || '', reporter_name: 'ChatGPT', can_publish: false, daily_limit: 10 }), [busy, setBusy] = useState(false), [error, setError] = useState('')
  async function send(approve: boolean) { setBusy(true); setError(''); try { window.location.href = (await api('/api/newsroom/connect', { method: 'POST', body: { request, approve, ...access } })).redirect } catch (e: any) { setError(e.message); setBusy(false) } }
  return <div className="admin-panel max-w-2xl"><h1>ChatGPT를 연결할까요?</h1>
    <p className="mt-3">승인하면 ChatGPT가 이동네에 기사를 등록할 수 있습니다. 직접 연결을 시작한 경우에만 승인하세요.</p>
    <ul className="list-disc pl-5 my-4 text-sm leading-7"><li>할 수 있는 일: 기사와 이미지 등록, 이 기자가 쓴 기사 수정</li><li>할 수 없는 일: 기사 삭제, 다른 기사 수정, 회원·문의·광고·사이트 설정 접근</li><li>언제든 관리자 &gt; 발행 관리에서 연결을 끊을 수 있습니다.</li></ul>
    <form className="admin-member-action !border-0" onSubmit={e => { e.preventDefault(); send(true) }}><AccessForm value={access} onChange={setAccess} reporters={reporters} />
      {error && <p className="admin-inline-error w-full !m-0" role="alert">{error}</p>}
      <div className="flex gap-2 w-full"><button className="admin-primary" disabled={busy}>{busy ? '처리 중...' : '연결 승인'}</button><button type="button" className="admin-secondary" disabled={busy} onClick={() => send(false)}>거절</button></div></form></div>
}
