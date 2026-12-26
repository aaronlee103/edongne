export const ADVERTISING_EMAIL = 'info@edongne.com'

export function advertisingMailto(topic = '광고 상담') {
  const subject = '[이동네] ' + topic
  const body = [
    '안녕하세요, 이동네 광고 및 등록 문의드립니다.',
    '',
    '업체명 / 성함:',
    '업종:',
    '활동 지역 (뉴욕 / 뉴저지):',
    '관심 광고 유형: ' + topic,
    '연락처 (선택):',
    '문의 내용:',
    '',
    '감사합니다.',
  ].join('\r\n')
  return `mailto:${ADVERTISING_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export const COMMERCIAL_TOPICS: Record<string, string> = {
  business_register: '전문가·업체 등록',
  plan_upgrade: '광고 및 이용 변경',
  advertising: '광고 상담',
  partnership: '콘텐츠 제휴',
}

/** Commercial entry points use the form, with email remaining a fallback. */
export function inquiryHref(topic='advertising'){
  return '/contact?topic='+encodeURIComponent(topic)
}
