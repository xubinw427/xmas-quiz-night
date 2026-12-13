import { useCallback, useEffect, useRef, useState } from 'react'
import { sounds } from '../lib/sound'
import { useGame } from '../store/store'
import { useTimer } from '../store/timer'
import type { Team } from '../types'

/**
 * 某次计分还算不算数。计分时 reducer 会把计分前的 teams 原样存进撤销历史，
 * 只要它还在历史里，这次计分就没被撤销。
 */
export function useStillScored(before: readonly Team[] | null): boolean {
  const { state } = useGame()
  return before !== null && state.history.some((h) => h.teams === before)
}

/**
 * 一道题内的判分状态；组件按题目 id 加 key，换题时自动重置。
 * 每题只能判一次；这次判分被撤销后可以重新判。
 */
export function useJudge() {
  const { state, dispatch } = useGame()
  const timer = useTimer()
  const [mark, setMark] = useState<{ ok: boolean; before: Team[] } | null>(null)
  const scored = useStillScored(mark?.before ?? null)
  const judged = mark && scored ? mark.ok : null
  const judge = useCallback(
    (ok: boolean) => {
      if (judged !== null) return
      dispatch({ type: 'judge', team: state.active, ok })
      setMark({ ok, before: state.teams })
      if (timer.running) timer.toggle()
    },
    [judged, dispatch, state.active, state.teams, timer],
  )
  return { judged, judge }
}

/**
 * 出题就开始倒计时（有抢答倒数的话，倒数完才开始），这道题卸载（换题、换页面）时停表。
 * 只开始一次；中途改了计时长度不会把已经揭晓的题重新计时。
 */
export function useAutoTimer(ready = true) {
  const timer = useTimer()
  const ref = useRef(timer)
  useEffect(() => {
    ref.current = timer
  })
  useEffect(() => {
    if (ready) ref.current.start()
  }, [ready])
  useEffect(() => () => ref.current.reset(), [])
}

/** 手机抢答时出题前倒数的秒数 */
export const LEAD_IN_SEC = 3

/**
 * 手机抢答时，每道题先倒数 3 秒再出题、开抢。点“下一题”的人也是玩家，
 * 倒数让他有时间拿起手机、抬头看大屏，和别人同时看到题。返回还剩几秒，0 表示可以出题。
 * 只看挂载时的设置；没开抢答直接返回 0。
 */
export function useLeadIn(): number {
  const { state } = useGame()
  const [endAt] = useState(() => Date.now() + (state.settings.buzz ? LEAD_IN_SEC * 1000 : 0))
  const [now, setNow] = useState(() => Date.now())
  const left = Math.max(0, Math.ceil((endAt - now) / 1000))
  useEffect(() => {
    if (left === 0) return
    const id = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(id)
  }, [left])

  // 每秒滴一声，出题时响一声长的：低头看手机、在聊天的人也知道要出题了
  const sound = state.settings.sound
  const counted = useRef(false)
  useEffect(() => {
    if (!sound) return
    if (left > 0) {
      counted.current = true
      sounds.tick()
    } else if (counted.current) sounds.go()
  }, [left, sound])
  return left
}

/** 刚揭晓的这段时间里空格不算“下一题” */
const SETTLE_MS = 700

/**
 * 揭晓状态。揭晓时停表。空格既是揭晓又是下一题：连按两下、或者手机上判对（自动揭晓）和主持人按空格
 * 撞在一起，答案会一闪而过，所以刚揭晓的一小会儿 settled() 是 false，这时别翻到下一题。
 */
export function useReveal() {
  const timer = useTimer()
  const [revealed, setRevealed] = useState(false)
  const at = useRef(0)
  const reveal = () => {
    if (!revealed) at.current = Date.now()
    setRevealed(true)
    if (timer.running) timer.toggle()
  }
  const settled = () => Date.now() - at.current > SETTLE_MS
  return { revealed, reveal, settled }
}

/**
 * 下一题：抽下一题（计时由新题的 useAutoTimer 重新开始）。
 * passTurn 为 true 且开着自动轮换时换下一队；揭晓前跳过的题传 false，作答队不变。
 * 手机抢答时谁抢到谁答，不轮换。
 */
export function useAdvance(next: () => void) {
  const { state, dispatch } = useGame()
  return useCallback(
    (passTurn: boolean) => {
      if (passTurn && state.settings.autoRotate && !state.settings.buzz) dispatch({ type: 'rotate' })
      next()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    [state.settings.autoRotate, state.settings.buzz, dispatch, next],
  )
}
