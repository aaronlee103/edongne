import type { Metadata } from 'next'
import '../admin/admin.css'
export const metadata: Metadata = { title: '기자 화면', robots: { index: false, follow: false, googleBot: { index: false, follow: false } }, alternates: { canonical: '/newsroom' } }
export default function NewsroomLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin-shell"><div className="admin-workspace"><header className="admin-topbar"><a href="/" className="admin-topbar-left"><img src="/logo.svg" alt="이동네" width="96" height="40" /><strong className="text-sm">기자 화면</strong></a><a href="/" className="admin-topbar-site">사이트 보기</a></header><main className="admin-workspace-main">{children}</main></div></div>
}
