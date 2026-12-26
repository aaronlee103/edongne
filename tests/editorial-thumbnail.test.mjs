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
