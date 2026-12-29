'use client'

import Link from 'next/link'
import { useEffect, useState, type CSSProperties } from 'react'
import { isWinterSeason } from '@/lib/winter-season'
import './winter-brand.css'

const SNOW_PREFERENCE = 'edongne-winter-motion-off'

// Stable positions and timing: no random numbers, timers or animation loop in JS.
// Each flake is a tiny CSS-only shape, limited to the public header.
const flakes = [
  [2, 3, 9, -6, 14], [8, 5, 12, -3, -21], [15, 3, 10, -8, 19],
  [21, 7, 14, -9, 27], [27, 4, 11, -5, -18], [34, 3, 10, -2, 15],
  [40, 6, 13, -9, -22], [46, 4, 11, -7, 21], [53, 5, 12, -4, -16],
  [59, 3, 9, -3, 13], [65, 7, 15, -10, 28], [71, 4, 11, -6, -18],
  [77, 3, 10, -1, 19], [83, 6, 13, -8, -24], [89, 4, 12, -5, 16],
  [95, 5, 12, -9, -19], [12, 3, 11, -4, 12], [92, 3, 10, -6, -15],
] as const

function Snowfall() {
  return <div className="winter-snow" aria-hidden="true">
    {flakes.map(([x, size, duration, delay, drift], i) => (
      <span key={i} className={size >= 6 ? 'winter-flake winter-flake--crystal' : 'winter-flake'} style={{
        '--flake-x': x + '%', '--flake-size': size + 'px',
        '--flake-time': duration + 's', '--flake-delay': delay + 's',
        '--flake-drift': drift + 'px',
      } as CSSProperties}/>
    ))}
  </div>
}

export default function WinterBrand() {
  const [winter, setWinter] = useState(false)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    setWinter(isWinterSeason())
    try { setPaused(localStorage.getItem(SNOW_PREFERENCE) === '1') } catch { /* Optional preference. */ }
  }, [])

  const motionOn = winter && !paused
  function toggleSnow() {
    const next = !paused
    setPaused(next)
    try { localStorage.setItem(SNOW_PREFERENCE, next ? '1' : '0') } catch { /* Keep in-memory preference. */ }
  }

  return <>
    <div className={winter ? 'winter-brand-group winter-brand-group--season' : 'winter-brand-group'}>
      <Link href="/" className="mag-brand">
        <img src="/logo.svg" alt="이동네" width="139" height="58"/>
      </Link>
      {motionOn && <div className="winter-companion-stage" aria-hidden="true">
        <div className="winter-companion-travel">
          <span className="winter-companion-pose winter-companion-run"/>
          <span className="winter-companion-pose winter-companion-sit"/>
        </div>
      </div>}
      {winter && <button type="button" className="winter-motion-toggle" onClick={toggleSnow}
        aria-label={paused ? '겨울 효과 켜기' : '겨울 효과 끄기'} aria-pressed={!paused}
        title={paused ? '겨울 효과 켜기' : '겨울 효과 끄기'}>
        <span aria-hidden="true">❄</span>
      </button>}
    </div>
    {motionOn && <Snowfall/>}
  </>
}
