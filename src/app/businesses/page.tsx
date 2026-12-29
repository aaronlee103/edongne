import { Suspense } from 'react'
import type { Metadata } from 'next'
import DirectoryPage from '@/app/businesses/DirectoryPage'

export const metadata: Metadata = { title: '전문가 찾기', alternates: { canonical: '/businesses' } }
export const dynamic = 'force-dynamic'

export default function Page({searchParams}:{searchParams:Record<string,string|string[]|undefined>}) {
  return <Suspense fallback={<div className="service-state" role="status">전문가 정보를 불러오는 중입니다.</div>}>
    <DirectoryPage initialCategory={typeof searchParams.category==='string'?searchParams.category:undefined}/>
  </Suspense>
}

