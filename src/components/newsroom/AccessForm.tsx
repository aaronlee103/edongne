'use client'
/** Shared by key issuing and the ChatGPT approval screen. */
export type Access = { reporter_id: string; reporter_name: string; can_publish: boolean; daily_limit: number }
export default function AccessForm({ value, onChange, reporters }: { value: Access; onChange: (v: Access) => void; reporters: { id: string; name: string; active: boolean }[] }) {
  const set = (p: Partial<Access>) => onChange({ ...value, ...p })
  return <>
    <label>기자<select value={value.reporter_id} onChange={e => set({ reporter_id: e.target.value })}><option value="">새 기자 만들기</option>{reporters.filter(r => r.active).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
    {!value.reporter_id && <label>새 기자 이름<input maxLength={40} value={value.reporter_name} onChange={e => set({ reporter_name: e.target.value })} /></label>}
    <label>권한<select value={value.can_publish ? 'publish' : 'draft'} onChange={e => set({ can_publish: e.target.value === 'publish' })}><option value="draft">임시저장만</option><option value="publish">임시저장·예약·공개</option></select></label>
    <label>하루 등록 수<input type="number" min={1} max={50} value={value.daily_limit} onChange={e => set({ daily_limit: Number(e.target.value) })} /></label>
  </>
}
