'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase-client'
import { uploadImage } from '@/lib/upload'
import { useRegion } from '@/context/RegionContext'
import { type Edition, parseEdition, editionHref } from '@/lib/editions'
import {getMemberStatus,canWriteCategory,memberStatusMessage,type MemberStatus} from '@/lib/member-governance'
import { COMMUNITY_WRITE_CATEGORIES, boardHref, communityCategory, communityStoredCategory, communityStoredTitle } from '@/lib/community'

const MAX_FILE_SIZE = 2 * 1024 * 1024 // 2MB

export default function WritePage() {
  const router = useRouter()
  const supabase = createClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { regionCode } = useRegion()
  const [edition, setEdition] = useState<Edition>('all')
  const [category, setCategory] = useState('free')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [user, setUser] = useState<any>(null)
  const [access,setAccess]=useState<MemberStatus|null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [uploadingImage, setUploadingImage] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setEdition(parseEdition(params.get('edition')))
    const cat = params.get('category')
    if (COMMUNITY_WRITE_CATEGORIES.some(c => c.key === cat)) setCategory(cat!)
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        router.replace('/auth?next='+encodeURIComponent(window.location.pathname+window.location.search))
      } else {
        setUser(data.user)
        const s=await getMemberStatus(supabase);setAccess(s)
        setAuthReady(true)
      }
    })
  }, [])

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      alert('이미지 파일만 업로드 가능합니다.')
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      alert('이미지 크기는 2MB 이하만 가능합니다.')
      return
    }

    setImageFile(file)
    const reader = new FileReader()
    reader.onload = (ev) => setImagePreview(ev.target?.result as string)
    reader.readAsDataURL(file)
  }

  const removeImage = () => {
    setImageFile(null)
    setImagePreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return router.push('/auth?next='+encodeURIComponent(window.location.pathname+window.location.search))
    if (!title.trim() || !content.trim() || loading || !agreed || !canWriteCategory(access,category)) return

    setLoading(true)

    let imageUrl: string | null = null
    if (imageFile) {
      setUploadingImage(true)
      imageUrl = await uploadImage(imageFile)
      setUploadingImage(false)
      if (!imageUrl) {
        alert('이미지 업로드에 실패했습니다.')
        setLoading(false)
        return
      }
    }

    const insertData: any = {
      user_id: user.id,
      type: 'community',
      category: communityStoredCategory(category),
      title: communityStoredTitle(title, category, edition),
      content: content.trim(),
      region: regionCode,
    }
    if (imageUrl) insertData.image_url = imageUrl

    const { error } = await supabase.from('posts').insert(insertData)

    if (error) {
      alert('글 작성에 실패했습니다: ' + error.message)
      setLoading(false)
      return
    }

    router.push(editionHref('/board', edition, {cat: category}))
  }

  return (
    <div className="mag-wrap community-page community-write">
      <nav className="article-breadcrumb" aria-label="현재 페이지"><Link href={boardHref(edition)}>커뮤니티</Link><span> / </span><span>글쓰기</span></nav>
      <div className="community-page-header"><div><h1>{category==='qna'?'동네에 질문하기':'동네 이야기 쓰기'}</h1><p>이웃들과 나눌 질문이나 동네 정보를 남겨보세요.</p></div></div>
      {!authReady?<p className="community-empty">로그인 상태를 확인하고 있습니다.</p>:
      !access?.can_post?<section className="member-panel"><h2>글쓰기 권한 안내</h2><p>{memberStatusMessage(access)}</p><div className="member-form-actions"><Link href={access?.status==='approved'?'/levels':'/join'} className="member-primary">{access?.status==='approved'?'레벨 안내':'가입 신청 상태'}</Link><Link href="/board" className="member-secondary">게시판 둘러보기</Link></div></section>:<form onSubmit={handleSubmit} className="community-write-form">
        <div className="community-write-settings">
        <div>
          <label htmlFor="edition">지역</label>
          <select id="edition" value={edition} onChange={e => setEdition(parseEdition(e.target.value))} className="community-input">
            <option value="all">전체 / 공통</option><option value="ny">뉴욕</option><option value="nj">뉴저지</option>
          </select>
          <p className="community-field-hint">지역을 선택하면 지역 게시판에 표시됩니다.</p>
        </div>
        <div>
          <label htmlFor="write-category">게시판</label>
          <select
            id="write-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="community-input"
          >
            {COMMUNITY_WRITE_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key} disabled={!canWriteCategory(access,c.key)}>{c.label}{!canWriteCategory(access,c.key)?' (권한 필요)':''}</option>
            ))}
          </select>
          <p className="community-field-hint">{communityCategory(category).description}</p>
        </div>
        </div>

        <div>
          <label htmlFor="write-title">제목</label>
          <input
            id="write-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={category==='qna'?'이웃에게 무엇이 궁금한가요?':'제목을 입력하세요'}
            maxLength={category === 'promo' ? 182 : edition === 'all' ? 200 : 192}
            className="community-input community-title-input"
            required
          />
        </div>

        <div>
          <label htmlFor="write-content">내용</label>
          <textarea
            id="write-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="상황이나 궁금한 점을 자세히 적어주세요."
            maxLength={10000}
            className="community-input community-write-textarea"
            required
          />
          <p className="community-field-hint community-count">{content.length}/10000</p>
        </div>

        {/* 이미지 업로드 */}
        <div>
          <label>이미지 (선택)</label>
          {imagePreview ? (
            <div className="relative inline-block">
              <Image src={imagePreview} alt="미리보기" width={200} height={192} className="rounded-lg border border-border" unoptimized />
              <button
                type="button"
                onClick={removeImage}
                className="absolute -top-2 -right-2 w-6 h-6 bg-black text-white rounded-full text-xs flex items-center justify-center hover:bg-gray-700"
              >
                ✕
              </button>
              <p className="text-xs text-muted mt-1">{imageFile?.name} ({(imageFile!.size / 1024).toFixed(0)}KB)</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="community-upload"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              이미지 첨부 (최대 2MB)
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageSelect}
            className="hidden"
          />
        </div>

        <div className="community-policy-note">
          <strong>{category === 'promo' ? '업체홍보 작성 안내' : '게시글 작성 안내'}</strong>
          <p>{category === 'promo' ? '업체명, 서비스 내용, 문의 방법을 명확하게 적어 주세요. 허위 후기, 중복 홍보나 개인정보 요구는 허용되지 않습니다.' : '일반 정보와 경험은 자유롭게 나눌 수 있어요. 업체 또는 유료 서비스 홍보는 업체홍보 게시판에 올려주세요.'} <Link href="/community-guidelines" target="_blank" rel="noopener noreferrer">운영정책 보기</Link></p>
          <label className="community-policy-check"><input type="checkbox" required checked={agreed} onChange={e=>setAgreed(e.target.checked)}/>운영정책을 확인했습니다. 위반 글·댓글은 숨김·삭제 및 포인트 차감, 이용 제한 대상이 될 수 있습니다.</label>
        </div>
        <div className="community-write-actions">
          <button
            type="submit"
            disabled={loading || !title.trim() || !content.trim() || !agreed || !canWriteCategory(access,category)}
            className="community-primary"
          >
            {uploadingImage ? '이미지 업로드 중...' : loading ? '게시 중...' : '게시하기'}
          </button>
          <button
            type="button"
            onClick={() => router.push(boardHref(edition,category))}
            className="community-outline"
          >
            취소
          </button>
        </div>
      </form>}
    </div>
  )
}
