import type { Metadata } from 'next'
import ContactForm from './ContactForm'
import { INQUIRY_TOPICS } from '@/lib/inquiries'

export const metadata:Metadata={title:'문의·전문가 등록',description:'이동네 광고, 전문가 등록, 콘텐츠 제휴 및 서비스 문의를 접수하세요.'}
export default function ContactPage({searchParams}:{searchParams:{topic?:string}}){
  const topic=INQUIRY_TOPICS.some(t=>t.value===searchParams.topic)?searchParams.topic!:''
  return <ContactForm key={topic} initialTopic={topic}/>
}
