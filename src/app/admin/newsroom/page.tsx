'use client'
import { useCallback, useEffect, useState } from 'react'
import { useAdminRegion } from '@/context/AdminRegionContext'
import ArticleWorkspace from '@/components/newsroom/ArticleWorkspace'
import AccessForm, { type Access } from '@/components/newsroom/AccessForm'
import { api, when } from '@/components/newsroom/client'

const ACTIONS: Record<string, string> = { create: '기사 등록', update: '기사 수정', delete: '기사 삭제', restore: '기사 복구', image_upload: '이미지 등록', read: '조회', create_draft: '임시저장', create_published: '새 기사 공개', create_scheduled: '새 기사 예약', update_draft: '초안 수정', update_published: '공개 기사 저장', update_scheduled: '예약 저장', update_hidden: '숨김 기사 수정', scheduled_publish: '예약 발행', key_create: '인증키 발급', key_reissue: '인증키 재발급', key_revoke: '인증키 폐기', key_admin: '인증키 관리', chatgpt_connect: 'ChatGPT 연결', reporter_create: '기자 등록', reporter_stop: '기자 중지', reporter_resume: '기자 재개' }
const CHANNELS: Record<string, string> = { api: 'API', chatgpt: 'ChatGPT', web: '웹', schedule: '예약', system: '관리' }

function Log() {
  const [only, setOnly] = useState('all'), [page, setPage] = useState(0), [data, setData] = useState<any>(null), [error, setError] = useState(''), [revision, setRevision] = useState(0)
  useEffect(() => { let on = true; setError(''); api(`/api/admin/newsroom?page=${page}&only=${only}`).then(d => { if (on) setData(d) }, e => { if (on) setError(e.message) }); return () => { on = false } }, [only, page, revision])
  return <>
    {!!data?.overdue && <p className="admin-inline-error" role="alert">예약 시간이 5분 넘게 지났는데 공개되지 않은 기사가 {data.overdue}개 있습니다. 예약 발행 작업을 확인해 주세요.</p>}
    <div className="admin-list-toolbar"><div className="admin-filter-tabs">{[['all', '전체 기록'], ['errors', '오류만']].map(([k, l]) => <button key={k} aria-pressed={only === k} onClick={() => { setOnly(k); setPage(0) }}>{l}</button>)}</div><div className="flex items-center gap-3"><span className="admin-list-count">최근 24시간 오류 {data?.failures_24h ?? '—'}건</span><button className="admin-secondary" onClick={() => setRevision(n => n + 1)}>새로고침</button></div></div>
    <div className="admin-list-table"><table><colgroup><col style={{ width: '17%' }} /><col style={{ width: '17%' }} /><col style={{ width: '9%' }} /><col style={{ width: '40%' }} /><col style={{ width: '17%' }} /></colgroup><thead><tr><th>시간 (뉴욕)</th><th>작업</th><th>결과</th><th>내용</th><th>기자·경로</th></tr></thead><tbody>
      {error ? <tr><td colSpan={5} className="admin-loading">{error}</td></tr> : !data ? <tr><td colSpan={5} className="admin-loading">불러오는 중입니다.</td></tr> : !data.events.length ? <tr><td colSpan={5} className="admin-loading">{only === 'errors' ? '오류가 없습니다.' : '아직 기록이 없습니다.'}</td></tr> : data.events.map((e: any) => <tr key={e.id}>
        <td className="text-[13px] admin-date">{when(e.created_at)}</td><td>{ACTIONS[e.action] || e.action}</td><td><span className={`admin-status ${e.ok ? 'live' : 'draft'}`} style={e.ok ? undefined : { color: '#a53924', background: '#fceee9' }}>{e.ok ? '성공' : '오류'}</span></td>
        <td>{e.post_id && e.ok ? <a className="font-bold" href={`/post/${e.post_id}`} target="_blank" rel="noopener noreferrer">{e.title || '기사 보기'}</a> : e.title && <strong>{e.title}</strong>}{e.message && <div className="admin-list-subtitle !whitespace-normal">{e.message}</div>}{!e.ok && <div className="text-xs text-muted">{e.error_code}{e.request_id && ` · ${e.request_id.slice(0, 8)}`}</div>}</td>
        <td>{e.article_reporters?.name || '관리자'}<div className="text-xs text-muted">{CHANNELS[e.channel]}{e.article_api_keys && ` · ${e.article_api_keys.name}`}</div></td></tr>)}
    </tbody></table></div>
    {data && <div className="admin-pagination"><span>{data.total.toLocaleString()}건</span><div><button className="admin-secondary" disabled={!page} onClick={() => setPage(p => p - 1)}>이전</button><button className="admin-secondary" disabled={(page + 1) * data.size >= data.total} onClick={() => setPage(p => p + 1)}>다음</button></div></div>}
  </>
}

