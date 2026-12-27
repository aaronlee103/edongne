import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeUSPhone,phoneRegion,signupPhoneAllowed,NY_AREA_CODES,NJ_AREA_CODES} from '../supabase/functions/_shared/local-phone.ts'
import {isAvatarPath,ownsAvatar} from '../src/lib/member-photo.ts'

test('normalizes US-format numbers only',()=>{
  for(const s of ['2015550123','+1 (201) 555-0123','12015550123'])assert.equal(normalizeUSPhone(s),'+12015550123')
  for(const s of ['+442012345678','201555012','1015550123','2011550123','2015550123 x 1','not a phone'])assert.equal(normalizeUSPhone(s),null)
})
test('region includes every configured NY and NJ area code',()=>{
  for(const code of NY_AREA_CODES)assert.equal(phoneRegion(code+'5550123'),'ny')
  for(const code of NJ_AREA_CODES)assert.equal(phoneRegion(code+'5550123'),'nj')
  assert.equal(phoneRegion('4155550123'),null)
})
test('manual approval never bypasses actual mobile classification',()=>{
  assert.equal(signupPhoneAllowed('2015550123',false,'mobile'),true)
  assert.equal(signupPhoneAllowed('4155550123',false,'mobile'),false)
  assert.equal(signupPhoneAllowed('4155550123',true,'mobile'),true)
  for(const type of ['landline','fixedVoip','nonFixedVoip',null])assert.equal(signupPhoneAllowed('2015550123',true,type),false)
  assert.equal(signupPhoneAllowed('invalid',true,'mobile'),false)
})
test('avatar paths are limited to owner folder and generated jpg names',()=>{
  const owner='12345678-1234-1234-1234-123456789abc'
  const file=owner+'/12345678-1234-1234-1234-123456789abc.jpg'
  assert.equal(isAvatarPath(file),true)
  assert.equal(ownsAvatar(file,owner),true)
  assert.equal(ownsAvatar(file,'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),false)
  for(const value of [null,'https://example.com/avatar.jpg','../'+file,owner+'/image.png',file+'?x=1'])assert.equal(isAvatarPath(value),false)
})
