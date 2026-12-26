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

export function editorialThumbnail(post?: { id: string; thumbnail?: string | null } | null): string | null {
  if (!post) return null
  const entry = Object.prototype.hasOwnProperty.call(HOMECARE_THUMBNAILS, post.id)
    ? HOMECARE_THUMBNAILS[post.id as keyof typeof HOMECARE_THUMBNAILS]
    : undefined
  return entry && post.thumbnail === sourceRoot + originalFiles[entry[0]]
    ? `/homecare/${entry[1]}.webp`
    : post.thumbnail || null
}
