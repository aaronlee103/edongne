import type { Edition } from './editions'

// Virtual promotion category: use an explicit title marker and the existing
// info category, without adding a database enum or affecting automated news.
export const PROMO_MARKER = '[업체홍보]'
const REGION_PREFIX = /^\s*\[(뉴욕|뉴저지)\]\s*/
const PROMO_PREFIX = /^\s*\[업체홍보\]\s*/
export function isPromotion(title: string) {
  return PROMO_PREFIX.test(title.replace(REGION_PREFIX, ''))
}
export function communityPostCategory(post: { title: string; category: string }) {
  return isPromotion(post.title) ? 'promo' : post.category
}
export function communityStoredCategory(category: string) {
  return category === 'promo' ? 'info' : category
}
export function communityTitle(title: string) {
  const clean = title.replace(REGION_PREFIX, '').replace(PROMO_PREFIX, '').trim()
  return clean || title
}
export function communityStoredTitle(title: string, category: string, edition: Edition) {
  const clean = communityTitle(title.trim())
  const region = edition === 'ny' ? '[뉴욕] ' : edition === 'nj' ? '[뉴저지] ' : ''
  return region + (category === 'promo' ? PROMO_MARKER + ' ' : '') + clean
}
export function communityTitleEdition(title: string): Edition {
  const region = title.match(REGION_PREFIX)?.[1]
  return region === '뉴욕' ? 'ny' : region === '뉴저지' ? 'nj' : 'all'
}
