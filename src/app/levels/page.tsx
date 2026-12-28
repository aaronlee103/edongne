import Link from 'next/link'
import type { Metadata } from 'next'
import { MemberBadge } from '@/components/MemberBadge'
import { MEMBER_LEVELS, POST_POINTS, COMMENT_POINTS } from '@/lib/member-level'
export const metadata:Metadata={title:'동네 레벨 안내',description:'이동네 커뮤니티의 활동 레벨과 포인트 안내'}
export default function LevelsPage(){
  return <main className="mag-wrap member-guide">
    <nav className="member-crumb"><Link href="/board">커뮤니티</Link> / 레벨 안내</nav>
    <header className="member-guide-hero"><div><p>이동네 커뮤니티</p><h1>함께할수록 가까워지는 동네.</h1><p>질문하고, 경험을 나누고, 이웃을 도와주세요. 실제 커뮤니티 활동이 쌓이면 내 동네 레벨도 올라갑니다.</p><Link href="/mypage" className="member-primary">내 레벨 확인하기 →</Link></div><img src="/apple-touch-icon.png" alt="이동네 강아지 캐릭터" width="150" height="150"/></header>
    <section className="member-panel"><h2>포인트는 어떻게 쌓이나요?</h2><div className="member-score-rules"><div><strong>+{POST_POINTS} P</strong><span>공개 커뮤니티 글 작성</span></div><div><strong>+{COMMENT_POINTS} P</strong><span>공개 커뮤니티 글에 댓글·답변 작성</span></div></div><p className="member-note">공개 상태로 남아 있는 활동을 기준으로 계산합니다. 하루 최대 글 5개, 댓글 10개와 글당 추천 최대 10개를 점수로 반영합니다. 운영자는 확인된 위반에 한해 감점할 수 있으며 비추천만으로는 자동 감점하지 않습니다. 업체홍보 글과 그 댓글, 매거진 기사, 삭제·비공개된 글은 제외되며 포인트는 차감될 수 있습니다. 포인트는 현금·혜택·전문가 인증이나 관리 권한이 아닙니다.</p></section>
    <section className="member-panel"><h2>글쓰기 권한</h2><p>가입 승인 후 댓글부터 시작합니다. 가입 30일 이상, 댓글 5개, 20P 이상이면 일반 글쓰기가 가능합니다. 거래·렌트는 100P 이상, 업체홍보는 등록 업체회원만 가능합니다. 기존 회원은 기존 일반 글쓰기 권한을 유지합니다.</p><p>관리자가 확인한 위반으로 점수가 -10P 이하가 되면 24시간, -30P 이하면 7일, -50P 이하면 재심사까지 제한될 수 있어요.</p><Link href="/community-guidelines">운영정책 보기 →</Link></section><section className="member-panel"><h2>동네 레벨 6단계</h2><div className="member-level-list">{MEMBER_LEVELS.map(level=><div key={level.level}><MemberBadge points={level.threshold} withName link={false}/><div><strong>{level.name}</strong><p>{level.description}</p></div><span>{level.threshold.toLocaleString('ko-KR')} P</span></div>)}</div></section>
    <p className="member-note">건강한 커뮤니티를 위해 반복 게시물, 도배와 광고는 운영정책에 따라 관리합니다. <Link href="/community-guidelines">커뮤니티 운영정책 보기</Link></p>
  </main>
}
