import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EMPTY_INQUIRY,validateInquiry} from '../src/lib/inquiries.ts'
const base={...EMPTY_INQUIRY,name:'Test',email:'test@example.com',topic:'other',message:'문의',consent:true}
test('general requests accept an optional telephone number',()=>{
  const result=validateInquiry(base);assert.equal(result.ok,true)
  assert.equal(result.value.phone,'')
})
test('expert requires business information and records publication intent separately',()=>{
  assert.equal(validateInquiry({...base,topic:'business_register'}).ok,false)
  const result=validateInquiry({...base,topic:'business_register',company:'Test business',region:'NJ',specialty:'realtor',publicationConsent:false})
  assert.equal(result.ok,true);assert.match(result.message,/뉴저지/);assert.match(result.message,/공개 금지/)
})
test('blocks invalid, oversized and spam-shaped submissions',()=>{
  for(const invalid of [{consent:false},{email:'broken'},{topic:'arbitrary'},{websiteTrap:'bot'},{message:'x'.repeat(4001)},{message:[]},{topic:'advertising',company:'Test',region:'NY',website:'javascript:alert(1)'}]){
    assert.equal(validateInquiry({...base,...invalid}).ok,false)
  }
})
