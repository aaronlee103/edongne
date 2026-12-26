// Archived home-care illustrations, matched to both article ID and the original
// storage filename. The database and article bodies are left intact. Replacing
// or clearing a thumbnail in the editor takes precedence over this archive.
const sourceRoot = 'https://dstnagdnbejumqobgyid.supabase.co/storage/v1/object/public/images/magazine/'
const originalFiles = {
  suburban: 'nyt4_txsuburban_1783075372.jpg',
  adu: 'auto_1781036692_construction_nyt.jpg',
  mortgagePng: 'nyt7_mortgage_1783023596.png',
  suburbanPng: 'nyt4_txsuburban_1783022672.png',
  familyPng: 'nyt8_family_1783023844.png',
  family: 'nyt8_family_1783075373.jpg',
  mortgage: 'nyt7_mortgage_1783075373.jpg',
} as const

export const HOMECARE_THUMBNAILS = {
  'c8398b83-9b02-4083-ab64-657479e9d14d': ['suburban', '01-warehouse-shopping'],
  '340b2c61-e394-4692-9acc-744282029501': ['adu', '02-backyard-adu'],
  '150e61e6-4892-418c-a833-12490435562a': ['mortgagePng', '03-remodel-value'],
  'e7982bfe-35f1-45ac-86c5-026ef4f8b567': ['suburbanPng', '04-before-moving'],
  '0e7e36fb-c6a4-4cff-9253-5c212df8c9d2': ['mortgagePng', '05-renovation-budget'],
  '0c54a6bd-061c-4814-bc0e-594a69f5afeb': ['familyPng', '06-nj-moving'],
  'f6ed9843-fbed-492a-931a-196a2504e1f3': ['mortgagePng', '07-renovation-priorities'],
  '424a6aaf-671f-4fa8-9bea-133a22aa2b9d': ['familyPng', '08-window-replacement'],
  '5a76ac1f-8b57-4387-8624-8653682da867': ['suburban', '09-first-month'],
  '99a0e6a4-823f-48aa-aaa1-59f1feb6946e': ['suburbanPng', '10-may-lawn'],
  '6f0be12e-8bb8-4635-8a74-7c6c22a84a73': ['family', '11-solar-panels'],
  '43d7da60-eaa3-4650-aef7-576a608f41ea': ['family', '12-air-quality'],
  'c0ff39c0-b013-473c-a546-861e69358557': ['family', '13-roof-replacement'],
  '50ec43dd-5471-4f73-97b2-339b49f2f1e3': ['mortgage', '14-kitchen-remodel'],
  '3f989fdc-eccf-4d48-9fc3-8f85b667df4e': ['suburban', '15-summer-electricity'],
  'df8e679d-bd0b-41c2-8df8-96ce6b991a73': ['family', '16-home-inspection'],
  '61cee75c-ce45-4367-9eb5-e808e64b6e04': ['suburban', '17-moving-guide'],
  '57a9b562-dc9c-45dd-8541-71260b6bfeb7': ['mortgage', '18-interior-projects'],
  '89aca900-a6f0-499f-8e54-0b7ecb04bd5d': ['family', '19-moving-checklist'],
  '13a411a6-a73f-4389-84ae-dd10249e5808': ['mortgage', '20-remodel-investment'],
  'cbb270c1-2076-4cc3-9519-50e723d2ac46': ['family', '21-moving-registration'],
  '04cf6e45-0d71-4744-a528-1ab2c988fe8f': ['suburban', '22-utility-savings'],
  'b96d711a-ebb7-4cad-9465-734e3fdfde7c': ['suburban', '23-drinking-water'],
  '7723e2e5-578a-4c41-baaf-baaa8d670918': ['family', '24-home-insurance'],
  'b084be25-6c32-43aa-97c9-03331f41a748': ['suburban', '25-summer-pests'],
  'b9196d10-b756-4645-b3f7-d04a5c7aaf25': ['suburban', '26-budget-decor'],
  'a1c3e872-cf1e-4208-ae7e-0731ba52542c': ['family', '27-home-internet'],
  'd4d6a5c4-db80-466e-a0da-98251bad3202': ['family', '28-recycling'],
  'a0805d7e-0502-4c5c-83a0-0e701e94436a': ['family', '29-apartment-soundproofing'],
  '24c5dbbf-49b1-4193-9e22-29ff90fb410a': ['family', '30-garden-calendar'],
  '104f141a-3c10-4902-a310-7a992411a15a': ['family', '31-rental-checklist'],
  '6e6727e0-f3bb-4b66-9d5a-47294b6d9be6': ['family', '32-lawn-products'],
  'ff24209b-b265-44d2-be03-891aefdba60d': ['family', '33-air-conditioning'],
  '8dde9c64-6828-4ace-9516-92ab7df7ce04': ['mortgage', '34-basement-remodel'],
  '570eee0a-b47e-4802-9e14-db0659fab7c4': ['family', '35-spring-lawn'],
  'a8537adb-e9d9-4976-b3da-2ffeae511243': ['family', '36-smart-home'],
  '390460dc-5eac-48bb-98c7-b4dfafd1d262': ['family', '37-home-upgrades'],
  '31bc2f2f-dfb7-4266-97f3-06c8d9132412': ['family', '38-bathroom-remodel'],
  'dcf44190-16cf-4477-a742-cd8a2e2486ef': ['mortgage', '39-energy-efficiency'],
} as const satisfies Record<string, readonly [keyof typeof originalFiles, string]>

