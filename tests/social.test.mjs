import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SOCIAL_CHANNELS } from '../src/lib/social.ts'

test('official social links are unique, secure and preserve the connected brand accounts', () => {
  assert.equal(new Set(SOCIAL_CHANNELS.map(channel => channel.id)).size, 4)
  const urls = Object.fromEntries(SOCIAL_CHANNELS.map(channel => [channel.id, channel.href]))
  assert.equal(urls.instagram, 'https://www.instagram.com/edongnedotcom/')
  assert.equal(urls.threads, 'https://www.threads.com/@edongnedotcom')
  assert.equal(urls.youtube, 'https://www.youtube.com/channel/UCGAPjC4zqNpZKecodxA_2ZA')
  assert.ok(SOCIAL_CHANNELS.every(channel => new URL(channel.href).protocol === 'https:'))
})
