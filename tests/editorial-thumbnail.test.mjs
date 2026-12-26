import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import { editorialThumbnail, HOMECARE_THUMBNAILS } from '../src/lib/editorial-thumbnail.ts'

test('all 39 archive entries have distinct optimized illustration assets', () => {
  const entries = Object.values(HOMECARE_THUMBNAILS)
  assert.equal(entries.length, 39)
  assert.equal(new Set(entries.map(entry => entry[1])).size, 39)
  for (const [, name] of entries) {
    const path = new URL(`../public/homecare/${name}.webp`, import.meta.url)
    assert.ok(existsSync(path), name)
    assert.ok(statSync(path).size < 180_000, name)
  }
})
test('archive changes only the exact old thumbnail and preserves new edits', () => {
  const id = 'c8398b83-9b02-4083-ab64-657479e9d14d'
  const old = 'https://dstnagdnbejumqobgyid.supabase.co/storage/v1/object/public/images/magazine/nyt4_txsuburban_1783075372.jpg'
  assert.equal(editorialThumbnail({id, thumbnail:old}), '/homecare/01-warehouse-shopping.webp')
  assert.equal(editorialThumbnail({id, thumbnail:'https://example.com/new.jpg'}), 'https://example.com/new.jpg')
  assert.equal(editorialThumbnail({id, thumbnail:null}), null)
  assert.equal(editorialThumbnail({id:'new-article', thumbnail:old}), old)
  assert.equal(editorialThumbnail({id:'constructor', thumbnail:old}), old)
})

import { EDITORIAL_ART, fallbackEditorialThumbnail, isLegacyEditorialThumbnail, isLocalEditorialArt } from '../src/lib/editorial-thumbnail.ts'
import { readFileSync } from 'node:fs'

test('all 24 additional illustrations are distinct, optimized 16:9 WebP assets', () => {
  assert.equal(EDITORIAL_ART.length, 24)
  assert.equal(new Set(EDITORIAL_ART).size, 24)
  for (const name of EDITORIAL_ART) {
    const path = new URL(`../public/editorial/${name}.webp`, import.meta.url)
    const file = readFileSync(path)
    assert.equal(file.toString('ascii',0,4), 'RIFF')
    assert.equal(file.toString('ascii',8,12), 'WEBP')
    assert.ok(file.length < 150_000, name)
    assert.equal(isLocalEditorialArt(`/editorial/${name}.webp`), true)
  }
})
test('known old templates get relevant artwork throughout the magazine', () => {
  const legacy='https://dstnagdnbejumqobgyid.supabase.co/storage/v1/object/public/images/magazine/auto_1781036692_construction_nyt.jpg'
  const make=(title,category)=>({id:'archived-article',title,category,thumbnail:legacy,type:'magazine'})
  assert.equal(editorialThumbnail(make('뉴저지 태양광 설치','construction')), '/homecare/11-solar-panels.webp')
  assert.equal(editorialThumbnail(make('부모님 증여 다운페이','finance')), '/editorial/12-down-payment.webp')
  assert.equal(editorialThumbnail(make('뉴욕 세입자 퇴거 통지','legal')), '/editorial/13-renter-notice.webp')
  assert.equal(editorialThumbnail(make('맨해튼 출퇴근 기차','neighborhood')), '/editorial/04-commuter-train.webp')
  assert.equal(editorialThumbnail(make('은퇴 후 55+ 단지','realestate')), '/editorial/18-retirement-neighborhood.webp')
})
test('missing and broken magazine covers have stable artwork, community covers are not modified', () => {
  const post={id:'article-1',title:'집을 구매할 때',category:'realestate',type:'magazine'}
  const next=editorialThumbnail(post)
  assert.ok(isLocalEditorialArt(next))
  assert.equal(next,fallbackEditorialThumbnail(post))
  assert.equal(editorialThumbnail({...post,thumbnail:'/images/placeholder.png'}),next)
  assert.equal(editorialThumbnail({...post,type:'community'}),null)
  assert.equal(editorialThumbnail({...post,type:'notice'}),null)
})
test('current uploaded art and external photos take precedence', () => {
  const source='https://dstnagdnbejumqobgyid.supabase.co/storage/v1/object/public/images/magazine/'
  const post={id:'new-article',title:'신축 주택',category:'realestate',type:'magazine'}
  for (const thumbnail of [source+'gen_123.jpg',source+'bright_123.jpg',source+'a2b30f11.png','https://example.com/nyt4_image.jpg','/homecare/01-warehouse-shopping.webp']) {
    assert.equal(isLegacyEditorialThumbnail(thumbnail),false)
    assert.equal(editorialThumbnail({...post,thumbnail}),thumbnail)
  }
})
