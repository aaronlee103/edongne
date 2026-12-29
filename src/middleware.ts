import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

const REGION_COOKIE = 'edongne_region'
const DEFAULT_REGION = 'ny'
const VALID_REGIONS = ['ny']

// Regions that are publicly accessible. Subdomains for regions NOT in this
// list are admin-only — non-admin visitors get redirected to www.
// Keep this in sync with `active: true` entries in src/lib/regions.ts.
const PUBLIC_REGIONS = new Set(['ny'])

// Vercel IP city -> region mapping
const CITY_MAP: Record<string, string> = {
  'new york': 'ny', 'brooklyn': 'ny', 'queens': 'ny', 'bronx': 'ny', 'manhattan': 'ny',
  'jersey city': 'ny', 'newark': 'ny', 'fort lee': 'ny', 'palisades park': 'ny',
  'edgewater': 'ny', 'hackensack': 'ny', 'paramus': 'ny', 'tenafly': 'ny',
}

function getSubdomainRegion(hostname: string): string | null {
  // strip port if any
  const host = hostname.split(':')[0]
  const parts = host.split('.')
  // Need at least sub.edongne.com (3 parts) and middle part to be 'edongne'
  if (parts.length >= 3 && parts[parts.length - 2] === 'edongne') {
    const sub = parts[0]
    if (sub === 'www') return null
    if (VALID_REGIONS.includes(sub)) return sub
  }
  return null
}

function getGeoRegion(request: NextRequest): string | null {
  const city = request.headers.get('x-vercel-ip-city')
  if (!city) return null
  try {
    const decoded = decodeURIComponent(city).toLowerCase().trim()
    return CITY_MAP[decoded] || null
  } catch {
    return null
  }
}

/**
 * Resolve the active region for this request.
 * Priority:
 *   1. Subdomain (la.edongne.com -> 'la')              [authoritative]
 *   2. User cookie (their saved preference)            [when on www / apex]
 *   3. Geo IP city                                     [first-time visitors]
 *   4. DEFAULT_REGION                                  [fallback]
 *
 * NOTE: We deliberately keep geo as a *signal* (exposed via x-geo-region)
 * rather than an automatic redirect. The client-side GeoRegionPrompt uses
 * it to ask the user once: "Detected LA — switch?".
 */
function detectRegion(request: NextRequest): { region: string; source: 'subdomain' | 'cookie' | 'geo' | 'default' } {
  const hostname = request.headers.get('host') || ''
  const sub = getSubdomainRegion(hostname)
  if (sub) return { region: sub, source: 'subdomain' }

  const cookieRegion = request.cookies.get(REGION_COOKIE)?.value
  if (cookieRegion && VALID_REGIONS.includes(cookieRegion)) {
    return { region: cookieRegion, source: 'cookie' }
  }

  const geo = getGeoRegion(request)
  if (geo) return { region: geo, source: 'geo' }

  return { region: DEFAULT_REGION, source: 'default' }
}

