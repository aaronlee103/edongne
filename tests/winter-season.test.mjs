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
