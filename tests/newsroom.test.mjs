import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateArticle, parseSchedule, similarity, isPrivateAddress, socialImage, fromNewYorkInput, toNewYorkInput, imageUrls } from '../src/lib/newsroom/rules.ts'
import { allowedClient, allowedRedirect, challenge, parseAuthRequest, redirectTo } from '../src/lib/newsroom/oauth.ts'
import { classifyEdition } from '../src/lib/editions.ts'

const good = { title: '포트리 콘도 재산세가 바뀐다', content: '본문입니다. '.repeat(60), category: 'legal', region: 'NJ', sources: [{ title: 'NJ.gov', url: 'https://www.nj.gov/x' }] }
const code = f => { try { f(); return null } catch (e) { return e.code } }
test('validates articles', () => {
  assert.equal(validateArticle(good, true, true).sources.length, 1)
  assert.equal(code(() => validateArticle({ ...good, title: '가'.repeat(65) }, false, false)), 'INVALID_ARTICLE')
  assert.equal(code(() => validateArticle({ ...good, title: '제목 — 부제목' }, false, false)), 'INVALID_ARTICLE')
  assert.equal(code(() => validateArticle({ ...good, content: '짧음' }, true, true)), 'INVALID_ARTICLE')
  assert.equal(code(() => validateArticle({ ...good, content: '짧음', sources: [] }, false, false)), null)
  assert.equal(code(() => validateArticle({ ...good, category: 'constructor' }, false, false)), 'INVALID_ARTICLE')
  assert.equal(code(() => validateArticle({ ...good, content: good.content + '<script>x</script>' }, false, false)), 'INVALID_ARTICLE')
  assert.equal(code(() => validateArticle({ ...good, sources: [{ title: 'x', url: 'javascript:alert(1)' }] }, false, false)), 'INVALID_ARTICLE')
  assert.equal(code(() => validateArticle({ ...good, sources: [] }, true, true)), 'SOURCES_REQUIRED')
})
test('schedules need a zone and a sane range', () => {
  const now = Date.parse('2027-01-01T00:00:00Z')
  assert.equal(parseSchedule('2027-01-05T08:30:00-05:00', now), '2027-01-05T13:30:00.000Z')
  for (const v of ['2027-01-05T08:30:00', '2026-12-31T00:00:00Z', '2028-01-01T00:00:00Z', 'soon', null]) assert.equal(code(() => parseSchedule(v, now)), 'INVALID_SCHEDULE')
})
test('converts New York wall-clock time in both seasons', () => {
  assert.equal(fromNewYorkInput('2027-01-05T08:30'), '2027-01-05T13:30:00.000Z')
  assert.equal(fromNewYorkInput('2027-07-05T08:30'), '2027-07-05T12:30:00.000Z')
  assert.equal(fromNewYorkInput('2027-03-14T02:30'), null)
  assert.equal(toNewYorkInput('2027-01-05T13:30:00Z'), '2027-01-05T08:30')
})
test('detects near-identical headlines only', () => {
  assert.ok(similarity('뉴저지 재산세 환급 신청 시작', '뉴저지 재산세 환급 신청 시작됐다 — 안내') > 0.8)
  assert.ok(similarity('2026년 11월 Morris County 시세', '2026년 11월 Bergen County 시세') < 0.8)
})
test('refuses private and special addresses', () => {
  for (const ip of ['127.0.0.1', '10.1.1.1', '169.254.169.254', '172.16.0.1', '192.168.0.1', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '64:ff9b::a00:1', '2002:7f00:1::', 'x']) assert.equal(isPrivateAddress(ip), true, ip)
  for (const ip of ['8.8.8.8', '104.18.1.1', '2606:4700::1']) assert.equal(isPrivateAddress(ip), false, ip)
})
test('keeps existing social images and edition rules', () => {
  const b = 'https://x.supabase.co/storage/v1/object/public/images/'
  assert.equal(socialImage(b + 'articles/2027-01/a.webp'), b + 'articles/2027-01/a.jpg')
  assert.equal(socialImage(b + 'magazine/a.jpg'), b + 'magazine/a.jpg')
  assert.equal(classifyEdition({ title: 'Queens 소식', town: '뉴욕·뉴저지' }), 'shared')
  assert.equal(classifyEdition({ title: 'Queens 소식', town: '뉴저지' }), 'nj')
  assert.deepEqual(imageUrls('a ![x](https://a/b.png) [y](https://c)'), ['https://a/b.png'])
})
test('pins OAuth to ChatGPT', () => {
  const r = { response_type: 'code', client_id: 'https://chatgpt.com/oauth/client.json', redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect', state: 's&1', code_challenge: challenge('v'.repeat(43)), code_challenge_method: 'S256', resource: 'https://www.edongne.com/api/mcp' }
  const ok = parseAuthRequest(r, 'https://www.edongne.com'); assert.ok(ok)
  const u = new URL(redirectTo(ok, 'https://www.edongne.com', { code: 'c' })); assert.equal(u.searchParams.get('iss'), 'https://www.edongne.com'); assert.equal(u.searchParams.get('state'), 's&1')
  for (const bad of [{ redirect_uri: 'https://chatgpt.com.evil.com/connector/oauth/x' }, { redirect_uri: 'https://chatgpt.com/connector/oauth/../../x' }, { client_id: 'https://evil.com/oauth/client.json' }, { code_challenge_method: 'plain' }, { resource: 'https://evil.com' }]) assert.equal(parseAuthRequest({ ...r, ...bad }, 'https://www.edongne.com'), null)
  assert.equal(allowedClient('https://chatgpt.com/oauth/abc_1/client.json'), true); assert.equal(allowedRedirect('https://chatgpt.com/connector/oauth/abc_1'), true)
})
