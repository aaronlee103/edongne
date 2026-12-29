import { handle, readJson, reply } from '@/lib/newsroom/server'
import { fetchPublicImage, storeImage, MAX_IMAGE } from '@/lib/newsroom/images'
import { NewsroomError } from '@/lib/newsroom/rules'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(request: Request) {
  return handle(request, 'image_upload', async ({ actor, requestId }) => {
    const type = (request.headers.get('content-type') || '').toLowerCase()
    if (Number(request.headers.get('content-length') || 0) > MAX_IMAGE * 1.4) throw new NewsroomError('TOO_LARGE')
    let input: Buffer
    if (type.startsWith('multipart/form-data')) {
      const form = await request.formData().catch(() => null), file = form?.get('file')
      if (!file || typeof file === 'string') throw new NewsroomError('INVALID_IMAGE', undefined, 'file 항목에 이미지를 넣어 주세요.')
      if (file.size > MAX_IMAGE) throw new NewsroomError('TOO_LARGE')
      input = Buffer.from(await file.arrayBuffer())
    } else if (type.startsWith('image/')) input = Buffer.from(await request.arrayBuffer())
    else {
      const body = await readJson(request, 6_000_000)
      if (typeof body.url === 'string') input = await fetchPublicImage(body.url)
      else if (typeof body.data_base64 === 'string') input = Buffer.from(body.data_base64.replace(/^data:image\/[a-z+.-]+;base64,/i, ''), 'base64')
      else throw new NewsroomError('INVALID_IMAGE', undefined, 'url 또는 data_base64가 필요합니다.')
    }
    return reply({ image: await storeImage(actor, input), request_id: requestId }, 201)
  })
}
