import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: '커뮤니티 운영정책',
  description: '이동네 커뮤니티의 게시글 및 업체홍보 기준, 안전한 이용 방법과 신고 안내입니다.',
  alternates: { canonical: '/community-guidelines' },
}

export default function CommunityGuidelines() {
  return <div className="mag-wrap community-page community-write">
    <nav className="article-breadcrumb"><Link href="/board">커뮤니티</Link><span> / </span><span>운영정책</span></nav>
    <div className="community-page-header"><div><h1>커뮤니티 운영정책</h1><p>뉴욕·뉴저지 이웃들과 믿을 수 있는 정보를 나누기 위한 약속입니다.</p></div></div>
    <div className="article-prose community-policy-prose">
      <h2>1. 자유롭게 나눌 수 있는 정보</h2>
      <p>집 구하기, 이사, 학군, 교통, 동네 생활에 대한 질문과 경험, 지역 소식, 생활에 도움이 되는 정보는 자유롭게 게시할 수 있습니다. 중요한 정보는 출처와 확인 날짜를 함께 적어주세요.</p>
      <h2>2. 전문가와 업체의 참여</h2>
      <p>리얼터, 융자, 변호사, 건축·인테리어, 이사 등 지역 전문가의 정보 제공과 질문에 대한 답변을 환영합니다. 소속 업체와 이해관계를 밝혀 주세요. 정보 제공을 위한 글에 서비스 신청이나 상담을 유도하는 홍보 문구가 주된 내용이라면 업체홍보 게시판을 이용해야 합니다.</p>
      <h2>3. 업체 및 서비스 홍보</h2>
      <p>업체 소개, 유료 서비스, 이벤트, 상담 및 연락처 홍보는 <Link href="/board?cat=promo">업체홍보 게시판</Link>을 이용해 주세요. 게시판 내 일반 홍보 글은 무료로 작성할 수 있으며, 업체명과 서비스 내용 및 공식 문의 방법을 명시해야 합니다. 업체홍보 표시는 이동네의 인증·보증 또는 추천을 의미하지 않습니다.</p>
      <p>매거진 내 광고, 상단 노출 및 스폰서십은 별도의 유료 광고 상품입니다. <Link href="/pricing">광고 상품 안내</Link>에서 확인할 수 있습니다.</p>
      <h2>4. 허용되지 않는 게시글</h2>
      <ul><li>허위 후기, 타인·정부기관·업체 사칭, 사기성 거래 및 불법 서비스</li><li>반복 광고, 도배, 관련 없는 외부 링크 또는 기만적인 클릭 유도</li><li>타인의 개인정보 공개, 혐오·괴롭힘, 차별 또는 명예훼손</li><li>주택 거래·광고에서 법령에 위반되는 차별적 표현이나 부당한 거래 유도</li></ul>
      <h2>5. 안전한 이용과 신고</h2>
      <p>결제나 신분증, 여권, 계좌정보 등을 제공하기 전에 업체의 공식 연락처와 필요한 자격을 독립적으로 확인하세요. 의심스러운 게시글은 상세 화면의 신고 기능을 이용하거나 <Link href="/contact">운영자에게 문의</Link>해 주세요. 신고 사유에는 민감한 개인정보를 기재하지 마세요.</p>
      <h2>6. 운영자의 조치</h2>
      <p>운영자는 게시글을 검토해 분류를 변경하거나, 위반 내용의 수정을 요청하거나, 게시글을 숨기거나 삭제할 수 있습니다. 반복적이거나 중대한 위반은 계정 이용 제한으로 이어질 수 있습니다. 게시글이나 계정 조치에 대한 문의는 <Link href="/contact">문의하기</Link>를 이용해 주세요.</p>
      <p>이동네는 회원과 업체가 작성한 정보나 거래의 정확성, 안전성 또는 서비스를 보증하지 않습니다. <Link href="/privacy">개인정보처리방침</Link>도 함께 확인해 주세요.</p>
    </div>
    <Link href="/board" className="community-outline">커뮤니티로 돌아가기</Link>
  </div>
}
