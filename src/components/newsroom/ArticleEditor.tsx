'use client'
import { useRef, useState } from 'react'
import EditorialImage from '@/components/EditorialImage'
import { CATEGORIES, REGIONS, STATUS_LABELS, fromNewYorkInput, toNewYorkInput, type Source } from '@/lib/newsroom/rules'
import { HEADLINE_LIMIT, DECK_LIMIT } from '@/lib/article-presentation'
import { api, uploadArticleImage } from './client'

const input = 'w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-black'
export default function ArticleEditor({ article, admin, onDone, onCancel }: { article?: any; admin: boolean; onDone: (message: string) => void; onCancel: () => void }) {
  const [v, setV] = useState({ title: article?.title || '', subtitle: article?.subtitle || '', content: article?.content || '', category: article?.category || 'editor', region: article?.region || 'NYNJ', thumbnail: article?.thumbnail || '', tags: (article?.tags || []).join(', ') })
  const [sources, setSources] = useState<Source[]>(article?.sources?.length ? article.sources : [{ title: '', url: '' }])
  const [schedule, setSchedule] = useState(article?.scheduled_at ? toNewYorkInput(article.scheduled_at) : '')
  const [busy, setBusy] = useState(''), [error, setError] = useState<{ message: string; url?: string; similar?: boolean } | null>(null)
  const [idem] = useState(() => crypto.randomUUID())
  const body = useRef<HTMLTextAreaElement>(null)
  const set = (k: keyof typeof v, value: string) => setV(p => ({ ...p, [k]: value }))
  const live = article?.status === 'published'

  async function image(e: React.ChangeEvent<HTMLInputElement>, cover: boolean) {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file || busy) return
    setBusy('image'); setError(null)
    try {
      const url = await uploadArticleImage(file)
      if (cover) set('thumbnail', url)
      else { const at = body.current?.selectionStart ?? v.content.length; setV(p => ({ ...p, content: `${p.content.slice(0, at)}\n![이미지](${url})\n${p.content.slice(at)}` })) }
    } catch (x: any) { setError({ message: x.message }) } finally { setBusy('') }
  }
  async function save(status?: 'draft' | 'publish' | 'schedule', allowSimilar = false) {
    if (busy) return
    setError(null)
    const at = status === 'schedule' ? fromNewYorkInput(schedule) : null
    if (status === 'schedule' && !at) { setError({ message: '예약 시간을 선택해 주세요.' }); return }
    if (status === 'publish' && !allowSimilar && !confirm('지금 바로 공개하시겠습니까?')) return
    setBusy(status || 'save')
    try {
      const payload = { ...v, thumbnail: v.thumbnail || null, tags: v.tags.split(',').map((t: string) => t.trim()).filter(Boolean), sources: sources.filter(s => s.title.trim() || s.url.trim()), ...(status && { status }), ...(at && { scheduled_at: at }), ...(article && { version: article.version }), ...(allowSimilar && { allow_similar: true }) }
      if (article) await api(`/api/v1/articles/${article.id}`, { method: 'PATCH', body: payload })
      else {
        const res = await fetch('/api/v1/articles', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem }, body: JSON.stringify(payload) }), data = await res.json().catch(() => null)
        if (!res.ok) throw Object.assign(new Error(data?.error?.message || '저장하지 못했습니다.'), { code: data?.error?.code, details: data?.error?.details })
      }
      onDone(status === 'publish' ? '공개했습니다.' : status === 'schedule' ? '예약했습니다.' : status === 'draft' ? '임시저장했습니다.' : '수정했습니다.')
    } catch (x: any) { setError({ message: x.message, url: x.details?.url, similar: x.code === 'SIMILAR_ARTICLE' }); setLast(status) } finally { setBusy('') }
  }
  const [last, setLast] = useState<'draft' | 'publish' | 'schedule' | undefined>()

  return <div className="newsroom-editor space-y-4">
    {article?.last_error && <p className="admin-inline-error" role="alert">{article.last_error}</p>}
    <fieldset><legend className="block text-sm font-medium mb-1.5">카테고리</legend><div className="flex flex-wrap gap-2">{Object.entries(CATEGORIES).map(([k, l]) => <button type="button" key={k} aria-pressed={v.category === k} onClick={() => set('category', k)} className={`px-3 py-1 text-xs rounded-full ${v.category === k ? 'bg-black text-white' : 'bg-gray-100 text-secondary hover:bg-gray-200'}`}>{l}</button>)}</div></fieldset>
    <fieldset><legend className="block text-sm font-medium mb-1.5">지역</legend><div className="flex flex-wrap gap-2">{Object.entries(REGIONS).map(([k, l]) => <button type="button" key={k} aria-pressed={v.region === k} onClick={() => set('region', k)} className={`px-3 py-1 text-xs rounded-full ${v.region === k ? 'bg-black text-white' : 'bg-gray-100 text-secondary hover:bg-gray-200'}`}>{l}</button>)}</div></fieldset>
    <div><span className="block text-sm font-medium mb-1.5">대표 이미지</span><div className="flex flex-wrap items-center gap-3">
      <EditorialImage post={{ id: article?.id || '', thumbnail: v.thumbnail, title: v.title || '기사', category: v.category, type: 'magazine' }} alt="대표 이미지 미리보기" width={192} height={108} className="object-cover rounded-lg border border-border" />
      <label className="admin-secondary cursor-pointer">{busy === 'image' ? '최적화 중...' : '이미지 선택'}<input type="file" accept="image/*" className="hidden" disabled={!!busy} onChange={e => image(e, true)} /></label>
      {v.thumbnail && <button type="button" className="admin-text-link" onClick={() => set('thumbnail', '')}>이미지 빼기</button>}
    </div><p className="text-xs text-muted mt-1">자동으로 최적화되어 WebP로 저장됩니다. 비워 두면 주제에 맞는 일러스트가 표시됩니다.</p></div>
    <div><label htmlFor="ne-title" className="block text-sm font-medium mb-1.5">제목</label><input id="ne-title" className={input} value={v.title} onChange={e => set('title', e.target.value)} placeholder="핵심 내용을 담은 짧은 제목" /><p className="text-xs text-muted mt-1">{v.title.length}/{HEADLINE_LIMIT}자</p></div>
    <div><label htmlFor="ne-deck" className="block text-sm font-medium mb-1.5">부제목 <span className="text-muted font-normal">(선택)</span></label><textarea id="ne-deck" rows={2} className={input} value={v.subtitle} onChange={e => set('subtitle', e.target.value)} placeholder="지역, 핵심 수치 또는 기사에서 다루는 내용" /><p className="text-xs text-muted mt-1">{v.subtitle.length}/{DECK_LIMIT}자</p></div>
    <div><div className="flex items-center justify-between mb-1.5"><label htmlFor="ne-body" className="text-sm font-medium">본문</label><label className="text-xs text-muted cursor-pointer hover:text-primary">이미지 삽입<input type="file" accept="image/*" className="hidden" disabled={!!busy} onChange={e => image(e, false)} /></label></div>
      <textarea id="ne-body" ref={body} rows={20} className={input} value={v.content} onChange={e => set('content', e.target.value)} placeholder="## 소제목으로 문단을 나눠 작성하세요." /><p className="text-xs text-muted mt-1">마크다운: ## 소제목, **굵게**, [링크](주소) · {v.content.length.toLocaleString()}자</p></div>
    <fieldset><legend className="block text-sm font-medium mb-1.5">출처 <span className="text-muted font-normal">{admin ? '(선택)' : '(공개하려면 1개 이상)'}</span></legend><div className="space-y-2">{sources.map((s, i) => <div key={i} className="flex flex-wrap gap-2">
      <input aria-label={`출처 ${i + 1} 이름`} className={input + ' sm:!w-1/3'} value={s.title} placeholder="기관 또는 자료 이름" onChange={e => setSources(p => p.map((x, n) => n === i ? { ...x, title: e.target.value } : x))} />
      <input aria-label={`출처 ${i + 1} 주소`} type="url" className={input + ' sm:!w-auto flex-1'} value={s.url} placeholder="https://" onChange={e => setSources(p => p.map((x, n) => n === i ? { ...x, url: e.target.value } : x))} />
      {sources.length > 1 && <button type="button" className="admin-text-link" onClick={() => setSources(p => p.filter((_, n) => n !== i))}>빼기</button>}</div>)}</div>
      {sources.length < 20 && <button type="button" className="admin-text-link mt-2" onClick={() => setSources(p => [...p, { title: '', url: '' }])}>+ 출처 추가</button>}</fieldset>
    <div><label htmlFor="ne-tags" className="block text-sm font-medium mb-1.5">태그 <span className="text-muted font-normal">(쉼표로 구분)</span></label><input id="ne-tags" className={input} value={v.tags} onChange={e => set('tags', e.target.value)} /></div>
    {!live && <div><label htmlFor="ne-when" className="block text-sm font-medium mb-1.5">예약 시간 <span className="text-muted font-normal">(뉴욕 시간)</span></label><input id="ne-when" type="datetime-local" className={input + ' sm:!w-auto'} value={schedule} onChange={e => setSchedule(e.target.value)} /></div>}
    <div className="border-t border-border pt-3">
      {error && <p className="admin-inline-error !mt-0" role="alert">{error.message}{error.url && <> <a className="underline" href={error.url} target="_blank" rel="noopener noreferrer">기존 기사 보기</a></>}{error.similar && <> <button type="button" className="underline" onClick={() => save(last, true)}>다른 기사이므로 계속하기</button></>}</p>}
      <div className="flex flex-wrap gap-2">
        {live ? <button type="button" className="admin-primary" disabled={!!busy} onClick={() => save()}>{busy ? '저장 중...' : '수정 저장'}</button> : <>
          <button type="button" className="admin-secondary" disabled={!!busy} onClick={() => save('draft')}>{busy === 'draft' ? '저장 중...' : article?.status === 'scheduled' ? '예약 취소하고 임시저장' : '임시저장'}</button>
          <button type="button" className="admin-secondary" disabled={!!busy || !schedule} onClick={() => save('schedule')}>{busy === 'schedule' ? '예약 중...' : '예약 발행'}</button>
          <button type="button" className="admin-primary" disabled={!!busy} onClick={() => save('publish')}>{busy === 'publish' ? '공개 중...' : '지금 공개'}</button></>}
        <button type="button" className="admin-secondary" disabled={!!busy} onClick={onCancel}>취소</button>
      </div>
      {article && <p className="text-xs text-muted mt-2">현재 상태: {STATUS_LABELS[article.status]}</p>}
    </div>
  </div>
}
