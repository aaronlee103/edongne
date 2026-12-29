'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import EditorialImage from '@/components/EditorialImage'
import { createClient } from '@/lib/supabase-client'
import { uploadArticleImage } from '@/components/newsroom/client'
import ArticleEditor from '@/components/newsroom/ArticleEditor'
import { useAdminRegion } from '@/context/AdminRegionContext'
import { CATEGORY_LABELS, classifyEdition, EDITION_LABELS } from '@/lib/editions'
import { splitEditorialHeadline, editorialTitleOnSave, editorialTitleError, HEADLINE_LIMIT, DECK_LIMIT } from '@/lib/article-presentation'
import { editorialThumbnail } from '@/lib/editorial-thumbnail'
import AdminIcon from '@/components/admin/AdminIcon'

const MAGAZINE_CATEGORIES = [
  { key: 'editor', label: '에디터 추천' },
  { key: 'neighborhood', label: '이동네어때' },
  { key: 'realestate', label: '부동산 가이드' },
  { key: 'living', label: '생활 정보' },
  { key: 'legal', label: '법률/비자' },
  { key: 'construction', label: '건축/인테리어' },
  { key: 'finance', label: '주택융자' },
  { key: 'topic', label: '맛집/문화' },
  { key: 'info', label: '뉴스' },
]

function regionFilterStr(selectedRegion: string) {
  if (selectedRegion === 'ny') return `region.eq.${selectedRegion},region.eq.all,region.is.null`
  return `region.eq.${selectedRegion},region.eq.all`
}

const PAGE_SIZE = 20

export default function AdminMagazinePage(){
  return <Suspense fallback={<p className="admin-loading">불러오는 중...</p>}><MagazinePageContent/></Suspense>
}

