import 'server-only'
import { revalidatePath } from 'next/cache'
import { joinEditorialTitle, splitEditorialHeadline } from '../article-presentation'
import { db, dbError, SITE_URL, type Actor } from './server'
import { fetchPublicImage, storeImage } from './images'
import { NewsroomError, imageUrls, isUuid, parseSchedule, similarity, validateArticle, type Action } from './rules'

const FIELDS = 'post_id,status,region,scheduled_at,published_at,last_error,version,created_at,updated_at,reporter_id,api_key_id,article_reporters(name),posts!inner(title,content,category,thumbnail,sources,tags)'
const LIST = 'post_id,status,region,scheduled_at,published_at,last_error,version,created_at,updated_at,article_reporters(name),posts!inner(title,category,thumbnail)'

function present(m: any, full: boolean) {
  const p = m.posts, t = splitStored(p.title)
  return {
    id: m.post_id, url: `${SITE_URL}/post/${m.post_id}`, status: m.status, title: t.title, subtitle: t.subtitle, category: p.category, region: m.region, thumbnail: p.thumbnail,
    ...(full && { content: p.content, sources: p.sources || [], tags: p.tags || [] }),
    author: m.article_reporters?.name || '관리자', scheduled_at: m.scheduled_at, published_at: m.published_at, last_error: m.last_error, version: m.version, created_at: m.created_at, updated_at: m.updated_at,
  }
}
// Titles saved here always use "제목 — 부제목"; edits from the old screen may not.
function splitStored(raw: string) {
  const i = raw.indexOf(' — ')
  if (i > 0) return { title: raw.slice(0, i), subtitle: raw.slice(i + 3) }
  const s = splitEditorialHeadline(raw); return { title: s.headline, subtitle: s.deck }
}

export async function getArticle(actor: Actor, id: string) {
  if (!isUuid(id)) throw new NewsroomError('NOT_FOUND')
  let q = db().from('article_meta').select(FIELDS).eq('post_id', id)
  if (!actor.admin) q = q.eq('reporter_id', actor.reporterId!)
  const { data, error } = await q.maybeSingle()
  if (error) throw dbError(error)
  if (!data || (!actor.admin && data.status === 'deleted')) throw new NewsroomError('NOT_FOUND')
  return present(data, true)
}
export async function listArticles(actor: Actor, o: { status?: string | null; search?: string | null; page?: number; limit?: number }) {
  const limit = Math.min(50, Math.max(1, Math.floor(o.limit || 20))), page = Math.min(1000, Math.max(0, Math.floor(o.page || 0)))
  let q = db().from('article_meta').select(LIST, { count: 'exact' })
  if (!actor.admin) q = q.eq('reporter_id', actor.reporterId!).neq('status', 'deleted')
  if (o.status && ['draft', 'scheduled', 'published', 'hidden', 'deleted'].includes(o.status)) q = q.eq('status', o.status)
  const term = (o.search || '').replace(/[%_\\]/g, ' ').trim().slice(0, 80)
  if (term) q = q.ilike('posts.title', `%${term}%`)
  const { data, error, count } = await q.order('created_at', { ascending: false }).order('post_id').range(page * limit, page * limit + limit - 1)
  if (error) throw dbError(error)
  return { articles: (data || []).map(m => present(m, false)), total: count || 0, page, limit }
}
/** Titles already on the site, so a writer can avoid repeating a subject. */
export async function searchPublished(query: string, limit = 20) {
  const term = query.replace(/[%_\\,()]/g, ' ').trim().slice(0, 80)
  let q = db().from('posts').select('id,title,category,created_at').eq('type', 'magazine').eq('moderation_hidden', false).or('published.is.null,published.eq.true').in('region', ['ny', 'all'])
  if (term) q = q.ilike('title', `%${term}%`)
  const { data, error } = await q.order('created_at', { ascending: false }).limit(Math.min(50, Math.max(1, Math.floor(limit) || 20)))
  if (error) throw dbError(error)
  return (data || []).map(p => ({ id: p.id, url: `${SITE_URL}/post/${p.id}`, title: p.title, category: p.category, published_at: p.created_at }))
}

