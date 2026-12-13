import { useEffect, useState } from 'react'

const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** 揭晓时数字从 0 滚到目标值；系统开了“减少动态效果”就直接显示 */
export function useCountUp(target: number, run: boolean, ms = 1100): number {
  const [reduced] = useState(prefersReduced)
  const [v, setV] = useState(0)
  useEffect(() => {
    if (!run || reduced) return
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      setV(target * (1 - Math.pow(1 - p, 3)))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, run, ms, reduced])
  return reduced || !run ? target : v
}
