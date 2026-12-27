import test from 'node:test'
import assert from 'node:assert/strict'
import {isAvatarPath,ownsAvatar} from '../src/lib/member-photo.ts'

test('avatar paths are limited to owner folder and generated jpg names',()=>{
  const owner='12345678-1234-1234-1234-123456789abc'
  const file=owner+'/12345678-1234-1234-1234-123456789abc.jpg'
  assert.equal(isAvatarPath(file),true)
  assert.equal(ownsAvatar(file,owner),true)
  assert.equal(ownsAvatar(file,'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),false)
  for(const value of [null,'https://example.com/avatar.jpg','../'+file,owner+'/image.png',file+'?x=1'])assert.equal(isAvatarPath(value),false)
})
