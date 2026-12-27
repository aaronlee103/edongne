'use client'

import Link from 'next/link'
import SocialFollow from './SocialFollow'
import { useState } from 'react'
import { createClient } from '@/lib/supabase-client'
import { useRegion } from '@/context/RegionContext'

export default function Footer() {
  const { region } = useRegion()
  const [email, setEmail] = useState('')
  const [subMsg, setSubMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubscribe(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim() || submitting) return
    setSubmitting(true)
    setSubMsg('')
    try {
      const supabase = createClient()
      const { error } = await supabase.from('newsletter').insert({ email: email.trim() })
      if (error) {
        if (error.code === '23505') setSubMsg('이미 구독 중입니다!')
        else setSubMsg('오류가 발생했습니다.')
      } else {
        setSubMsg('구독 완료!')
        setEmail('')
      }
    } catch {
      setSubMsg('오류가 발생했습니다.')
    }
    setSubmitting(false)
    setTimeout(() => setSubMsg(''), 3000)
  }

  return (
    <footer className="site-footer border-t border-border mt-12">
      <div className="mag-wrap footer-social"><SocialFollow variant="footer"/></div>
      {/* 뉴스레터 */}
      <div id="newsletter" className="footer-newsletter border-b border-border">
        <div className="mag-wrap footer-newsletter-inner">
          <div className="footer-newsletter-copy"><h3 className="font-bold text-lg mb-1">이동네 뉴스레터</h3>
          <p className="text-sm text-muted mb-4">뉴욕·뉴저지 부동산과 동네 정보를 이메일로 받아보세요.</p></div>
          <form onSubmit={handleSubscribe} className="footer-subscribe flex items-center justify-center gap-2">
            <input
              type="email"
              aria-label="뉴스레터 이메일 주소"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="이메일 주소"
              required
              className="min-w-0 flex-1 px-4 py-2 border border-border rounded text-sm focus:outline-none focus:border-black"
            />
            <button
              type="submit"
              disabled={submitting}
              className="bg-black text-white text-sm px-5 py-2 rounded hover:bg-gray-800 transition-colors disabled:opacity-50 shrink-0"
            >
              {submitting ? '...' : '구독'}
            </button>
          </form>
          {subMsg && <p className={`text-xs mt-2 ${subMsg.includes('완료') ? 'text-green-600' : 'text-red-500'}`}>{subMsg}</p>}
        </div>
      </div>

      <div className="mag-wrap footer-links">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-sm footer-columns">
          <div>
            <h4 className="font-semibold mb-3">이동네</h4>
            <p className="text-muted leading-relaxed">
              {region.subtitle}<br />
              부동산 · 건축 · 법률 · 융자
            </p>
            <p className="text-muted mt-2 text-xs">
              <a href="mailto:info@edongne.com" className="hover:text-primary">info@edongne.com</a>
            </p>
          </div>
          <div>
            <h4 className="font-semibold mb-3">부동산 가이드</h4>
            <ul className="space-y-1.5 text-muted">
              <li><Link href="/realestate/nj" className="hover:text-primary">뉴저지 부동산 가이드</Link></li>
              <li><Link href="/realestate/ny" className="hover:text-primary">뉴욕 부동산 가이드</Link></li>
              <li><Link href="/board" className="hover:text-primary">커뮤니티</Link></li>
              <li><Link href="/board?cat=qna" className="hover:text-primary">질문답변</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold mb-3">업체 찾기</h4>
            <ul className="space-y-1.5 text-muted">
              <li><Link href="/realtors" className="hover:text-primary">부동산</Link></li>
              <li><Link href="/builders" className="hover:text-primary">건축/인테리어</Link></li>
              <li><Link href="/lawyers" className="hover:text-primary">변호사</Link></li>
              <li><Link href="/mortgage" className="hover:text-primary">융자/모기지</Link></li>
              <li><Link href="/movers" className="hover:text-primary">이사</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold mb-3">서비스</h4>
            <ul className="space-y-1.5 text-muted">
              <li><Link href="/business-register" className="hover:text-primary">업체 등록 문의</Link></li>
              <li><Link href="/pricing" className="hover:text-primary">광고 문의</Link></li>
              <li><Link href="/contact" className="hover:text-primary">문의하기</Link></li>
              <li><Link href="/about" className="hover:text-primary">이동네 소개</Link></li>
              <li><Link href="/community-guidelines" className="hover:text-primary">커뮤니티 운영정책</Link></li>
              <li><Link href="/privacy" className="hover:text-primary">개인정보처리방침</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-border text-xs text-muted">
          © {new Date().getFullYear()} 이동네 edongne.com · All rights reserved.
        </div>
      </div>
    </footer>
  )
}
