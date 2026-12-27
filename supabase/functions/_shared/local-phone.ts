// Geographic numbering plan codes, including the 2026 NYC 465 overlay.
// A phone prefix is not a proof of residence.
export const NY_AREA_CODES = ['212','315','329','332','347','363','465','516','518','585','607','624','631','646','680','716','718','838','845','914','917','929','934'] as const
export const NJ_AREA_CODES = ['201','551','609','640','732','848','856','862','908','973'] as const
const ny = new Set<string>(NY_AREA_CODES)
const nj = new Set<string>(NJ_AREA_CODES)

export function normalizeUSPhone(input: string): string | null {
  const compact = input.trim().replace(/[\s().-]/g, '')
  const m = compact.match(/^(?:\+?1)?([2-9]\d{2}[2-9]\d{6})$/)
  return m ? '+1' + m[1] : null
}
export function phoneRegion(input: string): 'ny' | 'nj' | null {
  const phone = normalizeUSPhone(input)
  if (!phone) return null
  const npa = phone.slice(2, 5)
  return ny.has(npa) ? 'ny' : nj.has(npa) ? 'nj' : null
}
export function signupPhoneAllowed(phone: string, manualApproval: boolean, lineType: string | null): boolean {
  return !!normalizeUSPhone(phone) && (!!phoneRegion(phone) || manualApproval) && lineType === 'mobile'
}
