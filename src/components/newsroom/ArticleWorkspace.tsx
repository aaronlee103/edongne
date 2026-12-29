'use client'
import { useEffect, useState } from 'react'
import { CATEGORIES, REGIONS, STATUS_LABELS } from '@/lib/newsroom/rules'
import EditorialImage from '@/components/EditorialImage'
import ArticleEditor from './ArticleEditor'
import { api, when } from './client'

const FILTERS = ['all', 'draft', 'scheduled', 'published', 'hidden']
export default function ArticleWorkspace({ admin }: { admin: boolean }) {
  const [filter, setFilter] = useState('all'), [page, setPage] = useState(0), [input, setInput] = useState(''), [search, setSearch] = useState(''), [revision, setRevision] = useState(0)
  const [data, setData] = useState<{ articles: any[]; total: number } | null>(null), [error, setError] = useState(''), [message, setMessage] = useState('')
  const [editing, setEditing] = useState<any>(undefined), [busy, setBusy] = useState('')
  useEffect(() => {
    let active = true; setError('')
    const q = new URLSearchParams({ page: String(page), limit: '20', ...(filter !== 'all' && { status: filter }), ...(search && { search }) })
    api('/api/v1/articles?' + q).then(d => { if (active) setData(d) }, e => { if (active) { setData(null); setError(e.message) } })
    return () => { active = false }
  }, [filter, page, search, revision])
  async function open(id: string) { setBusy(id); setMessage(''); try { setEditing((await api(`/api/v1/articles/${id}`)).article) } catch (e: any) { setMessage(e.message) } finally { setBusy('') } }
  async function remove(a: any, restore: boolean) {
    if (!confirm(restore ? '이 기사를 복구하시겠습니까? 공개되지 않은 상태로 돌아옵니다.' : `"${a.title}" 기사를 삭제하시겠습니까? 사이트에서 바로 사라지며, 관리자가 다시 복구할 수 있습니다.`)) return
    setBusy(a.id); setMessage('')
    try { await api(`/api/v1/articles/${a.id}`, { method: restore ? 'POST' : 'DELETE' }); setMessage(restore ? '복구했습니다.' : '삭제했습니다.'); setRevision(n => n + 1) } catch (e: any) { setMessage(e.message) } finally { setBusy('') }
  }
  if (editing !== undefined) return <div className="admin-panel admin-editor-panel"><h2 className="text-xl font-extrabold mb-5">{editing ? '기사 수정' : '새 기사'}</h2><ArticleEditor key={editing?.id || 'new'} article={editing || undefined} admin={admin} onCancel={() => setEditing(undefined)} onDone={m => { setEditing(undefined); setMessage(m); setRevision(n => n + 1) }} /></div>
  const filters = admin ? [...FILTERS, 'deleted'] : FILTERS
  return <>
    <div className="admin-list-toolbar"><div className="admin-filter-tabs">{filters.map(f => <button key={f} aria-pressed={f === filter} onClick={() => { setFilter(f); setPage(0) }}>{f === 'all' ? '전체' : STATUS_LABELS[f]}</button>)}</div>
      <div className="admin-search-controls"><form className="admin-list-search" onSubmit={e => { e.preventDefault(); setSearch(input.trim()); setPage(0) }}><input aria-label="기사 제목 검색" placeholder="기사 제목 검색" value={input} onChange={e => setInput(e.target.value)} /><button className="admin-secondary">검색</button></form><button className="admin-primary" onClick={() => setEditing(null)}>새 기사 작성</button></div></div>
    {message && <p role="status" className="admin-quick-message mb-3">{message}</p>}
    <div className="admin-list-table"><table><colgroup><col style={{ width: '44%' }} /><col style={{ width: '14%' }} /><col style={{ width: '11%' }} /><col style={{ width: '17%' }} /><col style={{ width: '14%' }} /></colgroup><thead><tr><th>기사</th><th>작성자</th><th>상태</th><th>시간</th><th>관리</th></tr></thead><tbody>
      {error ? <tr><td colSpan={5} className="admin-loading">{error} <button className="admin-text-link" onClick={() => setRevision(n => n + 1)}>다시 시도</button></td></tr> : !data ? <tr><td colSpan={5} className="admin-loading">불러오는 중입니다.</td></tr> : !data.articles.length ? <tr><td colSpan={5} className="admin-loading">아직 등록된 기사가 없습니다.</td></tr> : data.articles.map(a => <tr key={a.id}>
        <td><div className="admin-article-cell"><EditorialImage post={{ id: a.id, title: a.title, category: a.category, thumbnail: a.thumbnail, type: 'magazine' }} alt="" width={76} height={49} /><div>{a.status === 'published' ? <a href={`/post/${a.id}`} target="_blank" rel="noopener noreferrer" title={a.title}>{a.title}</a> : <strong className="block truncate" title={a.title}>{a.title}</strong>}<span className="admin-list-subtitle">{a.last_error || `${(CATEGORIES as any)[a.category] || a.category} · ${(REGIONS as any)[a.region]}`}</span></div></div></td>
        <td className="admin-nowrap">{a.author}</td><td><span className={`admin-status ${a.status === 'published' ? 'live' : 'draft'}`}>{STATUS_LABELS[a.status]}</span></td>
        <td className="text-[13px] admin-date">{when(a.status === 'scheduled' ? a.scheduled_at : a.published_at || a.updated_at)}</td>
        <td><div className="admin-list-actions">{a.status === 'deleted' ? <button disabled={!!busy} onClick={() => remove(a, true)}>복구</button> : <>{(admin || a.status !== 'hidden') && <button disabled={!!busy} onClick={() => open(a.id)}>{busy === a.id ? '여는 중' : '수정'}</button>}{admin && <button className="text-red-500" disabled={!!busy} onClick={() => remove(a, false)}>삭제</button>}</>}</div></td></tr>)}
    </tbody></table></div>
    {data && <div className="admin-pagination"><span>{data.total.toLocaleString()}개</span><div><button className="admin-secondary" disabled={!page} onClick={() => setPage(p => p - 1)}>이전</button><button className="admin-secondary" disabled={(page + 1) * 20 >= data.total} onClick={() => setPage(p => p + 1)}>다음</button></div></div>}
  </>
}
