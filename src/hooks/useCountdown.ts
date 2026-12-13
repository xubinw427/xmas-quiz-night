import { useEffect, useRef, useState } from 'react'

/** 独立的倒计时（背卡用），到点调用 onDone 一次 */
export function useCountdown(seconds: number, onDone: () => void): number {
  const [endAt] = useState(() => Date.now() + seconds * 1000)
  const [now, setNow] = useState(() => Date.now())
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [])
  const left = Math.max(0, Math.ceil((endAt - now) / 1000))
  const fired = useRef(false)
  useEffect(() => {
    if (left === 0 && !fired.current) {
      fired.current = true
      done.current()
    }
  }, [left])
  return left
}
