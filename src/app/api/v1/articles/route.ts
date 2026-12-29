import { handle, readJson, reply } from '@/lib/newsroom/server'
import { listArticles, saveArticle, searchPublished } from '@/lib/newsroom/service'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

export async function GET(request: Request) {
  return handle(request, 'read', async ({ actor }) => {
    const q = new URL(request.url).searchParams
    if (q.get('scope') === 'site') return reply({ articles: await searchPublished(q.get('search') || '', Number(q.get('limit')) || 20) })
    return reply(await listArticles(actor, { status: q.get('status'), search: q.get('search'), page: Number(q.get('page')) || 0, limit: Number(q.get('limit')) || 20 }))
  })
}
export async function POST(request: Request) {
  return handle(request, 'create', async ({ actor, requestId, note }) => {
    const body = await readJson(request); note({ title: body.title })
    const r = await saveArticle(actor, body, { idempotencyKey: request.headers.get('idempotency-key'), requestId })
    return reply({ article: r.article, replayed: r.replayed, request_id: requestId }, r.created ? 201 : 200)
  })
}
