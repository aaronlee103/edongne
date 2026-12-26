import assert from 'node:assert/strict'
import { test } from 'node:test'
import { communityStoredCategory, communityStoredTitle, communityTitle, communityPostCategory, communityTitleEdition, isPromotion } from '../src/lib/community-promotion.ts'

test('promotion reuses info database category with an explicit title marker', () => {
  assert.equal(communityStoredCategory('promo'), 'info')
  assert.equal(communityStoredCategory('qna'), 'qna')
  assert.equal(communityStoredTitle('아포스티유 대행', 'promo', 'ny'), '[뉴욕] [업체홍보] 아포스티유 대행')
  assert.equal(communityPostCategory({category:'info',title:'[뉴욕] [업체홍보] 아포스티유 대행'}), 'promo')
  assert.equal(communityTitle('[뉴저지] [업체홍보] 아포스티유 대행'), '아포스티유 대행')
  assert.equal(communityTitleEdition('[뉴저지] [업체홍보] 아포스티유 대행'), 'nj')
})
test('reclassification can add or strip promotion without changing region', () => {
  const title = '[뉴저지] 아포스티유 안내'
  const promo = communityStoredTitle(title,'promo',communityTitleEdition(title))
  assert.equal(promo,'[뉴저지] [업체홍보] 아포스티유 안내')
  assert.equal(communityStoredTitle(promo,'info',communityTitleEdition(promo)),title)
  assert.equal(isPromotion('일반 정보 글 중 [업체홍보] 언급'),false)
})