function MagazinePageContent() {
  const supabase = createClient()
  const router = useRouter()
  const params = useSearchParams()
  const { selectedRegion } = useAdminRegion()
  const [posts, setPosts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError,setLoadError] = useState(false)
  const [showEditor, setShowEditor] = useState(false)
  const [editingPost, setEditingPost] = useState<any>(null)
  const [filterCat,setFilterCat] = useState('all')
  const [status,setStatus] = useState('all')
  const [searchInput,setSearchInput]=useState('')
  const [search,setSearch]=useState('')
  const [page,setPage]=useState(0)
  const [count,setCount]=useState<number|null>(null)
  const [revision,setRevision]=useState(0)
  const [saving,setSaving]=useState<string|null>(null)

  useEffect(()=>{
    if(params.get('new')==='1'){setEditingPost(null);setShowEditor(true)}
  },[params])
  useEffect(()=>{
    let active=true
    setLoading(true);setLoadError(false);setPosts([])
    async function load(){
      try{
        let query=createClient().from('posts').select('*',{count:'exact'}).in('type',['magazine','notice']).or(regionFilterStr(selectedRegion))
        if(filterCat!=='all')query=query.eq('category',filterCat)
        if(status==='public')query=query.or('published.is.null,published.eq.true')
        else if(status==='private')query=query.eq('published',false)
        if(search)query=query.ilike('title','%'+search+'%')
        const {data,error,count}=await query.order('created_at',{ascending:false}).order('id',{ascending:false}).range(page*PAGE_SIZE,(page+1)*PAGE_SIZE-1)
        if(!active)return
        if(error){setLoadError(true);return}
        setPosts(data||[]);setCount(count)
        if(count!==null&&page>0&&page*PAGE_SIZE>=count)setPage(Math.max(0,Math.ceil(count/PAGE_SIZE)-1))
      }catch{if(active)setLoadError(true)}
      finally{if(active)setLoading(false)}
    }
    load()
    return ()=>{active=false}
  },[filterCat,status,search,page,selectedRegion,revision])

  function closeEditor(){
    setShowEditor(false);setEditingPost(null);setRevision(n=>n+1)
    if(params.get('new')==='1')router.replace('/admin/magazine')
  }
  async function deletePost(id:string){
    if(saving||!confirm('이 매거진 글을 비공개로 전환하시겠습니까?'))return
    setSaving(id)
    try{
      const {error}=await supabase.from('posts').update({published:false}).eq('id',id)
      if(error){alert('삭제 실패: '+error.message);return}
      setRevision(n=>n+1)
    }finally{setSaving(null)}
  }
  async function togglePublished(id:string,current:boolean|null){
    if(saving)return
    const next=current===false
    if(!confirm(next?'이 글을 공개하시겠습니까?':'이 글을 비공개하시겠습니까?'))return
    setSaving(id)
    try{
      const {error}=await supabase.from('posts').update({published:next}).eq('id',id)
      if(error){alert('변경 실패: '+error.message);return}
      setRevision(n=>n+1)
    }finally{setSaving(null)}
  }

  return <div className="admin-magazine-page">
    <div className="admin-page-heading">
      <div><h1>{showEditor?(editingPost?'기사 수정':'새 매거진 글'):'매거진 관리'}</h1><p>{showEditor?'제목, 본문, 대표 이미지와 분류를 관리하세요.':'발행한 기사와 공지를 검색하고 공개 상태를 관리하세요.'}</p></div>
      {showEditor?<button className="admin-secondary" onClick={closeEditor}><AdminIcon name="left" size={16}/> 목록 보기</button>:<button className="admin-primary" onClick={()=>{setEditingPost(null);setShowEditor(true)}}><AdminIcon name="plus" size={17}/> 새 기사 작성</button>}
    </div>
    {showEditor?<div className="admin-panel admin-editor-panel"><MagazineEditor key={editingPost?.id||'new'} supabase={supabase} editingPost={editingPost} onPublish={closeEditor}/></div>:<>
      <div className="admin-list-toolbar">
        <div className="admin-filter-tabs" aria-label="기사 카테고리">
          {[{key:'all',label:'전체'},...MAGAZINE_CATEGORIES].map(c=><button key={c.key} aria-pressed={filterCat===c.key} onClick={()=>{setFilterCat(c.key);setPage(0)}}>{CATEGORY_LABELS[c.key]||c.label}</button>)}
        </div>
      </div>
      <div className="admin-list-toolbar admin-search-toolbar">
        <div className="admin-list-count">{loading?'불러오는 중':loadError?'조회 실패':count===null?'기사 목록':`전체 ${count.toLocaleString()}개`}</div>
        <div className="admin-search-controls">
          <select aria-label="공개 상태" value={status} onChange={e=>{setStatus(e.target.value);setPage(0)}}><option value="all">공개 상태 전체</option><option value="public">공개</option><option value="private">비공개</option></select>
          <form className="admin-list-search" onSubmit={e=>{e.preventDefault();setSearch(searchInput.trim());setPage(0)}}><input aria-label="기사 제목 검색" placeholder="기사 제목 검색" value={searchInput} onChange={e=>setSearchInput(e.target.value)}/><button type="submit" className="admin-secondary" aria-label="검색"><AdminIcon name="search" size={17}/></button>{search&&<button type="button" className="admin-secondary" onClick={()=>{setSearch('');setSearchInput('');setPage(0)}}>초기화</button>}</form>
        </div>
      </div>
      <div className="admin-list-table"><table><colgroup><col style={{width:'43%'}}/><col style={{width:'12%'}}/><col style={{width:'9%'}}/><col style={{width:'13%'}}/><col style={{width:'10%'}}/><col style={{width:'13%'}}/></colgroup>
        <thead><tr><th>기사 제목</th><th>카테고리</th><th>지역</th><th>등록일</th><th>공개 상태</th><th>관리</th></tr></thead>
        <tbody>{loading?<tr><td colSpan={6} className="admin-loading">기사를 불러오는 중입니다.</td></tr>:loadError?<tr><td colSpan={6} className="admin-loading">불러오지 못했습니다. <button className="admin-text-link" onClick={()=>setRevision(n=>n+1)}>다시 시도</button></td></tr>:!posts.length?<tr><td colSpan={6} className="admin-loading">조건에 맞는 기사가 없습니다.</td></tr>:posts.map(post=>{
          const edition=classifyEdition(post)
          const previewThumbnail=editorialThumbnail(post)
          const {headline,deck}=splitEditorialHeadline(post.title)
          return <tr key={post.id}>
            <td><div className="admin-article-cell">{previewThumbnail?<EditorialImage post={post} alt="" width={76} height={49} className="admin-article-thumb"/>:<div className="admin-article-placeholder"><AdminIcon name="article" size={24}/></div>}<div><Link href={`/post/${post.id}`} title={post.title}>{headline}</Link>{deck&&<span className="admin-list-subtitle" title={deck}>{deck}</span>}{previewThumbnail&&previewThumbnail!==post.thumbnail&&<span className="text-xs text-muted">자동 일러스트 적용</span>}</div></div></td>
            <td className="admin-nowrap">{post.type==='notice'?'공지':CATEGORY_LABELS[post.category]||MAGAZINE_CATEGORIES.find(c=>c.key===post.category)?.label||post.category}</td>
            <td className="admin-nowrap">{edition==='ny'||edition==='nj'?EDITION_LABELS[edition]:'공통·미분류'}</td>
            <td className="admin-nowrap admin-date">{new Date(post.created_at).toLocaleDateString('ko-KR',{timeZone:'America/New_York'})}</td>
            <td><button type="button" disabled={!!saving} onClick={()=>togglePublished(post.id,post.published)} title="공개 상태 변경" className={`admin-status ${post.published===false?'draft':'live'}`}>{post.published===false?'비공개':'공개'}</button></td>
            <td><div className="admin-list-actions"><button type="button" onClick={()=>{setEditingPost(post);setShowEditor(true)}}>수정</button><button type="button" className="text-red-500" disabled={!!saving} onClick={()=>deletePost(post.id)}>숨김</button></div></td>
          </tr>
        })}</tbody>
      </table></div>
      <div className="admin-pagination"><span>{count===null||loadError?'':count===0?'0개':`${(page*PAGE_SIZE+1).toLocaleString()}–${Math.min((page+1)*PAGE_SIZE,count).toLocaleString()} / ${count.toLocaleString()}개`}</span><div><button className="admin-secondary" disabled={loading||page===0} onClick={()=>setPage(p=>p-1)}>이전</button><button className="admin-secondary" disabled={loading||loadError||count===null||(page+1)*PAGE_SIZE>=count} onClick={()=>setPage(p=>p+1)}>다음</button></div></div>
    </>}
  </div>
}

