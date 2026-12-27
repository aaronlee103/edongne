// Public, official brand destinations. Keep the header, footer and structured data aligned.
export const SOCIAL_CHANNELS = [
  { id: 'instagram', name: 'Instagram', href: 'https://www.instagram.com/edongnedotcom/', description: '그림으로 보는 부동산 소식' },
  { id: 'threads', name: 'Threads', href: 'https://www.threads.com/@edongnedotcom', description: '동네 이야기와 새로운 소식' },
  { id: 'youtube', name: 'YouTube', href: 'https://www.youtube.com/channel/UCGAPjC4zqNpZKecodxA_2ZA', description: '영상으로 만나는 이동네' },
  { id: 'facebook', name: 'Facebook', href: 'https://www.facebook.com/profile.php?id=61576790757314', description: '매거진 기사와 지역 정보' },
] as const
export type SocialChannel = typeof SOCIAL_CHANNELS[number]
