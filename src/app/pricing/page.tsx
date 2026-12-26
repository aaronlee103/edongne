import type { Metadata } from 'next'
import Image from 'next/image'
import { ADVERTISING_EMAIL, advertisingMailto } from '@/lib/advertising'
import styles from './pricing.module.css'

export const metadata: Metadata = {
  title: '광고 문의',
  description: '뉴욕·뉴저지 부동산 매거진 이동네에서 지역 광고, 전문가 프로필 및 콘텐츠 제휴를 상담하세요.',
  alternates: { canonical: '/pricing' },
}

const offers = [
  {
    id: 'magazine', title: '매거진 광고', english: 'MAGAZINE', topic: '매거진 광고',
    description: '집을 찾고 지역 정보를 읽는 독자에게 브랜드를 소개하세요.',
    details: '홈·카테고리 배너 / 기사 내 광고',
  },
  {
    id: 'business-profile', title: '전문가 프로필', english: 'LOCAL EXPERTS', topic: '전문가·업체 등록',
    description: '지역, 전문 분야, 포트폴리오와 연락처를 한곳에서 소개하세요.',
    details: '업체 등록 / 지역별 전문가 페이지',
  },
  {
    id: 'partnership', title: '콘텐츠 협업', english: 'PARTNERSHIPS', topic: '콘텐츠 제휴',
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
          <a className={styles.primary} href={advertisingMailto()}>광고 상담하기 <span aria-hidden="true">↗</span></a>
          <a className={styles.email} href={advertisingMailto()}>{ADVERTISING_EMAIL}</a>
        </div>
        <div className={styles.visual}>
          <div className={styles.mock} aria-hidden="true">
            <div className={styles.mockHeader}><Image src="/logo.svg" width={82} height={36} alt="" /><span>뉴욕&nbsp; · &nbsp;뉴저지</span></div>
            <div className={styles.mockNav}><span>동네 탐색</span><span>부동산</span><span>전문가 찾기</span></div>
            <div className={styles.mockBody}>
              <div className={styles.mockMain}>
                <div className={styles.mockBanner}>매거진 광고</div>
                <div className={styles.mockStory}>
                  <div className={styles.mockPhoto}><div className={styles.houseOne} /><div className={styles.houseTwo} /><div className={styles.houseThree} /></div>
                  <div className={styles.mockLines}><b>우리 동네 부동산</b><i/><i/></div>
                </div>
                <div className={styles.mockCards}><div/><div/><div/></div>
              </div>
              <div className={styles.mockSide}><div className={styles.mockProfile}><span>전문가 프로필</span><div className={styles.avatar}/><i/><i/></div><div className={styles.mockAd}>지역 광고</div></div>
            </div>
          </div>
          <p className={styles.mockCaption}>매거진 광고 및 전문가 소개 지면 예시</p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="options-title">
        <div className={styles.sectionHead}><h2 id="options-title">이동네와 함께하는 방법</h2><p>사업에 맞는 형태를 선택하고 상담해 보세요.</p></div>
        <div className={styles.offers}>
          {offers.map(offer => <article key={offer.id} id={offer.id} className={styles.offer}>
            <div className={styles.offerLabel}>{offer.english}</div>
            <h3>{offer.title}</h3>
            <p>{offer.description}</p>
            <div className={styles.details}>{offer.details}</div>
            <a href={advertisingMailto(offer.topic)} className={styles.link}>{offer.title} 문의 <span aria-hidden="true">↗</span></a>
          </article>)}
        </div>
      </section>

      <section className={styles.audience}>
        <div><h2>뉴욕과 뉴저지,<br/>사업에 맞는 지역으로.</h2><p>리얼터, 융자 전문가, 변호사, 건축·인테리어, 이사 등 지역 비즈니스와의 협업을 환영합니다.</p></div>
        <div className={styles.regionList}><div><small>NEW YORK</small><h3>뉴욕</h3><p>맨해튼 · 퀸즈 · 롱아일랜드 등</p></div><div><small>NEW JERSEY</small><h3>뉴저지</h3><p>버겐카운티 · 허드슨카운티 등</p></div></div>
      </section>

      <section id="contact" className={styles.contact}>
        <div><h2>먼저 이야기 나눠요.</h2><p>업체명, 업종, 활동 지역과 희망하는 광고를 보내주시면 상담을 통해 진행 방법과 조건을 안내해 드립니다.</p></div>
        <div><a className={styles.primary} href={advertisingMailto()}>이메일로 문의하기 <span aria-hidden="true">↗</span></a><a className={styles.email} href={advertisingMailto()}>{ADVERTISING_EMAIL}</a><p className={styles.note}>버튼을 누르면 이메일 작성 화면이 열립니다.</p></div>
      </section>
    </div>
  )
}
