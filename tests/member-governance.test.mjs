import assert from 'node:assert/strict'
import {test} from 'node:test'
import {canEditPost,canWriteCategory,memberStatusMessage,isStaff} from '../src/lib/member-governance.ts'
const own={type:'community',user_id:'a'}
const article={type:'magazine',user_id:'a'}
test('only staff may edit editorial posts, owners may edit community posts',()=>{
  assert.equal(canEditPost('user','a',own),true)
  assert.equal(canEditPost('user','b',own),false)
  assert.equal(canEditPost('business','a',article),false)
  assert.equal(canEditPost('user','a',article),false)
  assert.equal(canEditPost('editor','b',article),true)
  assert.equal(canEditPost('super','b',own),true)
  assert.equal(canEditPost('user','a',{...own,moderation_hidden:true}),false)
  assert.equal(canEditPost('super',undefined,article),false)
  assert.equal(isStaff('business'),false)
})
test('post categories follow server capabilities, not profile or local points',()=>{
  const initial={can_post:false,can_trade:false,can_promote:false}
  assert.equal(canWriteCategory(null,'free'),false)
  assert.equal(canWriteCategory(initial,'free'),false)
  const regular={...initial,can_post:true}
  assert.equal(canWriteCategory(regular,'qna'),true)
  assert.equal(canWriteCategory(regular,'housing'),false)
  assert.equal(canWriteCategory(regular,'promo'),false)
  const business={...regular,can_trade:true,can_promote:true}
  assert.equal(canWriteCategory(business,'promo'),true)
  assert.equal(canWriteCategory(business,'buysell'),true)
})
test('blocked and pending states show meaningful explanation',()=>{
  assert.match(memberStatusMessage({blocked:true}),/제한/)
  assert.match(memberStatusMessage({status:'pending'}),/승인 대기/)
  assert.match(memberStatusMessage({status:'approved',can_post:false}),/30일/)
})