function MagazineEditor({ supabase, editingPost, onPublish }: { supabase: any; editingPost?: any; onPublish: () => void }) {
  const [type, setType] = useState<'magazine' | 'notice'>(editingPost?.type || 'magazine')
  const [category, setCategory] = useState(editingPost?.category || MAGAZINE_CATEGORIES[0].key)
  const originalTitle=editingPost?.title || ''
  const initialTitle=editingPost?.type==='magazine'?splitEditorialHeadline(originalTitle):{headline:originalTitle,deck:''}
  const [title, setTitle] = useState<string>(initialTitle.headline)
  const [deck, setDeck] = useState<string>(initialTitle.deck)
  const [content, setContent] = useState<string>(editingPost?.content || '')
  const [thumbnail, setThumbnail] = useState(editingPost?.thumbnail || '')
  const [tags, setTags] = useState<string>(editingPost?.tags?.join(', ') || '')
  const [uploading, setUploading] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [region, setRegion] = useState(editingPost?.region || 'ny')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const contentRef = useRef<HTMLTextAreaElement>(null)

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>, isThumbnail = false) {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    // Resized and converted to WebP on the server.
    let url = ''
    try { url = await uploadArticleImage(file) } catch (error: any) { alert('이미지 업로드에 실패했습니다: ' + error.message) }
    setUploading(false)
    if (!url) return

    if (isThumbnail) {
      setThumbnail(url)
    } else {
      // 에디터에 이미지 삽입
      const textarea = contentRef.current
      if (textarea) {
        const pos = textarea.selectionStart
        const before = content.substring(0, pos)
        const after = content.substring(pos)
        const imgTag = `\n![이미지](${url})\n`
        setContent(before + imgTag + after)
      }
    }
  }

  async function handlePublish() {
    if (!title.trim() || !content.trim()) {
      alert('제목과 내용을 입력해주세요')
      return
    }

    const titleError=type==='magazine'?editorialTitleError(title,deck,originalTitle):null
    if(titleError){alert(titleError);return}
    setPublishing(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { alert('로그인 필요'); setPublishing(false); return }

    const tagArray = tags.split(',').map((t:string) => t.trim()).filter(Boolean)

    const postData = {
      type,
      category: type === 'notice' ? 'topic' : category,
      title: type==='magazine'?editorialTitleOnSave(title,deck,originalTitle):title.trim(),
      content: content.trim(),
      thumbnail: thumbnail || null,
      tags: tagArray.length > 0 ? tagArray : null,
      region,
    }

    const { error } = editingPost
      ? await supabase.from('posts').update(postData).eq('id', editingPost.id)
      : await supabase.from('posts').insert({ ...postData, user_id: user.id })

    if (error) {
      alert((editingPost ? '수정' : '게시') + ' 실패: ' + error.message)
    } else {
      onPublish()
    }
    setPublishing(false)
  }

  return (
    <div className="space-y-4">
      {/* 유형 선택 */}
      <div className="flex gap-2">
        {(['magazine', 'notice'] as const).map(t => (
          <button
            key={t}
            onClick={() => setType(t)}
            className={`px-4 py-1.5 text-sm rounded-full ${type === t ? 'bg-black text-white' : 'bg-gray-100 text-secondary'}`}
          >
            {t === 'magazine' ? '매거진' : '공지'}
          </button>
        ))}
      </div>

      {!editingPost && type === 'magazine' ? <ArticleEditor admin onDone={onPublish} onCancel={onPublish}/> : <>
      {/* 카테고리 */}
      {type === 'magazine' && (
        <div>
          <label className="block text-sm font-medium mb-1.5">카테고리</label>
          <div className="flex flex-wrap gap-2">
            {MAGAZINE_CATEGORIES.map(cat => (
              <button
                key={cat.key}
                onClick={() => setCategory(cat.key)}
                className={`px-3 py-1 text-xs rounded-full ${category === cat.key ? 'bg-black text-white' : 'bg-gray-100 text-secondary hover:bg-gray-200'}`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 공개 지역 */}
      <div>
        <label className="block text-sm font-medium mb-1.5">공개 지역</label>
        <div className="flex flex-wrap gap-2">
          {[
            { code: 'all', label: '전체' },
            { code: 'ny', label: '뉴욕/뉴저지' },
          ].map(r => (
            <button
              key={r.code}
              onClick={() => setRegion(r.code)}
              className={`px-3 py-1 text-xs rounded-full ${region === r.code ? 'bg-black text-white' : 'bg-gray-100 text-secondary hover:bg-gray-200'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* 대표 이미지 */}
      <div>
        <label className="block text-sm font-medium mb-1.5">대표 이미지</label>
        {type==='magazine'&&editorialThumbnail({id:editingPost?.id||'',thumbnail,title,category,type})!==thumbnail&&<div className="mb-2 text-xs text-muted">구형 또는 미등록 대표 이미지는 기사 주제에 맞는 일러스트로 자동 표시됩니다. 새 이미지를 업로드하면 우선 적용됩니다.</div>}
        {!thumbnail&&type==='magazine'&&<div className="mb-2"><EditorialImage post={{id:editingPost?.id||'',thumbnail,title,category,type}} alt="자동 대표 이미지 미리보기" width={192} height={108} className="object-cover rounded-lg border border-border"/></div>}
        {thumbnail ? (
          <div className="relative inline-block">
            <EditorialImage post={{id:editingPost?.id||'',thumbnail,title,category,type}} alt="썸네일" width={192} height={108} className="object-cover rounded-lg border border-border"/>
            <button
              onClick={() => setThumbnail('')}
              className="absolute -top-2 -right-2 w-6 h-6 bg-black text-white rounded-full text-xs flex items-center justify-center"
            >
              ✕
            </button>
          </div>
        ) : (
          <label className="block w-48 h-32 border-2 border-dashed border-border rounded-lg cursor-pointer hover:bg-gray-50 flex items-center justify-center">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleImageUpload(e, true)}
            />
            <span className="text-sm text-muted">{uploading ? '업로드 중...' : '+ 이미지 선택'}</span>
          </label>
        )}
      </div>

      {/* 제목 */}
      <div>
        <label className="block text-sm font-medium mb-1.5">제목</label>
        <input
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="핵심 내용을 담은 짧은 제목"
          className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-black"
        />
      </div>

      {type==='magazine'&&<div>
        <label htmlFor="magazine-deck" className="block text-sm font-medium mb-1.5">부제목 <span className="text-muted font-normal">(선택)</span></label>
        <textarea id="magazine-deck" value={deck} onChange={e=>setDeck(e.target.value)} rows={2} placeholder="지역, 핵심 수치 또는 기사에서 다루는 내용" className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-black"/>
        <p className="text-xs text-muted mt-1">제목 {title.length}/{HEADLINE_LIMIT}자 · 부제목 {deck.length}/{DECK_LIMIT}자 권장. 기존 제목은 수정하지 않으면 그대로 보존됩니다.</p>
      </div>}

      {/* 본문 에디터 */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-sm font-medium">본문</label>
          <div className="flex gap-2">
            <label className="text-xs text-muted cursor-pointer hover:text-primary">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                ref={fileInputRef}
                onChange={(e) => handleImageUpload(e, false)}
              />
              📷 이미지 삽입
            </label>
          </div>
        </div>
        <textarea
          ref={contentRef}
          value={content}
          onChange={e => setContent(e.target.value)}
          placeholder="본문을 작성하세요. 마크다운 형식을 지원합니다.&#10;&#10;## 소제목&#10;본문 내용...&#10;&#10;**굵게**, *기울임*, [링크](url)"
          className="w-full px-4 py-3 border border-border rounded-lg text-sm min-h-[400px] resize-y focus:outline-none focus:border-black font-mono"
        />
        <p className="text-xs text-muted mt-1">마크다운 지원: ## 제목, **굵게**, *기울임*, ![이미지](url), [링크](url)</p>
      </div>

      {/* 태그 */}
      <div>
        <label className="block text-sm font-medium mb-1.5">태그 (쉼표로 구분)</label>
        <input
          type="text"
          value={tags}
          onChange={e => setTags(e.target.value)}
          placeholder="부동산, 뉴욕, 2025전망"
          className="w-full px-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:border-black"
        />
      </div>

      {/* 게시 버튼 */}
      <div className="flex items-center gap-3 pt-4 border-t border-border">
        <button
          onClick={handlePublish}
          disabled={publishing||uploading}
          className="bg-black text-white px-6 py-2.5 rounded-full text-sm font-medium hover:bg-gray-800 disabled:opacity-50"
        >
          {publishing ? (editingPost ? '수정 중...' : '게시 중...') : (editingPost ? '수정하기' : '게시하기')}
        </button>
        <button
          onClick={onPublish}
          className="px-6 py-2.5 border border-border rounded-full text-sm hover:bg-gray-50"
        >
          취소
        </button>
      </div>
      </>}
    </div>
  )
}
