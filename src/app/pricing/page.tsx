import type { Metadata } from 'next'
import Image from 'next/image'
import { ADVERTISING_EMAIL, inquiryHref } from '@/lib/advertising'
import styles from './pricing.module.css'

export const metadata: Metadata = {
  title: '광고 문의',
  description: '뉴욕·뉴저지 부동산 매거진 이동네에서 지역 광고, 전문가 프로필 및 콘텐츠 제휴를 상담하세요.',
  alternates: { canonical: '/pricing' },
}

const offers = [
  {
    id: 'magazine', title: '매거진 광고', english: 'MAGAZINE', topic: 'advertising',
    description: '집을 찾고 지역 정보를 읽는 독자에게 브랜드를 소개하세요.',
    details: '홈·카테고리 배너 / 기사 내 광고',
  },
  {
    id: 'business-profile', title: '전문가 프로필', english: 'LOCAL EXPERTS', topic: 'business_register',
    description: '지역, 전문 분야, 포트폴리오와 연락처를 한곳에서 소개하세요.',
    details: '업체 등록 / 지역별 전문가 페이지',
  },
  {
    id: 'partnership', title: '콘텐츠 협업', english: 'PARTNERSHIPS', topic: 'partnership',
    description: '지역 전문 지식과 고객에게 도움이 되는 이야기로 만나세요.',
    details: '전문가 기고 / 광고·협찬 표시 콘텐츠',
  },
]

export default function PricingPage() {
  return (
    <div className={`mag-wrap ${styles.page}`}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <span className={styles.kicker}>이동네 광고 · 제휴</span>
          <h1>지역을 아는 전문가,<br />지역을 찾는 고객.</h1>
          <p>뉴욕·뉴저지에서 집을 사고, 팔고, 생활하는 독자와 만나세요. 이동네에서 사업과 활동 지역에 맞는 광고 방법을 함께 찾아드립니다.</p>
          <a className={styles.primary} href={inquiryHref()}>광고 상담하기 <span aria-hidden="true">↗</span></a>
          <a className={styles.email} href={`mailto:${ADVERTISING_EMAIL}`}>{ADVERTISING_EMAIL}</a>
        </div>
        <figure className={styles.visual}>
          <div className={styles.adPreview}>
            <div className={styles.adPhoto}>
              <Image
                src="/advertising-neighborhood.webp"
                alt="뉴욕 스카이라인이 보이는 허드슨강 인근의 주택가를 표현한 광고용 이미지"
                fill
                sizes="(max-width: 640px) 92vw, (max-width: 1000px) 46vw, 620px"
                priority
                className={styles.photo}
              />
              <span className={styles.adTag}>광고 지면 예시</span>
            </div>
            <div className={styles.adCopy}>
              <div className={styles.adCategory}>뉴욕 · 뉴저지 부동산</div>
              <div className={styles.adHeadline}>동네를 아는 전문가와<br/>새로운 집을 찾아보세요.</div>
              <p>지역 부동산 전문가 소개 광고</p>
            </div>
          </div>
          <figcaption className={styles.visualCaption}>가상 광고 디자인 예시 · AI 생성 이미지</figcaption>
        </figure>
      </section>

      <section className={styles.section} aria-labelledby="options-title">
        <div className={styles.sectionHead}><h2 id="options-title">이동네와 함께하는 방법</h2><p>사업에 맞는 형태를 선택하고 상담해 보세요.</p></div>
        <div className={styles.offers}>
          {offers.map(offer => <article key={offer.id} id={offer.id} className={styles.offer}>
            <div className={styles.offerLabel}>{offer.english}</div>
            <h3>{offer.title}</h3>
            <p>{offer.description}</p>
            <div className={styles.details}>{offer.details}</div>
            <a href={inquiryHref(offer.topic)} className={styles.link}>{offer.title} 문의 <span aria-hidden="true">↗</span></a>
          </article>)}
        </div>
      </section>

      <section className={styles.audience}>
        <div><h2>뉴욕과 뉴저지,<br/>사업에 맞는 지역으로.</h2><p>리얼터, 융자 전문가, 변호사, 건축·인테리어, 이사 등 지역 비즈니스와의 협업을 환영합니다.</p></div>
        <div className={styles.regionList}><div><small>NEW YORK</small><h3>뉴욕</h3><p>맨해튼 · 퀸즈 · 롱아일랜드 등</p></div><div><small>NEW JERSEY</small><h3>뉴저지</h3><p>버겐카운티 · 허드슨카운티 등</p></div></div>
      </section>

      <section id="contact" className={styles.contact}>
        <div><h2>먼저 이야기 나눠요.</h2><p>업체명, 업종, 활동 지역과 희망하는 광고를 보내주시면 상담을 통해 진행 방법과 조건을 안내해 드립니다.</p></div>
        <div><a className={styles.primary} href={inquiryHref()}>문의 접수하기 <span aria-hidden="true">↗</span></a><a className={styles.email} href={`mailto:${ADVERTISING_EMAIL}`}>{ADVERTISING_EMAIL}</a><p className={styles.note}>문의 내용을 작성하고 접수해주세요.</p></div>
      </section>
    </div>
  )
}