export async function middleware(request: NextRequest) {
  // ---- 뉴욕/뉴저지 전용: www 이외의 모든 서브도메인은 www 로 보낸다 ----
  // (예전 지역 서브도메인 dallas./la. 등과, 와일드카드 DNS 때문에 열리던 임의의
  //  스팸성 서브도메인까지 한 번에 정리해 중복 페이지가 생기지 않게 한다.)
  {
    const host = (request.headers.get('host') || '').split(':')[0].toLowerCase()
    if (host.endsWith('.edongne.com') && host !== 'www.edongne.com') {
      const to = new URL(request.url)
      to.hostname = 'www.edongne.com'
      to.protocol = 'https:'
      to.port = ''
      return NextResponse.redirect(to, 301)
    }
  }

  const { region, source } = detectRegion(request)
  const geoRegion = getGeoRegion(request)
  const hostname = (request.headers.get('host') || '').split(':')[0]
  const isEdongne = hostname.endsWith('edongne.com')

  // ---- Forward region info to server components via REQUEST headers ----
  // (response headers don't reach next/headers' headers() inside RSC)
  const forwardedHeaders = new Headers(request.headers)
  forwardedHeaders.set('x-region', region)
  forwardedHeaders.set('x-region-source', source)
  if (geoRegion) forwardedHeaders.set('x-geo-region', geoRegion)
  forwardedHeaders.set('x-host', hostname)

  // ---- Build response, propagating Supabase auth ----
  let response = NextResponse.next({ request: { headers: forwardedHeaders } })

  // Anonymous requests cannot have a session to refresh. Avoid starting
  // an auth client or touching cookies on public page and asset requests.
  // The default SSR auth cookie may be split into numbered chunks.
  const hasSessionCookie = request.cookies.getAll().some(({name}) =>
    /^sb-.+-auth-token(?:\.\d+)?$/.test(name) || name === 'supabase-auth-token'
  )
  const adminRoute = request.nextUrl.pathname.startsWith('/admin')
  // These routes exclusively use anonymous reads. The browser auth client
  // maintains the header session, and protected/detail routes still refresh
  // and verify it on the server. Never put account/admin/write routes here.
  const publicReadOnly = new Set(['/', '/board', '/businesses', '/realtors',
    '/builders', '/lawyers', '/mortgage', '/movers', '/api/related-articles'])
  if (!hasSessionCookie || publicReadOnly.has(request.nextUrl.pathname)) {
    if (adminRoute) return NextResponse.redirect(new URL('/auth', request.url))
    response.headers.set('x-region', region)
    return response
  }

  // Supabase session refresh (mirror of updateSession but using forwarded headers)
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          forwardedHeaders.set('cookie', request.headers.get('cookie') || '')
          response = NextResponse.next({ request: { headers: forwardedHeaders } })
          cookiesToSet.forEach(({ name, value, options }) => {
            const opts = { ...(options as any) }
            if (isEdongne) opts.domain = '.edongne.com'
            response.cookies.set(name, value, opts)
          })
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  // ---- Gate inactive region subdomains (admin-only) ----
  // If the visitor landed on e.g. la.edongne.com and LA isn't public yet,
  // only super/editor admins may pass through; everyone else bounces to www.
  // We only look up the profile when we actually need to — i.e. when the
  // region was resolved from the subdomain AND it's a non-public region.
  if (source === 'subdomain' && isEdongne && !PUBLIC_REGIONS.has(region)) {
    let isAdmin = false
    if (user) {
      const { data: profile } = await supabase
        .from('users')
        .select('role')
        .eq('id', user.id)
        .single()
      isAdmin = !!profile && ['super', 'editor'].includes(profile.role)
    }
    if (!isAdmin) {
      const redirectUrl = new URL(request.url)
      redirectUrl.hostname = 'www.edongne.com'
      redirectUrl.protocol = 'https:'
      redirectUrl.port = ''
      return NextResponse.redirect(redirectUrl)
    }
  }

  // ---- Always sync region cookie to detected region (subdomain wins) ----
  // Only set the cookie when the source is authoritative (subdomain) OR
  // when no cookie exists yet. We do NOT overwrite a user's saved cookie
  // just because they hit the www domain — that would clobber their pref.
  const existingCookie = request.cookies.get(REGION_COOKIE)?.value
  const shouldSyncCookie =
    source === 'subdomain' ||                 // subdomain always wins
    !existingCookie ||                         // first visit
    !VALID_REGIONS.includes(existingCookie || '')

  if (shouldSyncCookie && existingCookie !== region) {
    const cookieOpts: any = {
      path: '/',
      maxAge: 60 * 60 * 24 * 365, // 1 year
      sameSite: 'lax',
    }
    if (isEdongne) cookieOpts.domain = '.edongne.com'
    response.cookies.set(REGION_COOKIE, region, cookieOpts)
  }

  // Echo region to response headers too (useful for debugging via curl -I)
  response.headers.set('x-region', region)

  // ---- /admin route protection ----
  if (adminRoute) {
    if (!user) {
      return NextResponse.redirect(new URL('/auth', request.url))
    }

    const { data: profile } = await supabase
      .from('users')
      .select('role, region')
      .eq('id', user.id)
      .single()

    if (!profile || !['super', 'editor'].includes(profile.role)) {
      return NextResponse.redirect(new URL('/', request.url))
    }

    response.headers.set('x-admin-role', profile.role)
    if (profile.region) {
      response.headers.set('x-admin-region', profile.region)
    }
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

