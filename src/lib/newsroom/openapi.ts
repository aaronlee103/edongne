import { CATEGORIES, REGIONS } from './rules'

const err = (description: string) => ({ description, content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } })
const errors = { 400: err('요청 형식 오류'), 401: err('인증키 없음, 만료 또는 폐기'), 403: err('권한 없음'), 409: err('중복 기사 또는 수정 충돌'), 422: err('입력값 오류'), 429: err('요청 수 또는 하루 등록 수 초과') }
const ok = (description: string, properties: object) => ({ description, content: { 'application/json': { schema: { type: 'object', properties } } } })
const article = { $ref: '#/components/schemas/Article' }
export const ARTICLE_INPUT = {
  title: { type: 'string', maxLength: 64, description: '제목. 64자 이내, 긴 대시(—) 금지' },
  subtitle: { type: 'string', maxLength: 160, description: '부제목. 160자 이내' },
  content: { type: 'string', maxLength: 30000, description: '마크다운 본문. ##, ### 소제목 사용. HTML 금지. 공개·예약은 300자 이상' },
  category: { type: 'string', enum: Object.keys(CATEGORIES), description: Object.entries(CATEGORIES).map(([k, v]) => `${k}=${v}`).join(', ') },
  region: { type: 'string', enum: Object.keys(REGIONS), description: 'NY=뉴욕, NJ=뉴저지, NYNJ=두 지역 공통' },
  thumbnail: { type: 'string', description: '대표 이미지 주소. 이미지 등록 응답의 url 또는 공개된 https 이미지 주소. 비우면 주제에 맞는 기본 일러스트 표시' },
  sources: { type: 'array', maxItems: 20, items: { type: 'object', properties: { title: { type: 'string', maxLength: 200 }, url: { type: 'string', maxLength: 1000 } }, required: ['title', 'url'], additionalProperties: false }, description: '기사 아래에 표시되는 출처. 공개·예약은 1개 이상 필수' },
  tags: { type: 'array', maxItems: 10, items: { type: 'string', maxLength: 30 } },
  status: { type: 'string', enum: ['draft', 'publish', 'schedule'], description: 'draft=임시저장, publish=즉시 공개, schedule=예약. 등록할 때 생략하면 draft, 수정할 때 생략하면 현재 상태 유지' },
  scheduled_at: { type: 'string', description: 'status가 schedule일 때 필수. 시간대 포함 ISO 8601. 예: 2027-01-05T08:30:00-05:00. 1분 뒤부터 90일 이내' },
  allow_similar: { type: 'boolean', description: '최근 기사와 제목이 비슷하다는 SIMILAR_ARTICLE 오류를 확인한 뒤, 다른 기사일 때만 true' },
} as const

export function openApi(origin: string) {
  return {
    openapi: '3.1.0',
    info: { title: '이동네 기사 등록 API', version: '1.0.0', description: '기자용 인증키로 본인 기사만 등록하고 수정합니다. 회원, 문의, 광고, 사이트 설정에는 접근할 수 없습니다.' },
    servers: [{ url: origin + '/api/v1' }], security: [{ bearer: [] }],
    paths: {
      '/articles': {
        get: { operationId: 'listArticles', summary: '내 기사 목록 또는 사이트 기사 검색', parameters: [
          { name: 'scope', in: 'query', schema: { type: 'string', enum: ['mine', 'site'], default: 'mine' }, description: 'site는 공개된 전체 기사 제목 검색' },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['draft', 'scheduled', 'published', 'hidden'] } },
          { name: 'search', in: 'query', schema: { type: 'string', maxLength: 80 } }, { name: 'page', in: 'query', schema: { type: 'integer', minimum: 0 } }, { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50 } } ],
          responses: { 200: ok('기사 목록', { articles: { type: 'array', items: article }, total: { type: 'integer' } }), 401: errors[401], 429: errors[429] } },
        post: { operationId: 'createArticle', summary: '기사 등록 (임시저장·공개·예약)', parameters: [{ name: 'Idempotency-Key', in: 'header', schema: { type: 'string', maxLength: 120 }, description: '기사마다 고유한 값. 같은 값으로 재시도하면 새 기사를 만들지 않고 처음 결과를 돌려줍니다.' }],
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: ARTICLE_INPUT, required: ['title', 'content', 'category', 'region'] } } } },
          responses: { 200: ok('같은 Idempotency-Key로 이미 처리됨', { article, replayed: { type: 'boolean' } }), 201: ok('등록됨', { article }), ...errors } },
      },
      '/articles/{id}': {
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        get: { operationId: 'getArticle', summary: '내 기사 조회', responses: { 200: ok('기사', { article }), 401: errors[401], 404: err('없거나 본인 기사가 아님') } },
        patch: { operationId: 'updateArticle', summary: '내 기사 수정, 공개, 예약, 예약 취소', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { ...ARTICLE_INPUT, version: { type: 'integer', description: '조회할 때 받은 version. 다르면 409' } } } } } }, responses: { 200: ok('수정됨', { article }), ...errors, 404: err('없거나 본인 기사가 아님') } },
        delete: { operationId: 'deleteArticle', summary: '기사 삭제 (관리자 전용, 인증키로는 항상 403)', responses: { 403: err('인증키로는 삭제할 수 없음') } },
      },
      '/images': { post: { operationId: 'uploadImage', summary: '이미지 등록 (자동 최적화·WebP 변환)', requestBody: { required: true, content: {
        'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } }, required: ['file'] } },
        'application/json': { schema: { type: 'object', properties: { url: { type: 'string', description: '공개된 https 이미지 주소, 15MB 이내' }, data_base64: { type: 'string', description: '원본 3MB 이내' } } } } } },
        responses: { 201: ok('등록됨', { image: { type: 'object', properties: { url: { type: 'string' }, width: { type: 'integer' }, height: { type: 'integer' }, bytes: { type: 'integer' } } } }), ...errors, 413: err('파일이 너무 큼') } } },
    },
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer', description: '관리자 > 발행 관리에서 발급한 edn_ 인증키' } },
      schemas: {
        Article: { type: 'object', properties: { id: { type: 'string' }, url: { type: 'string' }, status: { type: 'string', enum: ['draft', 'scheduled', 'published', 'hidden'] }, title: { type: 'string' }, subtitle: { type: 'string' }, content: { type: 'string' }, category: { type: 'string' }, region: { type: 'string' }, thumbnail: { type: ['string', 'null'] }, sources: { type: 'array', items: { type: 'object' } }, tags: { type: 'array', items: { type: 'string' } }, scheduled_at: { type: ['string', 'null'] }, published_at: { type: ['string', 'null'] }, version: { type: 'integer' } } },
        Error: { type: 'object', properties: { error: { type: 'object', properties: { code: { type: 'string' }, message: { type: 'string' }, details: {} } }, request_id: { type: 'string' } } },
      },
    },
  }
}