// Topic-matched editorial artwork for the remaining archive. Only replace
// known legacy templates or absent covers; keep new artwork and photos intact.
export const EDITORIAL_ART = [
  '01-ny-brownstones','02-nj-suburbs','03-waterfront-condos','04-commuter-train',
  '05-home-tour','06-house-comparison','07-home-inspection','08-closing-keys',
  '09-mortgage-statement','10-lender-consultation','11-household-budget','12-down-payment',
  '13-renter-notice','14-property-tax','15-attorney-documents','16-lease-agreement',
  '17-family-park','18-retirement-neighborhood','19-moving-day','20-main-street',
  '21-home-purchase-plan','22-new-construction','23-condo-documents','24-renovation-budget',
] as const

export type EditorialPost = {
  id: string; thumbnail?: string | null; title?: string | null;
  category?: string | null; type?: string | null
}

const art = (index: number) => `/editorial/${EDITORIAL_ART[index-1]}.webp`
const care = (name: string) => `/homecare/${name}.webp`
function stableChoice(id: string, options: string[]) {
  let hash=2166136261
  for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619)
  return options[(hash>>>0)%options.length]
}
function isMagazine(post:EditorialPost) {
  // Public magazine queries omit the type column, but always include title/category.
  return post.type === 'magazine' || (post.type == null && !!post.title && !!post.category)
}
export function isLegacyEditorialThumbnail(value?: string | null) {
  if(!value?.trim())return true
  // Only recognise legacy filenames inside the magazine's own storage,
  // never infer that an outside photo or a newly uploaded illustration is old.
  let url:URL, base:URL
  try{url=new URL(value);base=new URL(sourceRoot)}catch{
    return /^\/(?:images\/)?(?:placeholder|no-image|default-thumbnail)\.(?:jpg|jpeg|png|webp|svg)$/i.test(value)
  }
  if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return false
  const filename=url.pathname.slice(base.pathname.length)
  return /^(?:nyt\d*[_-]|auto_\d+_.*(?:nyt|sepia|dark)[_.-]|(?:placeholder|default|no[-_]image)(?:[_.-]|$))/i.test(filename)
}
export function fallbackEditorialThumbnail(post: EditorialPost): string {
  const text=(post.title||'').split(/\s+[—–]\s+/)[0].toLowerCase()
  // The title's main subject is more useful than mortgage figures or location
  // comparisons mentioned deep in a very long subtitle.
  const has=(r:RegExp)=>r.test(text)
  const category=post.category||''
  const pick=(...choices:string[])=>stableChoice(post.id,choices)
  if(['construction','homecare','living'].includes(category)){
    if(has(/지붕|roof/))return care('13-roof-replacement')
    if(has(/창문|윈도우|window/))return care('08-window-replacement')
    if(has(/태양광|solar/))return care('11-solar-panels')
    if(has(/에어컨|냉방|hvac|a\/c|air conditioning/))return care('33-air-conditioning')
    if(has(/공기질|알레르기|air quality/))return care('12-air-quality')
    if(has(/잔디|정원|lawn|garden/))return pick(care('10-may-lawn'),care('30-garden-calendar'),care('35-spring-lawn'))
    if(has(/지하실|basement/))return care('34-basement-remodel')
    if(has(/주방|키친|kitchen/))return care('14-kitchen-remodel')
    if(has(/욕실|bathroom/))return care('38-bathroom-remodel')
    if(has(/이사|정착|moving|move-in/))return pick(art(19),care('17-moving-guide'),care('19-moving-checklist'))
    if(has(/보험|insurance/))return care('24-home-insurance')
    if(has(/전기|유틸리티|에너지|utility|energy/))return pick(care('15-summer-electricity'),care('22-utility-savings'),care('39-energy-efficiency'))
    if(has(/수도|식수|water/))return care('23-drinking-water')
    if(has(/해충|벌레|pest/))return care('25-summer-pests')
    if(has(/인터넷|internet/))return care('27-home-internet')
    if(has(/쓰레기|재활용|recycling/))return care('28-recycling')
    if(has(/소음|방음|soundproof/))return care('29-apartment-soundproofing')
    if(has(/스마트홈|smart home/))return care('36-smart-home')
    if(has(/코스트코|샘스|costco|warehouse|bj.s/))return care('01-warehouse-shopping')
    if(has(/부속주거|adu/))return care('02-backyard-adu')
    if(has(/인스펙션|inspection/))return pick(art(7),care('16-home-inspection'))
    if(has(/리모델링|리노베이션|인테리어|공사|renovation|remodel/))return pick(art(24),care('03-remodel-value'),care('05-renovation-budget'),care('18-interior-projects'))
    if(category==='construction')return pick(art(22),art(24),care('37-home-upgrades'))
    if(has(/기차|버스|출퇴근|교통|transit|train|commut/))return art(4)
    return pick(art(17),art(19),art(20),art(21),care('26-budget-decor'))
  }
  if(category==='legal'){
    if(has(/재산세|세금|세액|property tax|tax/))return art(14)
    if(has(/퇴거|통지|세입자|렌트|임대|eviction|tenant|rent|lease|landlord/))return has(/통지|퇴거|notice|eviction/)?art(13):art(16)
    if(has(/계약|클로징|closing/))return pick(art(15),art(8))
    return pick(art(13),art(14),art(15),art(16))
  }
  if(category==='finance'){
    if(has(/다운페이|증여|gift|down payment/))return art(12)
    if(has(/예산|소득|상환|저축|budget|income|escrow|에스크로/))return art(11)
    if(has(/콘도|코압|코옵|condo|co-op|coop/))return art(23)
    return pick(art(9),art(10),art(11))
  }
  if(['neighborhood','topic','info'].includes(category)){
    if(has(/기차|버스|출퇴근|교통|transit|train|commut|통근/))return art(4)
    if(has(/공원|나들이|주말|아이|family|park/))return art(17)
    if(has(/맨해튼|맨하탄|브루클린|퀸즈|플러싱|뉴욕|manhattan|brooklyn|queens|nyc/))return pick(art(1),art(3),art(20))
    if(has(/뉴저지|버겐|bergen|nj|fort lee|포트리/))return pick(art(2),art(17),art(20))
    return pick(art(1),art(2),art(4),art(17),art(20))
  }
  // Market stories & editorials: emphasise the subject, not the numbers.
  if(has(/55\+|시니어|은퇴|retire|active adult/))return art(18)
  if(has(/신축|새집|건설|분양|빌더|new construction|builder/))return art(22)
  if(has(/콘도|코압|코옵|condo|co-op|coop/))return pick(art(3),art(23))
  if(has(/인스펙션|inspection/))return art(7)
  if(has(/재산세|세금|property tax/))return art(14)
  if(has(/렌트|임대|임차|세입자|tenant|lease|rent/))return pick(art(13),art(16))
  if(has(/다운페이|증여|gift|down payment/))return art(12)
  if(has(/모기지|융자|금리|에스크로|mortgage|loan|escrow/))return pick(art(9),art(10),art(11))
  if(has(/클로징|매도|계약|closing|seller/))return pick(art(5),art(8),art(15))
  if(has(/맨해튼|맨하탄|브루클린|퀸즈|manhattan|brooklyn|queens/))return pick(art(1),art(3),art(5))
  if(has(/단독주택|학군|롱아일랜드|버겐|뉴저지|bergen|long island/))return pick(art(2),art(6),art(5))
  return pick(art(5),art(6),art(8),art(21),art(24))
}

export function editorialThumbnail(post?: EditorialPost | null): string | null {
  if (!post) return null
  // The exact per-article assignments from the home-care refresh win.
  const entry = Object.prototype.hasOwnProperty.call(HOMECARE_THUMBNAILS,post.id)
    ? HOMECARE_THUMBNAILS[post.id as keyof typeof HOMECARE_THUMBNAILS] : undefined
  if(post.type!=null&&post.type!=='magazine')return post.thumbnail||null
  if(entry && post.thumbnail === sourceRoot + originalFiles[entry[0]])
    return `/homecare/${entry[1]}.webp`
  if(isMagazine(post)&&isLegacyEditorialThumbnail(post.thumbnail))
    return fallbackEditorialThumbnail(post)
  return post.thumbnail||null
}
export function isLocalEditorialArt(src?:string|null) {
  return !!src&&/^\/(?:homecare|editorial)\/[a-z0-9-]+\.webp$/.test(src)
}
