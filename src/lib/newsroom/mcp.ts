import 'server-only'
import { randomUUID } from 'node:crypto'
import { logFailure, type Actor } from './server'
import { NewsroomError } from './rules'
import { getArticle, listArticles, saveArticle, searchPublished } from './service'
import { fetchPublicImage, storeImage } from './images'
import { ARTICLE_INPUT } from './openapi'

export const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26']
const schemes = [{ type: 'oauth2', scopes: ['articles'] }]
const read = { readOnlyHint: true, destructiveHint: false, openWorldHint: false, idempotentHint: true }
const file = { type: 'object', properties: { download_url: { type: 'string' }, file_id: { type: 'string' }, mime_type: { type: 'string' }, file_name: { type: 'string' } }, required: ['download_url', 'file_id'], additionalProperties: false }
const tool = (name: string, title: string, description: string, properties: object, required: string[], annotations: object, meta: object = {}) =>
  ({ name, title, description, inputSchema: { type: 'object', properties, required, additionalProperties: false }, annotations: { title, ...annotations }, securitySchemes: schemes, _meta: { securitySchemes: schemes, ...meta } })
const id = { type: 'string', description: '기사 id' }

export const TOOLS = [
  tool('search_articles', '사이트 기사 검색', '새 기사를 쓰기 전에, 이동네에 이미 공개된 같은 주제의 기사가 있는지 제목으로 검색합니다. query를 비우면 최신 기사를 돌려줍니다.', { query: { type: 'string', maxLength: 80 }, limit: { type: 'integer', minimum: 1, maximum: 50 } }, [], read),
  tool('list_my_articles', '내 기사 목록', '내가 등록한 기사를 상태별로 조회합니다.', { status: { type: 'string', enum: ['draft', 'scheduled', 'published', 'hidden'] }, page: { type: 'integer', minimum: 0 } }, [], read),
  tool('get_my_article', '내 기사 조회', '내가 등록한 기사의 전체 내용과 version을 조회합니다.', { id }, ['id'], read),
  tool('upload_image', '이미지 등록', '대표 이미지나 본문 이미지를 등록합니다. 자동으로 최적화되어 WebP로 저장됩니다. file 또는 image_url 중 하나만 보내고, 받은 url을 기사의 thumbnail에 사용하세요. 가로 16:9를 권장합니다.', { file, image_url: { type: 'string', description: '공개된 https 이미지 주소' } }, [], { readOnlyHint: false, destructiveHint: false, openWorldHint: true, idempotentHint: true }, { 'openai/fileParams': ['file'] }),
  tool('create_article', '기사 등록', '기사를 등록합니다. status가 draft면 임시저장, publish면 즉시 공개, schedule이면 scheduled_at에 자동 공개됩니다. 먼저 search_articles로 중복을 확인하세요. 오류가 나서 다시 보낼 때는 같은 idempotency_key를 쓰세요.', { ...ARTICLE_INPUT, idempotency_key: { type: 'string', maxLength: 120, description: '이 기사만의 고유한 값. 예: 2027-01-05-fort-lee-prices' } }, ['title', 'content', 'category', 'region', 'status', 'idempotency_key'], { readOnlyHint: false, destructiveHint: false, openWorldHint: true, idempotentHint: true }),
  tool('update_article', '내 기사 수정', '내가 등록한 기사를 수정하거나, 임시저장 기사를 공개·예약합니다. 바꿀 항목만 보내면 됩니다. 삭제는 할 수 없습니다.', { id, ...ARTICLE_INPUT, version: { type: 'integer', description: 'get_my_article에서 받은 version' } }, ['id'], { readOnlyHint: false, destructiveHint: true, openWorldHint: true, idempotentHint: true }),
]
const INSTRUCTIONS = '뉴욕·뉴저지 부동산 매거진 이동네(edongne.com)의 기사를 등록합니다. 순서: search_articles로 중복 확인 → upload_image로 대표 이미지 등록 → create_article. 금리·가격·세금·법률 수치는 원문 출처에서 확인하고 sources에 넣으세요. 제목은 64자 이내, 본문은 마크다운입니다. 본인이 등록한 기사만 수정할 수 있습니다.'

async function call(actor: Actor, name: string, a: Record<string, any>, requestId: string) {
  switch (name) {
    case 'search_articles': return { articles: await searchPublished(String(a.query || ''), a.limit) }
    case 'list_my_articles': return listArticles(actor, { status: a.status, page: a.page })
    case 'get_my_article': return { article: await getArticle(actor, String(a.id)) }
    case 'upload_image': {
      const url = typeof a.file?.download_url === 'string' ? a.file.download_url : a.image_url
      if (typeof url !== 'string') throw new NewsroomError('INVALID_IMAGE', undefined, 'file 또는 image_url이 필요합니다.')
      return { image: await storeImage(actor, await fetchPublicImage(url)) }
    }
    case 'create_article': { const { idempotency_key, ...body } = a; const r = await saveArticle(actor, body, { idempotencyKey: typeof idempotency_key === 'string' ? idempotency_key : null, requestId }); return { article: brief(r.article), replayed: r.replayed } }
    case 'update_article': { const { id: target, ...body } = a; return { article: brief((await saveArticle(actor, body, { id: String(target), requestId })).article) } }
  }
  return null
}
const brief = (x: any) => { const { content, ...rest } = x; return rest }
const LOG: Record<string, string> = { upload_image: 'image_upload', create_article: 'create', update_article: 'update' }

export async function rpc(actor: Actor, m: any): Promise<object | null> {
  const isRequest = m && typeof m === 'object' && m.jsonrpc === '2.0' && typeof m.method === 'string'
  if (!isRequest) return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } }
  if (m.id === undefined) return null // notification
  const ok = (result: object) => ({ jsonrpc: '2.0', id: m.id, result })
  if (m.method === 'initialize') return ok({ protocolVersion: PROTOCOLS.includes(m.params?.protocolVersion) ? m.params.protocolVersion : PROTOCOLS[0], capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'edongne-newsroom', title: '이동네 기사 등록', version: '1.0.0' }, instructions: INSTRUCTIONS })
  if (m.method === 'ping') return ok({})
  if (m.method === 'tools/list') return ok({ tools: TOOLS })
  if (m.method === 'tools/call') {
    const name = m.params?.name, args = m.params?.arguments && typeof m.params.arguments === 'object' ? m.params.arguments : {}
    if (!TOOLS.some(t => t.name === name)) return { jsonrpc: '2.0', id: m.id, error: { code: -32602, message: 'Unknown tool' } }
    const requestId = randomUUID()
    try {
      const out = await call(actor, name, args, requestId)
      return ok({ content: [{ type: 'text', text: JSON.stringify(out) }], structuredContent: out, isError: false })
    } catch (err) {
      const e = err instanceof NewsroomError ? err : new NewsroomError('SERVER_ERROR')
      if (e !== err) console.error('Newsroom tool failed:', name, requestId, err instanceof Error ? err.message : 'unknown')
      if (LOG[name] || e.status >= 500) await logFailure(actor, LOG[name] || 'read', e, { title: args.title, requestId }).catch(() => {})
      const error = { code: e.code, message: e.message, ...(e.details !== undefined && { details: e.details }), request_id: requestId }
      return ok({ content: [{ type: 'text', text: JSON.stringify({ error }) }], structuredContent: { error }, isError: true })
    }
  }
  return { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Method not found' } }
}
