// Pure validation shared by the REST API, the ChatGPT connection and the web editor.
import { HEADLINE_LIMIT, DECK_LIMIT } from '../article-presentation.ts'

export const CATEGORIES = {
  editor: '에디터 픽', neighborhood: '이동네어때', realestate: '부동산', living: '생활정보', legal: '법률·세금',
  construction: '건축·인테리어', finance: '주택융자', topic: '맛집·문화', info: '뉴스',
} as const
export const REGIONS = { NY: '뉴욕', NJ: '뉴저지', NYNJ: '뉴욕·뉴저지' } as const
export const STATUS_LABELS: Record<string, string> = { draft: '임시저장', scheduled: '예약', published: '공개', hidden: '숨김', deleted: '삭제됨' }
export const MIN_PUBLISH_BODY = 300
export const MAX_BODY = 30000
export type Source = { title: string; url: string }
export type Article = { title: string; subtitle: string; content: string; category: string; region: string; thumbnail: string | null; sources: Source[]; tags: string[] }
export type Action = 'draft' | 'publish' | 'schedule' | 'keep'

const MESSAGES: Record<string, [number, string]> = {
  UNAUTHORIZED: [401, '인증키가 없거나 올바르지 않습니다. 폐기되었거나 만료된 키일 수 있습니다.'],
  FORBIDDEN: [403, '이 작업을 할 권한이 없습니다.'],
  BAD_ORIGIN: [403, '허용되지 않은 요청입니다.'],
  PUBLISH_FORBIDDEN: [403, '이 인증키는 임시저장만 할 수 있습니다.'],
  UNPUBLISH_FORBIDDEN: [403, '공개된 기사는 관리자만 내릴 수 있습니다. 내용 수정은 가능합니다.'],
  DELETE_FORBIDDEN: [403, '기사 삭제는 관리자만 할 수 있습니다.'],
  NOT_FOUND: [404, '기사를 찾을 수 없거나 본인이 작성한 기사가 아닙니다.'],
  NOT_MANAGED: [409, '기존 방식으로 등록된 기사입니다. 매거진 메뉴에서 수정해 주세요.'],
  LOCKED: [409, '관리자가 숨기거나 삭제한 기사는 수정할 수 없습니다.'],
  VERSION_CONFLICT: [409, '다른 곳에서 먼저 수정된 기사입니다. 최신 내용을 다시 불러와 주세요.'],
  DUPLICATE_ARTICLE: [409, '제목 또는 본문이 같은 기사가 이미 있습니다.'],
  SIMILAR_ARTICLE: [409, '최근 45일 안에 제목이 매우 비슷한 기사가 있습니다. 다른 내용이 확실하면 allow_similar를 true로 보내세요.'],
  INVALID_JSON: [400, 'JSON 형식이 올바르지 않습니다.'],
  INVALID_ACTION: [400, 'status는 draft, publish, schedule 중 하나여야 합니다.'],
  INVALID_ARTICLE: [422, '기사 입력값을 확인해 주세요.'],
  INVALID_SCHEDULE: [422, 'scheduled_at은 시간대를 포함한 ISO 8601 형식이며 1분 뒤부터 90일 이내여야 합니다. 예: 2027-01-05T08:30:00-05:00'],
  SOURCES_REQUIRED: [422, '공개하거나 예약하려면 출처가 1개 이상 필요합니다.'],
  INVALID_IMAGE: [422, '이미지를 읽을 수 없습니다. JPG, PNG, WebP, GIF, AVIF 파일을 사용해 주세요.'],
  IMAGE_FETCH_FAILED: [422, '이미지 주소에서 파일을 가져오지 못했습니다. 공개된 https 주소인지 확인해 주세요.'],
  TOO_LARGE: [413, '요청 또는 이미지가 너무 큽니다.'],
  DAILY_LIMIT: [429, '오늘 등록할 수 있는 기사 수를 모두 사용했습니다. 뉴욕 시간 자정에 초기화됩니다.'],
  IMAGE_LIMIT: [429, '오늘 올릴 수 있는 이미지 수를 모두 사용했습니다.'],
  RATE_LIMIT: [429, '요청이 너무 많습니다. 1분 뒤 다시 시도해 주세요.'],
  SERVER_ERROR: [500, '처리하지 못했습니다. 잠시 후 같은 Idempotency-Key로 다시 시도해 주세요.'],
}
export class NewsroomError extends Error {
  code: string; status: number; details?: unknown
  constructor(code: string, details?: unknown, message?: string) {
    const known = MESSAGES[code] ? code : 'SERVER_ERROR'
    super(message || MESSAGES[known][1]); this.code = known; this.status = MESSAGES[known][0]; this.details = details
  }
}
export const isKnownCode = (code: string) => Object.prototype.hasOwnProperty.call(MESSAGES, code)

export function isUuid(v: unknown): v is string { return typeof v === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v) }
export function isWebUrl(v: string) { try { const u = new URL(v); return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password && u.hostname.includes('.') } catch { return false } }
export function parseSchedule(v: unknown, now = Date.now()): string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(v)) throw new NewsroomError('INVALID_SCHEDULE')
  const t = Date.parse(v)
  if (!Number.isFinite(t) || t < now + 60000 || t > now + 90 * 86400000) throw new NewsroomError('INVALID_SCHEDULE')
  return new Date(t).toISOString()
}
export function imageUrls(content: string) { return [...content.matchAll(/!\[[^\]\n]*\]\(([^)\n]+)\)/g)].map(m => m[1].trim()) }

