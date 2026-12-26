import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import { ADVERTISING_EMAIL, advertisingMailto, COMMERCIAL_TOPICS, inquiryHref } from '../src/lib/advertising.ts'

test('each commercial inquiry opens an email to the same address with an identifiable subject', () => {
  assert.equal(ADVERTISING_EMAIL,'info@edongne.com')
  for(const topic of ['광고 상담','매거진 광고','전문가·업체 등록','콘텐츠 제휴',...Object.values(COMMERCIAL_TOPICS)]) {
    const url = new URL(advertisingMailto(topic))
    assert.equal(url.protocol,'mailto:')
    assert.equal(url.pathname,ADVERTISING_EMAIL)
    assert.equal(url.searchParams.get('subject'),'[이동네] '+topic)
    assert.ok(url.searchParams.get('body').includes(topic))
  }
})

test('public advertising entry and business registration no longer show prices or start checkout', () => {
  const pricing=readFileSync(new URL('../src/app/pricing/page.tsx',import.meta.url),'utf8')
  const registration=readFileSync(new URL('../src/app/business-register/page.tsx',import.meta.url),'utf8')
  assert.doesNotMatch(pricing,/\$\d+|\/api\/checkout/)
  assert.doesNotMatch(registration,/\$\d+|\/api\/checkout/)
  assert.match(registration,/redirect\('\/contact\?topic=business_register'\)/)
  assert.match(pricing,/inquiryHref\(offer.topic\)/)
})

test("commercial form links preserve the selected inquiry type",()=>{for(const topic of Object.keys(COMMERCIAL_TOPICS)){assert.equal(inquiryHref(topic),"/contact?topic="+topic)}})
