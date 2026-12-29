import { handle, readJson, reply } from '@/lib/newsroom/server'
import { getArticle, removeArticle, saveArticle } from '@/lib/newsroom/service'
import { isUuid } from '@/lib/newsroom/rules'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60
type P = { params: { id: string } }

export async function GET(request: Request, { params }: P) {
  return handle(request, 'read', async ({ actor }) => reply({ article: await getArticle(actor, params.id) }))
}
export async function PATCH(request: Request, { params }: P) {
  return handle(request, 'update', async ({ actor, requestId, note }) => {
    const body = await readJson(request); note({ title: body.title })
    // Attach the article to the log only after ownership is known.
    const current = await getArticle(actor, params.id); note({ postId: current.id, title: body.title ?? current.title })
    const r = await saveArticle(actor, body, { id: params.id, requestId })
    return reply({ article: r.article, request_id: requestId })
  })
}
export async function DELETE(request: Request, { params }: P) {
  return handle(request, 'delete', async ({ actor }) => reply(await removeArticle(actor, isUuid(params.id) ? params.id : '')))
}
/** Restore a deleted article (administrators only). */
export async function POST(request: Request, { params }: P) {
  return handle(request, 'restore', async ({ actor }) => reply(await removeArticle(actor, params.id, true)))
}