const storagePrefix = () => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/images/`
async function resolveImages(actor: Actor, article: { thumbnail: string | null; content: string }, previous?: { thumbnail: string | null; content: string }) {
  const inline = [...new Set(imageUrls(article.content))]
  if (inline.length > 15) throw new NewsroomError('INVALID_ARTICLE', undefined, '본문 이미지는 15개까지 넣을 수 있습니다.')
  const kept = new Set([previous?.thumbnail, ...(previous ? imageUrls(previous.content) : [])])
  const allowed = async (url: string) => {
    if (kept.has(url)) return true
    if (!url.startsWith(storagePrefix())) return false
    if (actor.admin) return true
    const { data, error } = await db().from('article_images').select('url').eq('url', url).eq('reporter_id', actor.reporterId!).maybeSingle()
    if (error) throw dbError(error)
    return !!data
  }
  for (const url of inline) if (!await allowed(url)) throw new NewsroomError('INVALID_ARTICLE', [{ field: 'content', message: url.slice(0, 200) }], '본문 이미지는 먼저 이미지 등록으로 올린 뒤 받은 주소를 사용해 주세요.')
  if (article.thumbnail && !await allowed(article.thumbnail)) {
    if (article.thumbnail.startsWith(storagePrefix())) throw new NewsroomError('INVALID_ARTICLE', undefined, '대표 이미지는 본인이 등록한 이미지만 사용할 수 있습니다.')
    article.thumbnail = (await storeImage(actor, await fetchPublicImage(article.thumbnail))).url
  }
}
async function rejectSimilar(title: string, id: string | null) {
  const { data, error } = await db().from('posts').select('id,title,published,region').eq('type', 'magazine').eq('moderation_hidden', false).or('published.is.null,published.eq.true').in('region', ['ny', 'all']).gte('created_at', new Date(Date.now() - 45 * 86400000).toISOString()).order('created_at', { ascending: false }).limit(600)
  if (error) throw dbError(error)
  const hit = (data || []).filter(p => p.id !== id).map(p => ({ p, score: similarity(title, p.title) })).sort((a, b) => b.score - a.score)[0]
  if (hit && hit.score >= 0.8) throw new NewsroomError('SIMILAR_ARTICLE', { id: hit.p.id, title: hit.p.title, url: `${SITE_URL}/post/${hit.p.id}` })
}
const ACTIONS: Record<string, Action> = { draft: 'draft', publish: 'publish', published: 'publish', schedule: 'schedule', scheduled: 'schedule' }

export async function saveArticle(actor: Actor, input: Record<string, unknown>, o: { id?: string; idempotencyKey?: string | null; requestId?: string }) {
  if (o.id && !isUuid(o.id)) throw new NewsroomError('NOT_FOUND')
  const idem = o.idempotencyKey?.trim() || null
  if (idem && idem.length > 120) throw new NewsroomError('INVALID_ARTICLE', undefined, 'Idempotency-Key는 120자 이내여야 합니다.')
  // A retried request returns the original article before any image work is repeated.
  if (!o.id && idem && actor.reporterId) {
    const { data, error } = await db().from('article_meta').select('post_id').eq('reporter_id', actor.reporterId).eq('idempotency_key', idem).maybeSingle()
    if (error) throw dbError(error)
    if (data) return { article: await getArticle(actor, data.post_id), created: false, replayed: true }
  }
  const before = o.id ? await getArticle(actor, o.id) : undefined
  const wanted = input.status == null ? undefined : ACTIONS[String(input.status)]
  if (input.status != null && !wanted) throw new NewsroomError('INVALID_ACTION')
  const action: Action = wanted || (before ? 'keep' : 'draft')
  const goesLive = action === 'publish' || action === 'schedule' || (action === 'keep' && (before?.status === 'published' || before?.status === 'scheduled'))
  if (goesLive && !actor.canPublish) throw new NewsroomError('PUBLISH_FORBIDDEN')
  const scheduledAt = action === 'schedule' ? parseSchedule(input.scheduled_at) : null
  const merged = before ? { ...before, ...Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) } : input
  const article = validateArticle(merged, goesLive, goesLive && !actor.admin)
  if (goesLive && input.allow_similar !== true && before?.title !== article.title) await rejectSimilar(article.title, o.id || null)
  await resolveImages(actor, article, before as any)
  const { data, error } = await db().rpc('newsroom_save', { p: {
    ...article, title: joinEditorialTitle(article.title, article.subtitle), action, scheduled_at: scheduledAt, id: o.id || null,
    version: Number.isInteger(input.version) ? input.version : null, admin_id: actor.admin ? actor.userId : null, reporter_id: actor.reporterId, key_id: actor.keyId,
    channel: actor.channel, idempotency_key: idem, request_id: o.requestId || null,
  } })
  if (error) {
    const e = dbError(error)
    if (e.code === 'DUPLICATE_ARTICLE' && isUuid(e.details)) {
      const { data: dup } = await db().from('posts').select('id,title,published').eq('id', e.details).maybeSingle()
      // Another reporter's unpublished work stays private.
      e.details = dup && dup.published !== false ? { id: dup.id, title: dup.title, url: `${SITE_URL}/post/${dup.id}` } : undefined
    }
    throw e
  }
  if (data.status === 'published' || before?.status === 'published') refresh(data.id)
  return { article: await getArticle(actor, data.id), created: !o.id && !data.replayed, replayed: !!data.replayed }
}
export function refresh(id: string) { try { revalidatePath(`/post/${id}`); revalidatePath('/') } catch { /* 60-second ISR still applies */ } }

export async function removeArticle(actor: Actor, id: string, restore = false) {
  if (!actor.admin) throw new NewsroomError('DELETE_FORBIDDEN')
  if (!isUuid(id)) throw new NewsroomError('NOT_FOUND')
  const { data, error } = await db().rpc('newsroom_delete', { p_id: id, p_admin: actor.userId, p_restore: restore })
  if (error) throw dbError(error)
  refresh(id)
  return { id, status: data as string }
}
