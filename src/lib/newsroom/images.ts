import 'server-only'
import https from 'node:https'
import dns from 'node:dns'
import net from 'node:net'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { db, dbError, sha256, type Actor } from './server'
import { NewsroomError, isPrivateAddress } from './rules'

export const MAX_IMAGE = 15 * 1024 * 1024
const DAILY_IMAGES = 60

/** Downloads from public https hosts only. The address is checked at connect
 *  time, so a DNS answer cannot change between the check and the request. */
export function fetchPublicImage(raw: string, hops = 0): Promise<Buffer> {
  const fail = () => new NewsroomError('IMAGE_FETCH_FAILED')
  return new Promise((resolve, reject) => {
    let url: URL
    try { url = new URL(raw) } catch { return reject(fail()) }
    if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443') || raw.length > 4000 || hops > 3) return reject(fail())
    const host = url.hostname.replace(/^\[|\]$/g, '')
    if (net.isIP(host) && isPrivateAddress(host)) return reject(fail())
    const lookup: any = (name: string, options: any, cb: any) => dns.lookup(name, { ...options, all: true }, (err: any, list: any) => {
      if (err || !list?.length || list.some((a: any) => isPrivateAddress(a.address))) return cb(err || new Error('blocked address'))
      return options?.all ? cb(null, list) : cb(null, list[0].address, list[0].family)
    })
    const req = https.get(url, { lookup, headers: { Accept: 'image/*', 'User-Agent': 'edongne-newsroom/1.0' }, signal: AbortSignal.timeout(20000) }, res => {
      const code = res.statusCode || 0
      if ([301, 302, 303, 307, 308].includes(code) && res.headers.location) {
        res.destroy()
        let next: string
        try { next = new URL(res.headers.location, url).href } catch { return reject(fail()) }
        return fetchPublicImage(next, hops + 1).then(resolve, reject)
      }
      if (code !== 200) { res.destroy(); return reject(fail()) }
      const chunks: Buffer[] = []; let size = 0
      res.on('data', (c: Buffer) => { size += c.length; if (size > MAX_IMAGE) { res.destroy(); reject(new NewsroomError('TOO_LARGE')) } else chunks.push(c) })
      res.on('end', () => resolve(Buffer.concat(chunks)))
      res.on('error', () => reject(fail()))
    })
    req.on('error', () => reject(fail()))
  })
}

export async function optimize(input: Buffer) {
  try {
    // Decode once with a pixel ceiling, honour EXIF rotation and drop all metadata (GPS etc.).
    const image = sharp(input, { limitInputPixels: 50_000_000, failOn: 'error' })
    const { format } = await image.metadata()
    if (!format || !['jpeg', 'png', 'webp', 'gif', 'avif', 'heif'].includes(format)) throw new Error('format')
    const base = await image.rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).toColourspace('srgb').png({ compressionLevel: 1 }).toBuffer()
    const [webp, jpg] = await Promise.all([
      sharp(base).webp({ quality: 80, effort: 5 }).toBuffer({ resolveWithObject: true }),
      sharp(base).resize({ width: 1200, withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 82, mozjpeg: true }).toBuffer(),
    ])
    if (webp.info.width < 200 || webp.info.height < 100) throw new NewsroomError('INVALID_IMAGE', undefined, '이미지가 너무 작습니다. 가로 1200px 이상을 권장합니다.')
    return { webp: webp.data, jpg, width: webp.info.width, height: webp.info.height }
  } catch (e) { throw e instanceof NewsroomError ? e : new NewsroomError('INVALID_IMAGE') }
}

export type StoredImage = { url: string; width: number; height: number; bytes: number; original_bytes: number; format: 'webp' }
export async function storeImage(actor: Actor, input: Buffer): Promise<StoredImage> {
  if (!input.length) throw new NewsroomError('INVALID_IMAGE')
  if (input.length > MAX_IMAGE) throw new NewsroomError('TOO_LARGE')
  const client = db(), hash = sha256(input)
  const mine = () => { const q = client.from('article_images'); return q }
  let same = mine().select('url,width,height,bytes').eq('source_hash', hash)
  same = actor.admin ? same.eq('user_id', actor.userId!) : same.eq('reporter_id', actor.reporterId!)
  const { data: existing, error: findError } = await same.limit(1).maybeSingle()
  if (findError) throw dbError(findError)
  if (existing) return { ...existing, original_bytes: input.length, format: 'webp' }
  if (!actor.admin) {
    const { count, error } = await mine().select('url', { count: 'exact', head: true }).eq('reporter_id', actor.reporterId!).gte('created_at', new Date(Date.now() - 86400000).toISOString())
    if (error) throw dbError(error)
    if ((count || 0) >= DAILY_IMAGES) throw new NewsroomError('IMAGE_LIMIT')
  }
  const out = await optimize(input)
  const name = `articles/${new Date().toISOString().slice(0, 7)}/${randomUUID()}`
  const bucket = client.storage.from('images')
  const put = async (path: string, body: Buffer, contentType: string) => {
    const { error } = await bucket.upload(path, body, { contentType, cacheControl: '31536000', upsert: false })
    if (error) { console.error('Newsroom image upload failed:', error.message); throw new NewsroomError('SERVER_ERROR', undefined, '이미지를 저장하지 못했습니다.') }
  }
  await put(name + '.webp', out.webp, 'image/webp')
  await put(name + '.jpg', out.jpg, 'image/jpeg')
  const url = bucket.getPublicUrl(name + '.webp').data.publicUrl
  const { error } = await mine().insert({ url, reporter_id: actor.reporterId, user_id: actor.userId, api_key_id: actor.keyId, source_hash: hash, width: out.width, height: out.height, bytes: out.webp.length })
  if (error) throw dbError(error)
  return { url, width: out.width, height: out.height, bytes: out.webp.length, original_bytes: input.length, format: 'webp' }
}
