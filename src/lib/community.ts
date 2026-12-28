import { editionHref, type Edition } from './editions'

export const COMMUNITY_CATEGORIES = [
  { key: 'all', label: '전체', description: '이웃들의 모든 이야기' },
  { key: 'qna', label: '질문답변', description: '집, 이사, 생활에 대한 질문' },
  { key: 'info', label: '동네정보', description: '동네에서 발견한 유용한 정보' },
  { key: 'free', label: '자유이야기', description: '일상과 경험 나누기' },
  { key: 'housing', label: '렌트·룸메이트', description: '집과 룸메이트 찾기' },
  { key: 'buysell', label: '사고팔고', description: '이웃끼리 중고 물품 거래' },
  { key: 'promo', label: '업체홍보', description: '업체와 유료 서비스를 소개하는 공간' },
]
export const COMMUNITY_WRITE_CATEGORIES = COMMUNITY_CATEGORIES.filter(c => c.key !== 'all')

export function communityCategory(key: string | null | undefined) {
  return COMMUNITY_CATEGORIES.find(c => c.key === key) ?? COMMUNITY_CATEGORIES[0]
}

export function boardHref(edition: Edition, category = 'all') {
  return editionHref('/board', edition, { cat: category === 'all' ? undefined : category })
}

export { PROMO_MARKER, isPromotion, communityPostCategory, communityStoredCategory, communityTitle, communityStoredTitle, communityTitleEdition } from './community-promotion'

export function relativeDate(date: string, now = Date.now()) {
  const delta = Math.max(0, Math.floor((now - new Date(date).getTime()) / 1000))
  if (!Number.isFinite(delta)) return ''
  if (delta < 60) return '방금 전'
  if (delta < 3600) return `${Math.floor(delta / 60)}분 전`
  if (delta < 86400) return `${Math.floor(delta / 3600)}시간 전`
  if (delta < 7 * 86400) return `${Math.floor(delta / 86400)}일 전`
  return new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'America/New_York' }).format(new Date(date))
}

export type CommunitySummary = {
  id: string
  title: string
  content?: string | null
  town?: string | null
  category: string
  created_at: string
  image_url?: string | null
  author?: string | null
  authorId?: string | null
  authorAvatar?: string | null
  authorAvatarType?: string | null
  authorAvatarPath?: string | null
  likes: number
  replies: number
}

export function filterCommunity(posts: CommunitySummary[], query: string, sort: 'latest' | 'replies' | 'unanswered') {
  const needle = query.trim().toLocaleLowerCase()
  let result = posts.filter(p => (!needle || `${p.title} ${p.content || ''}`.toLocaleLowerCase().includes(needle)) && (sort !== 'unanswered' || (p.category === 'qna' && p.replies === 0)))
  if (sort === 'replies') result = [...result].sort((a, b) => b.replies - a.replies || Date.parse(b.created_at) - Date.parse(a.created_at))
  return result
}
