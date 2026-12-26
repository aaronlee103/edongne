import { Suspense } from 'react'
import type { Metadata } from 'next'
import BusinessesContent from '@/app/businesses/BusinessesContent'

export const metadata: Metadata = { title: '변호사', alternates: { canonical: '/lawyers' } }
export const dynamic = 'force-dynamic'

export default function Page() {
  return <Suspense fallback={<div className="service-state" role="status">전문가 정보를 불러오는 중입니다.</div>}>
    <BusinessesContent initialCategory="lawyer"/>
  </Suspense>
}