const text = (v: unknown) => typeof v === 'string' ? v.replace(/\u0000/g, '').trim() : null
export function validateArticle(input: Record<string, unknown>, strict: boolean, needSources: boolean): Article {
  const errors: { field: string; message: string }[] = []
  const bad = (field: string, message: string) => { errors.push({ field, message }) }
  const title = text(input.title) ?? '', subtitle = text(input.subtitle) ?? '', content = text(input.content) ?? ''
  if (!title) bad('title', '제목은 필수입니다.')
  if (/[\r\n]/.test(title + subtitle)) bad('title', '제목과 부제목에는 줄바꿈을 넣을 수 없습니다.')
  if (title.length > HEADLINE_LIMIT) bad('title', `제목은 ${HEADLINE_LIMIT}자 이내여야 합니다. (현재 ${title.length}자)`)
  if (/—|\s–\s/.test(title)) bad('title', '제목에는 긴 대시(—)를 쓸 수 없습니다. 나머지는 부제목에 넣어 주세요.')
  if (strict && title && title.length < 7) bad('title', '제목은 7자 이상이어야 합니다.')
  if (subtitle.length > DECK_LIMIT) bad('subtitle', `부제목은 ${DECK_LIMIT}자 이내여야 합니다. (현재 ${subtitle.length}자)`)
  if (!content) bad('content', '본문은 필수입니다.')
  if (content.length > MAX_BODY) bad('content', `본문은 ${MAX_BODY.toLocaleString()}자 이내여야 합니다.`)
  if (strict && content && content.length < MIN_PUBLISH_BODY) bad('content', `공개하려면 본문이 ${MIN_PUBLISH_BODY}자 이상이어야 합니다.`)
  if (/<\/?(?:script|iframe|object|embed|style|img|div|p|a|span|h[1-6])\b[^>]*>/i.test(content)) bad('content', '본문은 HTML이 아닌 마크다운으로 보내 주세요.')
  const category = text(input.category) ?? ''
  if (!Object.prototype.hasOwnProperty.call(CATEGORIES, category)) bad('category', `category는 ${Object.keys(CATEGORIES).join(', ')} 중 하나여야 합니다.`)
  const region = text(input.region) ?? ''
  if (!Object.prototype.hasOwnProperty.call(REGIONS, region)) bad('region', 'region은 NY, NJ, NYNJ 중 하나여야 합니다.')
  const sources: Source[] = []
  if (input.sources != null) {
    if (!Array.isArray(input.sources) || input.sources.length > 20) bad('sources', '출처는 20개 이내의 배열이어야 합니다.')
    else input.sources.forEach((s: any, i) => {
      const t = text(s?.title), u = text(s?.url)
      if (!t || t.length > 200 || !u || u.length > 1000 || !isWebUrl(u)) bad(`sources[${i}]`, '출처에는 title과 올바른 url이 필요합니다.')
      else if (!sources.some(x => x.url === u)) sources.push({ title: t, url: u })
    })
  }
  const tags: string[] = []
  if (input.tags != null) {
    if (!Array.isArray(input.tags) || input.tags.length > 10 || input.tags.some(t => !text(t) || text(t)!.length > 30)) bad('tags', '태그는 30자 이내로 10개까지 넣을 수 있습니다.')
    else for (const t of input.tags) if (!tags.includes(text(t)!)) tags.push(text(t)!)
  }
  const thumbnail = input.thumbnail == null || input.thumbnail === '' ? null : text(input.thumbnail)
  if (errors.length) throw new NewsroomError('INVALID_ARTICLE', errors, errors.map(e => e.message).join(' '))
  if (needSources && !sources.length) throw new NewsroomError('SOURCES_REQUIRED')
  return { title, subtitle, content, category, region, thumbnail, sources, tags }
}

export function similarity(a: string, b: string) {
  const grams = (s: string) => { const n = s.split('—')[0].toLowerCase().replace(/[^0-9a-z가-힣]+/g, ''); const m = new Map<string, number>(); for (let i = 0; i < n.length - 1; i++) { const g = n.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1) } return m }
  const x = grams(a), y = grams(b); let hit = 0, total = 0
  x.forEach((n, g) => { hit += Math.min(n, y.get(g) || 0); total += n }); y.forEach(n => { total += n })
  return total ? 2 * hit / total : 0
}

// The article CDN image has a JPEG twin because some link previews ignore WebP.
export function socialImage(url: string) { return /\/storage\/v1\/object\/public\/images\/articles\/[^?#]+\.webp$/.test(url) ? url.replace(/\.webp$/, '.jpg') : url }

export function isPrivateAddress(ip: string): boolean {
  const v = ip.toLowerCase()
  if (v.includes(':')) {
    const mapped = v.match(/^::(?:ffff:)?(\d+\.\d+\.\d+\.\d+)$/); if (mapped) return isPrivateAddress(mapped[1])
    // Only ordinary global unicast is accepted; NAT64, 6to4 and documentation ranges are not.
    return !/^[23][0-9a-f]{3}:/.test(v) || v.startsWith('2002:') || v.startsWith('2001:0:') || v.startsWith('2001::') || v.startsWith('2001:db8:')
  }
  const p = v.split('.').map(Number)
  if (p.length !== 4 || p.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return true
  const [a, b, c] = p
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113)
}

const NY_PARTS = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
/** Date to the "YYYY-MM-DDTHH:mm" New York wall-clock value used by datetime inputs. */
export function toNewYorkInput(v: string | number) {
  const p = Object.fromEntries(NY_PARTS.formatToParts(new Date(v)).map(x => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}
export function fromNewYorkInput(v: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null
  for (const offset of ['-04:00', '-05:00']) { const t = Date.parse(`${v}:00${offset}`); if (Number.isFinite(t) && toNewYorkInput(t) === v) return new Date(t).toISOString() }
  return null // a time skipped by the spring clock change
}
