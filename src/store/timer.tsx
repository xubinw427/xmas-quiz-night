import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { sounds } from '../lib/sound'
import { useGame } from './store'

type Timer = {
  total: number
  /** 剩余秒数（向上取整） */
  left: number
  running: boolean
  toggle: () => void
  /** 暂停着就接着走，剩余时间不到 minSec 秒的补到 minSec 秒（时间已经到了也一样） */
  resume: (minSec: number) => void
  /** 从头开始倒计时 */
  start: () => void
  reset: () => void
}

const TimerCtx = createContext<Timer | null>(null)

/** 全局只有一个倒计时：每道题出现时自动开始，题目卸载（换题、换页面）时停表，见 useAutoTimer */
export function TimerProvider({ children }: { children: ReactNode }) {
  const { state } = useGame()
  const total = state.settings.timerSec
  const sound = state.settings.sound
  // 计时中：endAt 是结束时刻；暂停 / 未开始：endAt 为 null，剩余时间在 pausedMs
  const [endAt, setEndAt] = useState<number | null>(null)
  const [pausedMs, setPausedMs] = useState(total * 1000)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (endAt === null) return
    const id = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= endAt) window.clearInterval(id)
    }, 200)
    return () => window.clearInterval(id)
  }, [endAt])

  const msLeft = endAt === null ? pausedMs : Math.max(0, endAt - now)
  const left = Math.ceil(msLeft / 1000)
  const running = endAt !== null && msLeft > 0

  // 最后 3 秒滴答、到点提示音（只放声音，不改状态）
  const prev = useRef(left)
  useEffect(() => {
    const before = prev.current
    prev.current = left
    if (endAt === null || left === before || !sound) return
    if (left > 0 && left <= 3) sounds.tick()
    if (left === 0) sounds.timeUp()
  }, [left, endAt, sound])

  const reset = useCallback(() => {
    setEndAt(null)
    setPausedMs(total * 1000)
  }, [total])

  const start = useCallback(() => {
    const t = Date.now()
    setNow(t)
    setPausedMs(total * 1000)
    setEndAt(t + total * 1000)
  }, [total])

  const toggle = useCallback(() => {
    const t = Date.now()
    if (endAt !== null && endAt > t) {
      setPausedMs(endAt - t)
      setEndAt(null)
      return
    }
    const ms = endAt === null && pausedMs > 0 ? pausedMs : total * 1000
    setNow(t)
    setPausedMs(ms)
    setEndAt(t + ms)
  }, [endAt, pausedMs, total])

  const resume = useCallback(
    (minSec: number) => {
      const t = Date.now()
      if (endAt !== null && endAt > t) return
      const ms = Math.max(endAt === null ? pausedMs : 0, minSec * 1000)
      setNow(t)
      setPausedMs(ms)
      setEndAt(t + ms)
    },
    [endAt, pausedMs],
  )

  // 设置里改了计时长度：没在计时就直接换成新长度
  const [shownTotal, setShownTotal] = useState(total)
  if (shownTotal !== total) {
    setShownTotal(total)
    if (!running) {
      setEndAt(null)
      setPausedMs(total * 1000)
    }
  }

  const value = useMemo(() => ({ total, left, running, toggle, resume, start, reset }), [total, left, running, toggle, resume, start, reset])
  return <TimerCtx.Provider value={value}>{children}</TimerCtx.Provider>
}

export function useTimer(): Timer {
  const ctx = useContext(TimerCtx)
  if (!ctx) throw new Error('useTimer 必须在 TimerProvider 里使用')
  return ctx
}