function Keys() {
  const [data, setData] = useState<{ reporters: any[]; keys: any[] } | null>(null), [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [secret, setSecret] = useState(''), [copied, setCopied] = useState(false)
  const [access, setAccess] = useState<Access>({ reporter_id: '', reporter_name: 'ChatGPT', can_publish: false, daily_limit: 10 }), [name, setName] = useState('기사 자동 등록'), [days, setDays] = useState('180'), [reporter, setReporter] = useState({ name: '', email: '' })
  const load = useCallback(() => api('/api/admin/newsroom?section=access').then(setData, e => setMessage(e.message)), [])
  useEffect(() => { load() }, [load])
  async function act(body: object, done: string) {
    if (busy) return
    setBusy(true); setMessage(''); setSecret(''); setCopied(false)
    try { const r = await api('/api/admin/newsroom', { method: 'POST', body }); if (r.key) setSecret(r.key); setMessage(done + (r.unscheduled ? ` 예약 ${r.unscheduled}건은 임시저장으로 돌렸습니다.` : '')); await load(); return true } catch (e: any) { setMessage(e.message) } finally { setBusy(false) }
  }
  const who = (id: string) => data?.reporters.find(r => r.id === id)?.name || '—'
  const state = (k: any) => k.revoked_at ? '폐기됨' : k.expires_at && Date.parse(k.expires_at) <= Date.now() ? '만료됨' : '사용 중'
  return <>
    {message && <p role="status" className="admin-quick-message mb-3">{message}</p>}
    {secret && <div className="admin-panel"><h2 className="text-lg font-extrabold">새 인증키</h2><p className="text-sm text-muted my-2">지금만 볼 수 있습니다. 복사해서 안전한 곳에 보관하세요. 대화창이나 문서에는 붙여넣지 마세요.</p><div className="flex flex-wrap gap-2 items-center"><code className="break-all bg-gray-100 p-3 rounded text-sm">{secret}</code><button className="admin-secondary" onClick={() => navigator.clipboard.writeText(secret).then(() => setCopied(true), () => setMessage('복사하지 못했습니다. 직접 선택해 복사해 주세요.'))}>{copied ? '복사됨' : '복사'}</button><button className="admin-secondary" onClick={() => setSecret('')}>닫기</button></div></div>}
    <div className="admin-panel"><div className="admin-panel-heading"><div><h2>ChatGPT 연결</h2><p>인증키 없이 연결합니다. ChatGPT 플러그인에서 사용자 지정 MCP 서버를 추가하고 아래 주소를 넣은 뒤 OAuth를 선택하세요.</p></div></div><code className="break-all bg-gray-100 p-3 rounded text-sm inline-block">https://www.edongne.com/api/mcp</code></div>
    <div className="admin-panel"><div className="admin-panel-heading"><div><h2>연결과 인증키</h2><p>폐기하면 바로 사용할 수 없습니다. 재발급하면 이전 키가 바로 멈춥니다.</p></div></div>
      <div className="admin-list-table"><table><thead><tr><th>이름</th><th>기자</th><th>권한</th><th>마지막 사용</th><th>상태</th><th>관리</th></tr></thead><tbody>{!data ? <tr><td colSpan={6} className="admin-loading">불러오는 중입니다.</td></tr> : !data.keys.length ? <tr><td colSpan={6} className="admin-loading">아직 연결이나 인증키가 없습니다.</td></tr> : data.keys.map(k => <tr key={k.id}><td><strong>{k.name}</strong><div className="text-xs text-muted">{k.prefix}</div></td><td>{who(k.reporter_id)}</td><td>{k.can_publish ? '공개 가능' : '임시저장만'}<div className="text-xs text-muted">하루 {k.daily_limit}개</div></td><td className="admin-date">{when(k.last_used_at)}</td><td><span className={`admin-status ${state(k) === '사용 중' ? 'live' : 'draft'}`}>{state(k)}</span>{k.expires_at && !k.revoked_at && <div className="text-xs text-muted">{when(k.expires_at)}까지</div>}</td>
        <td><div className="admin-list-actions">{!k.revoked_at && <>{k.kind === 'api' && <button disabled={busy} onClick={() => confirm('재발급하면 지금 쓰는 키는 바로 멈춥니다. 계속하시겠습니까?') && act({ action: 'rotate_key', id: k.id }, '재발급했습니다.')}>재발급</button>}<button className="text-red-500" disabled={busy} onClick={() => confirm('폐기하면 되돌릴 수 없고, 이 키로 예약한 기사는 임시저장으로 돌아갑니다. 폐기하시겠습니까?') && act({ action: 'revoke_key', id: k.id }, '폐기했습니다.')}>폐기</button></>}</div></td></tr>)}</tbody></table></div>
      <form className="admin-member-action !border-0" onSubmit={e => { e.preventDefault(); act({ action: 'create_key', name, expires_days: Number(days), ...access }, '발급했습니다.') }}><h3>API 인증키 발급</h3><label>키 이름<input required maxLength={60} value={name} onChange={e => setName(e.target.value)} /></label><AccessForm value={access} onChange={setAccess} reporters={data?.reporters || []} /><label>만료<select value={days} onChange={e => setDays(e.target.value)}><option value="90">90일</option><option value="180">180일</option><option value="365">1년</option><option value="0">만료 없음</option></select></label><button className="admin-primary" disabled={busy}>발급</button></form></div>
    <div className="admin-panel"><div className="admin-panel-heading"><div><h2>기자</h2><p>기자는 본인 기사만 쓰고 수정합니다. 이메일을 넣으면 그 회원이 <a className="underline" href="/newsroom">기자 화면</a>에 로그인할 수 있고, 비우면 API 전용입니다.</p></div></div>
      <ul className="admin-member-history">{data?.reporters.map(r => <li key={r.id} className="flex items-center justify-between gap-3"><div><strong>{r.name}</strong><span>{r.user_id ? '로그인 가능' : 'API 전용'}{!r.active && ' · 중지됨'}</span></div><button className="admin-text-link" disabled={busy} onClick={() => confirm(r.active ? '중지하면 이 기자의 로그인 작성과 모든 인증키가 멈춥니다.' : '다시 사용하시겠습니까?') && act({ action: 'set_reporter_active', id: r.id, active: !r.active }, r.active ? '중지했습니다.' : '다시 사용합니다.')}>{r.active ? '중지' : '다시 사용'}</button></li>)}</ul>
      <form className="admin-member-action !border-0" onSubmit={async e => { e.preventDefault(); if (await act({ action: 'create_reporter', ...reporter }, '기자를 등록했습니다.')) setReporter({ name: '', email: '' }) }}><h3>기자 등록</h3><label>이름<input required maxLength={40} value={reporter.name} onChange={e => setReporter(p => ({ ...p, name: e.target.value }))} /></label><label>회원 이메일 (선택)<input type="email" value={reporter.email} onChange={e => setReporter(p => ({ ...p, email: e.target.value }))} /></label><button className="admin-primary" disabled={busy}>등록</button></form></div>
  </>
}

export default function NewsroomAdmin() {
  const { userRole } = useAdminRegion(), [tab, setTab] = useState('articles')
  const tabs = [['articles', '기사'], ['log', '발행 기록·오류'], ...(userRole === 'super' ? [['keys', '기자·인증키']] : [])]
  return <div><div className="admin-page-heading"><div><h1>발행 관리</h1><p>기자와 ChatGPT가 등록한 기사, 예약, 발행 기록을 관리하세요.</p></div></div>
    <div className="admin-segments">{tabs.map(([k, l]) => <button key={k} aria-pressed={tab === k} className={tab === k ? 'selected' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab === 'articles' ? <ArticleWorkspace admin /> : tab === 'log' ? <Log /> : <Keys />}</div>
}
