import Link from 'next/link'
import type { Metadata } from 'next'
import ServiceHeader from '@/components/layout/ServiceHeader'
import { advertisingMailto } from '@/lib/advertising'

export const metadata: Metadata = { title:'이동네 소개', alternates:{canonical:'/about'} }

export default function AboutPage() {
  return <div className="mag-wrap service-page about-page">
    <ServiceHeader title="집과 동네를 이해하는 매거진" description="이동네 · 뉴욕·뉴저지 부동산 매거진" category="이동네 소개"/>
    <section className="about-intro"><h2>내가 살고 싶은 동네,<br/>내가 살고 있는 동네.</h2><div><p>이동네는 뉴욕과 뉴저지에서 집을 사고, 팔고, 빌리는 한국어 독자를 위한 부동산 매거진입니다. 지역별 시장 동향, 주택융자, 재산세, 법률과 집 관리까지 생활에 필요한 정보를 다룹니다.</p><p>기사에서 알게 된 정보를 바탕으로 이웃에게 질문하고, 지역 전문가를 직접 찾아볼 수 있는 공간을 만들고 있습니다.</p></div></section>
    <div className="about-sections">
      <Link href="/realestate"><h2>부동산 가이드</h2><p>뉴욕과 뉴저지의 집 구하기, 지역별 특징과 주거 정보.</p><span>가이드 읽기 →</span></Link>
      <Link href="/board"><h2>동네 커뮤니티</h2><p>이웃에게 질문하고 실제 생활 경험을 나누는 공간.</p><span>커뮤니티 보기 →</span></Link>
      <Link href="/businesses"><h2>전문가 찾기</h2><p>지역과 분야별로 업체 정보를 찾아보고 직접 문의하세요.</p><span>전문가 찾기 →</span></Link>
    </div>
    <section className="service-callout"><div><h2>믿을 수 있는 정보를 함께 만들어 주세요.</h2><p>업체 및 회원이 작성한 글은 이동네의 인증이나 추천이 아닙니다. <Link className="underline" href="/community-guidelines">커뮤니티 운영정책</Link>을 확인해 주세요.</p></div><a className="service-primary" href={advertisingMailto('콘텐츠 제휴')}>제휴 문의 ↗</a></section>
    <section className="service-prose mt-8"><h2>연락처</h2><p><a href="mailto:info@edongne.com">info@edongne.com</a></p><Link href="/contact">운영자에게 문의 →</Link></section>
  </div>
}
