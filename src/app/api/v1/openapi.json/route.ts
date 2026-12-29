import { openApi } from '@/lib/newsroom/openapi'
import { SITE_URL } from '@/lib/newsroom/server'
export const dynamic = 'force-static'
export function GET() { return Response.json(openApi(SITE_URL), { headers: { 'X-Robots-Tag': 'noindex' } }) }
