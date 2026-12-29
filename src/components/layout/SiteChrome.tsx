'use client'

import { Suspense, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import Header, { HeaderFallback } from './Header'
import Footer from './Footer'
import GeoRegionPrompt from '@/components/GeoRegionPrompt'

type Props = {
  children: ReactNode
  geoPrompt?: { currentRegion: string; geoRegion: string; regionSource: string }
}

// Administrative routes have their own navigation; public pages are unchanged.
export default function SiteChrome({ children, geoPrompt }: Props) {
  const pathname = usePathname()
  if (pathname === '/admin' || pathname?.startsWith('/admin/') || pathname === '/newsroom' || pathname?.startsWith('/newsroom/')) return <>{children}</>
  return <>
    <Suspense fallback={<HeaderFallback/>}><Header /></Suspense>
    <main className="flex-1">{children}</main>
    <Footer />
    {geoPrompt && <GeoRegionPrompt {...geoPrompt} />}
  </>
}

