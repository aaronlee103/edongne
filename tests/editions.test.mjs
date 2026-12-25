import assert from 'node:assert/strict'
import { test } from 'node:test'
import { classifyEdition, articleMatches, questionMatches, editionHref, compactHeadline } from '../src/lib/editions.ts'

test('identifies both English and Korean local names', () => {
  assert.equal(classifyEdition({ title:'Manhattan 계약 동향 — 최신 주택시장' }), 'ny')
  assert.equal(classifyEdition({ title:'포트리 집값 추이' }), 'nj')
  assert.equal(classifyEdition({ title:'Bergen 콘도 시세' }), 'nj')
  assert.equal(classifyEdition({ title:'뉴욕·뉴저지 부동산 전망' }), 'shared')
})
test('explicit community edition overrides title inference', () => {
  assert.equal(classifyEdition({title:'[뉴저지] 맨해튼 통근은 어떤가요?'}), 'nj')
  assert.equal(questionMatches({title:'[뉴저지] 맨해튼 통근은 어떤가요?'}, 'ny'), false)
  assert.equal(questionMatches({title:'지역 없는 질문'}, 'nj'), false)
})
test('preserves access to common articles', () => {
  assert.equal(articleMatches({title:'모기지 금리 읽는 방법'},'ny'), true)
  assert.equal(articleMatches({title:'모기지 금리 읽는 방법'},'nj'), true)
  assert.equal(articleMatches({title:'Queens 부동산'},'nj'), false)
})
test('preserves existing routes and avoids vague headlines', () => {
  assert.equal(editionHref('/board','nj',{cat:'qna'}), '/board?edition=nj&cat=qna')
  assert.equal(editionHref('/board?edition=ny','all'), '/board')
  assert.ok(compactHeadline('12월 19일 주지사가 서명했다 — 뉴욕 임대 계약 변경').includes('뉴욕'))
})
