export async function api<T = any>(url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const form = init?.body instanceof FormData
  const res = await fetch(url, { method: init?.method || 'GET', cache: 'no-store', ...(init?.body !== undefined && { body: form ? init.body as FormData : JSON.stringify(init.body), ...(!form && { headers: { 'Content-Type': 'application/json' } }) }) })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw Object.assign(new Error(data?.error?.message || (res.status === 413 ? '파일이 너무 큽니다. 4MB 이하 이미지를 사용해 주세요.' : '요청을 처리하지 못했습니다.')), { code: data?.error?.code, details: data?.error?.details, status: res.status })
  return data
}
export async function uploadArticleImage(file: File): Promise<string> {
  const form = new FormData(); form.append('file', file)
  return (await api('/api/v1/images', { method: 'POST', body: form })).image.url
}
export const when = (v?: string | null) => v ? new Date(v).toLocaleString('ko-KR', { timeZone: 'America/New_York', year: '2-digit', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'
