import { Suspense } from 'react'
import type { Metadata } from 'next'
import DirectoryPage from '@/app/businesses/DirectoryPage'

export const metadata: Metadata = { title: '주택융자', alternates: { canonical: '/mortgage' } }
export const dynamic = 'force-dynamic'

export default function Page() {
  return <Suspense fallback={<div className="service-state" role="status">전문가 정보를 불러오는 중입니다.</div>}>
    <DirectoryPage initialCategory="mortgage"/>
  </Suspense>
}

