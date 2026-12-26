import { test } from 'node:test'
import assert from 'node:assert/strict'
import { splitEditorialHeadline, editorialTitleOnSave, editorialTitleError, editorialDeckPreview, renderEditorialBody, stripLeadingThumbnailImage } from '../src/lib/article-presentation.ts'

test('the long Long Island headline keeps every fact across headline and deck', () => {
  const title = '2026년 11월 Long Island 시세 비교 — Nassau $875K(+4.2%)는 첫 호가의 98.5%, Suffolk $730K(+1.4%)는 100.1%, Syosset $1.16M·Levittown $750K·Commack $880K·Ronkonkoma $663K: 모기지 7.15%에서 월 원리금 $1,616~$7,121'
  const { headline, deck } = splitEditorialHeadline(title)
  assert.equal(headline, '2026년 11월 Long Island 시세 비교')
  assert.equal(headline + ' — ' + deck, title)
})
test('short and unsplittable titles remain intact', () => {
  for (const title of ['동네의 새로운 도서관', 'A'.repeat(130)]) assert.deepEqual(splitEditorialHeadline(title), { headline: title, deck: '' })
})
test('dated announcement keeps the specific subject and context', () => {
  const { headline, deck }=splitEditorialHeadline('12월 14일 호컬 주지사가 서명했다 — 뉴욕시 퇴거 통지서 온라인 게시 의무가 도입된다: 세입자가 확인해야 할 내용')
  assert.match(headline, /퇴거 통지서/)
  assert.match(deck, /12월 14일/)
  assert.match(deck, /세입자가 확인/)
})
test('tables, headings, lists, links and figures use valid separate blocks', () => {
  const markdown = '첫 문단 **강조**\n\n## 1. 단독주택\n\n- **중간 가격** $875K\n- 거래량\n\n| 지역 | 가격 |\n| --- | ---: |\n| Nassau | $875K |\n\n### 세금\n\n[자료](https://example.org)\n\n![동네](/image.jpg)'
  const { html, sections }=renderEditorialBody(markdown)
  assert.deepEqual(sections, [{id:'article-section-1',title:'1. 단독주택',level:2},{id:'article-section-2',title:'세금',level:3}])
  assert.match(html, /<h2 id="article-section-1">/)
  assert.match(html, /<ul><li><strong>중간 가격<\/strong> \$875K<\/li><li>거래량<\/li><\/ul>/)
  assert.match(html, /<th scope="col">지역<\/th>/)
  assert.match(html, /<td>Nassau<\/td>/)
  assert.match(html, /href="https:\/\/example.org"/)
  assert.match(html, /<figure><img src="\/image.jpg"/)
  assert.doesNotMatch(html, /<p>\s*<(h2|ul|div|figure)\b/)
})
test('untrusted markup and unsafe URLs are not executable', () => {
  const { html }=renderEditorialBody('<img src=x onerror=alert(1)>\n\n[bad](javascript:alert)\n![bad](//evil.test/a)\n[good](https://example.org/"onclick="evil)')
  assert.match(html, /&lt;img/)
  assert.doesNotMatch(html, /href="javascript:|src="\/\/|<img\b|href="https:\/\/example.org\/"onclick="/)
  assert.match(html, /&quot;onclick=&quot;/)
})
test('duplicated leading thumbnail is removed but different illustrations are retained', () => {
  const content = '![동네](https://example.org/house.jpg?v=1)\n\n본문\n\n![다른 사진](/map.jpg)'
  assert.equal(stripLeadingThumbnailImage(content,'https://example.org/house.jpg?v=2'), '본문\n\n![다른 사진](/map.jpg)')
  assert.equal(stripLeadingThumbnailImage(content,'https://example.org/other.jpg'),content)
})

test('the screenshot headline has a separate short title and complete subtitle',()=>{
  const title='새집은 10.1개월치 쌓였지만 NY·NJ 집값은 다르다 — 12월 23일 발표 신축 판매 56.2만 건, 가격 할인과 클로징 크레딧을 비교하는 법'
  const parts=splitEditorialHeadline(title)
  assert.equal(parts.headline,'새집은 10.1개월치 쌓였지만 NY·NJ 집값은 다르다')
  assert.equal(parts.deck,'12월 23일 발표 신축 판매 56.2만 건, 가격 할인과 클로징 크레딧을 비교하는 법')
  assert.equal(editorialTitleOnSave(parts.headline,parts.deck,title),title)
})
test('historical long data is preserved; new editorial entries have length checks',()=>{
  const original='12월 14일 주지사가 서명했다 — 뉴욕시 퇴거 통지서 온라인 게시 의무: '+ '상세 정보, '.repeat(32)
  const parts=splitEditorialHeadline(original)
  assert.equal(editorialTitleOnSave(parts.headline,parts.deck,original),original)
  assert.equal(editorialTitleError(parts.headline,parts.deck,original),null)
  assert.ok(editorialTitleError('가'.repeat(65),''))
  assert.ok(editorialTitleError('제목','가'.repeat(161)))
  assert.equal(editorialTitleOnSave('짧은 제목','부제목'),'짧은 제목 — 부제목')
  const preview=editorialDeckPreview(parts.deck)
  assert.equal(preview.summary+' '+preview.remainder,parts.deck.trim())
})
