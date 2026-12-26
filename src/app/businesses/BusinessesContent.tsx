'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase-client'
import { inquiryHref } from '@/lib/advertising'
import ServiceHeader from '@/components/layout/ServiceHeader'

const categories = [
  { value: 'all', name: '전체', title: '전문가 찾기', path: '/businesses' },
  { value: 'realtor', name: '부동산', title: '부동산 에이전트', path: '/realtors' },
  { value: 'builder', name: '건축·인테리어', title: '건축·인테리어 전문가', path: '/builders' },
  { value: 'lawyer', name: '변호사', title: '변호사', path: '/lawyers' },
  { value: 'mortgage', name: '주택융자', title: '주택융자 전문가', path: '/mortgage' },
  { value: 'mover', name: '이사', title: '이사 업체', path: '/movers' },
]
const PAGE_SIZE = 18
const regions = [{key:'all',name:'전체'}, {key:'NY',name:'뉴욕'}, {key:'NJ',name:'뉴저지'}]

type Business = {
 id: string; kor_name: string; eng_name?: string; type: string; region: string; area?: string; specialty?: string;
 hero_image?: string; phone1?: string; status?: string; reviews?: {score:number}[]
}

export default function BusinessesContent({initialCategory}: {initialCategory?: string}) {
  const params = useSearchParams()
  const requested = initialCategory || params.get('category') || 'all'
  const category = categories.find(c => c.value === requested) || categories[0]
  const edition = params.get('edition')?.toUpperCase()
  const [region, setRegion] = useState(edition === 'NY' || edition === 'NJ' ? edition : 'all')
  const [area, setArea] = useState('')
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<Business[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    setRegion(edition === 'NY' || edition === 'NJ' ? edition : 'all')
    setArea(''); setPage(1)
  }, [edition, category.value])

  useEffect(() => {
    let live = true
    setLoading(true); setFailed(false); setItems([]); setPage(1)
    async function load() {
      try {
        const supabase = createClient()
        let req = supabase.from('businesses').select('id,kor_name,eng_name,type,region,area,specialty,hero_image,phone1,status,reviews(score)').in('region', ['NY','NJ'])
        if(category.value !== 'all') req = req.eq('type', category.value)
        const {data,error} = await req.order('sort_priority',{ascending:false}).order('created_at',{ascending:false})
        if (!live) return
        if(error) { setFailed(true); return }
        setItems((data || []).filter(b => !b.status || b.status === 'active'))
      } catch { if(live) setFailed(true) }
      finally { if(live) setLoading(false) }
    }
    load()
    return () => {live = false}
  }, [category.value, retry])

  const regional = useMemo(() => items.filter(b => region === 'all' || b.region === region), [items,region])
  const areas = useMemo(() => [...new Set(regional.map(b => b.area).filter((a): a is string => Boolean(a)))].sort(),[regional])
  const filtered = regional.filter(b => (!area || b.area === area) && [b.kor_name,b.eng_name,b.specialty,b.area].some(v => v?.toLowerCase().includes(query.trim().toLowerCase()) || !query.trim()))
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)
  const current = Math.min(page, Math.max(1,totalPages))
  const cards = filtered.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE)
  const regionQuery = region === 'all' ? '' : '?edition=' + region.toLowerCase()

  return <div className="mag-wrap service-page directory-page">
    <ServiceHeader title={category.title} description="뉴욕·뉴저지에서 필요한 지역 전문가를 찾아보세요." category="전문가 찾기"
      action={<a className="service-primary" href={inquiryHref('business_register')}>전문가 등록 문의 ↗</a>}/>
    <nav className="directory-nav" aria-label="전문가 분야">
      {categories.map(c => <Link key={c.value} href={c.path+regionQuery} className={c.value===category.value?'active':''} aria-current={c.value===category.value?'page':undefined}>{c.name}</Link>)}
    </nav>
    <div className="directory-filter">
      <div className="directory-regions" aria-label="지역 선택">{regions.map(r => <button type="button" key={r.key} aria-pressed={region===r.key} onClick={()=>{setRegion(r.key);setArea('');setPage(1)}}>{r.name}</button>)}</div>
      <div className="directory-search">
        <select aria-label="상세 지역" value={area} onChange={e=>{setArea(e.target.value);setPage(1)}}><option value="">모든 동네</option>{areas.map(a=><option key={a}>{a}</option>)}</select>
        <input aria-label="전문가 검색" placeholder="이름, 지역, 전문 분야" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/>
      </div>
    </div>
    {loading ? <p className="service-state" role="status">전문가 정보를 불러오는 중입니다.</p> : failed ?
      <div className="service-state"><h2>정보를 불러오지 못했어요.</h2><p>잠시 후 다시 시도해 주세요.</p><button className="service-outline" onClick={()=>setRetry(n=>n+1)}>다시 시도</button></div>
      : <>
        <p className="directory-count">검색 결과 {filtered.length}개</p>
        {cards.length===0 ? <div className="directory-empty"><div><h2>{items.length===0?'전문가 등록을 기다리고 있어요.':'조건에 맞는 전문가가 없어요.'}</h2><p>{items.length===0?'지역 전문가를 소개할 준비를 하고 있습니다. 궁금한 점은 동네 커뮤니티에도 물어보세요.':'다른 지역이나 검색어로 다시 찾아보세요.'}</p></div><div className="service-actions">{items.length===0?<Link className="service-primary" href={'/board?cat=qna'+(region==='all'?'':'&edition='+region.toLowerCase())}>동네에 질문하기</Link>:<button className="service-primary" onClick={()=>{setRegion('all');setArea('');setQuery('');setPage(1)}}>조건 초기화</button>}<Link className="service-outline" href="/contact?topic=business_register">업체 등록 안내</Link></div></div> :
        <div className="directory-grid">{cards.map(b=>{
          const avg = b.reviews?.length ? (b.reviews.reduce((sum,r)=>sum+r.score,0)/b.reviews.length).toFixed(1):null
          return <Link className="directory-card" href={'/business/'+b.id} key={b.id}>
            {b.hero_image && <div className="directory-image"><Image src={b.hero_image} alt={b.kor_name} fill sizes="(max-width: 640px) 100vw, (max-width: 980px) 50vw, 33vw" className="object-cover"/></div>}
            <div className="directory-card-copy"><small>{b.region==='NY'?'뉴욕':'뉴저지'}{b.area?' · '+b.area:''}{' · '}{categories.find(c=>c.value===b.type)?.name || '전문가'}</small><h2>{b.kor_name}</h2>{b.eng_name&&<p>{b.eng_name}</p>}{b.specialty&&<p className="directory-specialty">{b.specialty}</p>}<div className="directory-card-foot">{avg&&<span>★ {avg} ({b.reviews?.length})</span>}<span>프로필 보기 ↗</span></div></div>
          </Link>
        })}</div>}
        {totalPages>1&&<div className="service-pagination"><button disabled={current<=1} onClick={()=>setPage(current-1)}>이전</button><span>{current} / {totalPages}</span><button disabled={current>=totalPages} onClick={()=>setPage(current+1)}>다음</button></div>}
      </>}
    <aside className="service-callout"><div><h2>당신의 비즈니스를 소개하세요.</h2><p>전문가 등록 신청서를 보내주시면 운영팀이 확인 후 연락드립니다.</p></div><a className="service-primary" href={inquiryHref('business_register')}>등록 상담 ↗</a></aside>
  </div>
}
