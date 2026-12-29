import test from 'node:test'
import assert from 'node:assert/strict'
import { isWinterSeason } from '../src/lib/winter-season.ts'

test('snow starts in December and stops in March in New York local time', () => {
  assert.equal(isWinterSeason(new Date('2026-12-01T04:59:59Z')), false)
  assert.equal(isWinterSeason(new Date('2026-12-01T05:00:00Z')), true)
  assert.equal(isWinterSeason(new Date('2026-12-29T13:00:00Z')), true)
  assert.equal(isWinterSeason(new Date('2027-01-15T13:00:00Z')), true)
  assert.equal(isWinterSeason(new Date('2027-03-01T04:59:59Z')), true)
  assert.equal(isWinterSeason(new Date('2027-03-01T05:00:00Z')), false)
  assert.equal(isWinterSeason(new Date('2027-07-01T12:00:00Z')), false)
})

test('winter companion keeps the original mark intact and uses compact original-pose assets', async () => {
  const { readFileSync, statSync } = await import('node:fs')
  const source = readFileSync(new URL('../src/components/layout/WinterBrand.tsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../src/components/layout/winter-brand.css', import.meta.url), 'utf8')
  assert.equal((source.match(/src="\/logo\.svg"/g) || []).length, 1)
  assert.doesNotMatch(source, /winter-brand--moving|winter-brand-mascot/)
  assert.match(source, /winter-companion-stage/)
  for (const pose of ['running', 'sitting']) {
    const file = 'edongne-dog-' + pose + '.webp'
    assert.ok(css.includes('/seasonal/' + file))
    assert.ok(statSync(new URL('../public/seasonal/' + file, import.meta.url)).size < 20000)
  }
  assert.match(css, /prefers-reduced-motion: reduce/)
})
