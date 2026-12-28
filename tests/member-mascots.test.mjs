import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { MASCOTS, mascotFor, mascotType, legacyMascotAnimal } from '../src/lib/member-mascots.ts'

test('eight unique branded avatars have a local asset and stable round-trip storage key',()=>{
  assert.equal(MASCOTS.length,8)
  assert.equal(new Set(MASCOTS.map(m=>m.key)).size,8)
  for(const m of MASCOTS){
    assert.equal(mascotFor(mascotType(m.key)).key,m.key)
    assert(existsSync(new URL('../public'+m.src,import.meta.url)),m.src)
  }
})
test('legacy profiles and untrusted values fall back to original mascot',()=>{
  for(const value of [null,undefined,'animal','dog','mascot:unknown','mascot:https://example.com/x','mascot:../x','https://example.com/avatar']){
    assert.equal(mascotFor(value).src,'/apple-touch-icon.png')
  }
})
test('new mascot keys remain compatible with legacy enum',()=>{
  assert.equal(legacyMascotAnimal('turtle'),'dog')
  assert.equal(legacyMascotAnimal('squirrel'),'dog')
  assert.equal(legacyMascotAnimal('cat'),'cat')
})
