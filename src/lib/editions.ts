// Editorial editions are deliberately distinct from the legacy DB region ('ny'
// means NY & NJ). No DB mutation or schema migration is needed.
export type Edition = 'all' | 'ny' | 'nj'
export const EDITION_LABELS: Record<Edition, string> = { all: '뉴욕·뉴저지', ny: '뉴욕', nj: '뉴저지' }
export const EDITIONS = [
  { value: 'all' as const, label: '전체', english: 'NY & NJ' },
  { value: 'ny' as const, label: '뉴욕', english: 'NEW YORK' },
  { value: 'nj' as const, label: '뉴저지', english: 'NEW JERSEY' },
]
export const TOWNS = {
  ny: [
    { ko: '맨해튼', en: 'Manhattan' }, { ko: '퀸즈', en: 'Queens' },
    { ko: '브루클린', en: 'Brooklyn' }, { ko: '롱아일랜드', en: 'Long Island' },
    { ko: '웨스트체스터', en: 'Westchester' }, { ko: '브롱크스', en: 'Bronx' },
  ],
  nj: [
    { ko: '포트리', en: 'Fort Lee' }, { ko: '팰리세이즈파크', en: 'Palisades Park' },
    { ko: '테너플라이', en: 'Tenafly' }, { ko: '크레스킬', en: 'Cresskill' },
    { ko: '클로스터', en: 'Closter' }, { ko: '에지워터', en: 'Edgewater' },
  ],
}
export const CATEGORY_LABELS: Record<string, string> = {
  editor: '에디터 픽', neighborhood: '이동네어때', realestate: '부동산',
  legal: '법률·세금', living: '생활정보', construction: '건축·인테리어',
  finance: '주택융자', homecare: '집 관리', free: '자유', qna: '질문답변',
  info: '정보', buysell: '사고팔고', housing: '렌트·룸메이트', jobs: '구인구직',
}
export function parseEdition(value?: string | null): Edition {
  return value === 'ny' || value === 'nj' ? value : 'all'
}
export function editionHref(path: string, edition: Edition, params: Record<string, string | undefined> = {}) {
  const url = new URL(path, 'https://www.edongne.com')
  if (edition !== 'all') url.searchParams.set('edition', edition)
  else url.searchParams.delete('edition')
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  }
  return url.pathname + url.search + url.hash
}
const NY = /뉴욕|뉴요크|맨해튼|맨하탄|퀸즈|플러싱|브루클린|브롱크스|롱아일랜드|나소|서퍽|웨스트체스터|스태튼|캐츠킬|\b(?:NYC|NYS|NY|New York|Manhattan|Queens|Flushing|Brooklyn|Bronx|Long Island|Nassau|Suffolk|Westchester|Staten Island|Catskill)\b/i
const NJ = /뉴저지|버겐|포트\s?리|팰리세이즈|팰리세이드|팰팍|테너플라이|크레스킬|클로스터|에지워터|엣지워터|저지시티|해켄색|해켄섹|파라무스|리지필드|리지우드|잉글우드|저지쇼어|\b(?:NJ|New Jersey|Bergen|Fort Lee|Palisades Park|Tenafly|Cresskill|Closter|Edgewater|Jersey City|Hackensack|Paramus|Ridgefield|Ridgewood|Englewood|Jersey Shore|Hudson County)\b/i
function detect(text: string): Edition | 'shared' | 'unknown' {
  const ny = NY.test(text), nj = NJ.test(text)
  return ny && nj ? 'shared' : ny ? 'ny' : nj ? 'nj' : 'unknown'
}
export type EditionInput = { title?: string | null; town?: string | null }
export function classifyEdition(post: EditionInput): 'ny' | 'nj' | 'shared' | 'unknown' {
  const title = post.title || ''
  // Community contributors can specify an edition with a visible title prefix.
  if (/^\s*\[뉴욕\]/.test(title)) return 'ny'
  if (/^\s*\[뉴저지\]/.test(title)) return 'nj'
  const explicitTown = detect(post.town || '')
  if (explicitTown === 'ny' || explicitTown === 'nj') return explicitTown
  // The primary headline takes precedence over cross-region mentions in long
  // automated subtitles. If ambiguous, show the article in both editions.
  const primary = title.split(/\s+[—–]\s+|\s+:\s+/)[0]
  const primaryEdition = detect(primary)
  if (primaryEdition === 'ny' || primaryEdition === 'nj') return primaryEdition
  return detect(title) as 'ny' | 'nj' | 'shared' | 'unknown'
}
export function articleMatches(post: EditionInput, edition: Edition): boolean {
  const detected = classifyEdition(post)
  return edition === 'all' || detected === edition || detected === 'shared' || detected === 'unknown'
}
export function questionMatches(post: EditionInput, edition: Edition): boolean {
  const detected = classifyEdition(post)
  return edition === 'all' || detected === edition || detected === 'shared'
}
export function editionLabel(post: EditionInput): string {
  const detected = classifyEdition(post)
  return detected === 'ny' || detected === 'nj' ? EDITION_LABELS[detected] : 'NY · NJ'
}
export function compactHeadline(title: string, max = 68): string {
  const clean = title.trim()
  const first = clean.split(/\s+[—–]\s+/)[0]
  // Preserve topic-specific qualifiers; don't use a vague dated announcement
  // as the sole headline. Full original title remains on the article.
  const useful = first.length >= 13 && !/^\d{1,2}월\s*\d{1,2}일/.test(first) && !/(?:서명했다|거부권을 행사했다)$/.test(first)
  const candidate = useful && first.length < clean.length ? first : clean
  const chars = Array.from(candidate)
  return chars.length > max ? chars.slice(0, max - 1).join('').trimEnd() + '…' : candidate
}
export function stripMarkdown(text: string) {
  return text.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1')
    .replace(/\s+/g, ' ').trim()
}
