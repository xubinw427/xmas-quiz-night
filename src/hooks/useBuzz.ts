import { useEffect, useRef } from 'react'
import type { Answer } from '../lib/room'
import { sounds } from '../lib/sound'
import { useRoom } from '../store/room'
import { useGame } from '../store/store'
import { useTimer } from '../store/timer'
import type { Team } from '../types'

export type BuzzRound = {
  /** 设置里开着手机抢答 */
  on: boolean
  /** 连上了抢答服务器 */
  live: boolean
  /** 抢到了、还没判的人；checking：他正在手机上看答案自己判 */
  pending: { team: Team; teamIdx: number; name: string; checking: boolean } | null
  /** 这题答错出局的队 */
  out: Team[]
  /** 有人的队都答错了，没人能再抢 */
  allOut: boolean
  /** 倒数完了，已经出题（没开抢答时一直是 true） */
  ready: boolean
  /** 计时到了，停止抢答 */
  timeUp: boolean
  revealed: boolean
  judge: (ok: boolean) => void
}

/** 答错后给其他队留的时间下限（秒）：快到点时才抢、又答错了，别的队不至于没时间再抢 */
const REBUZZ_MIN_SEC = 8
/** 时间到 / 各队都答错后，过这么久自动揭晓 */
const AUTO_REVEAL_MS = 1500

/**
 * 一道题的手机抢答（大屏这边）。counted 之前是出题倒计时（手机显示“准备”），之后开抢；
 * 计时到了停止抢答，揭晓或换题时关掉。
 * 有人抢到：他的队变成作答队、暂停计时、放音效。他先说答案，再在手机上看答案（answer）自己判，
 * 大屏照他判的计分；主持人也可以直接按 Y / N。
 * 判对：给这队加分并揭晓（reveal）；判错：这队本题出局，其他队接着抢，计时继续。
 * 时间到、或者有人的队都答错了：没人能再抢，自动揭晓（没有专职主持人，不用等谁去按）。
 * 判对后撤销（Z）可以重新判；判错撤销只回退分数，这队仍然出局。
 */
export function useBuzzRound(qid: string, revealed: boolean, reveal: () => void, counted: boolean, answer: Answer): BuzzRound {
  const { state, dispatch } = useGame()
  const { room, status, send } = useRoom()
  const timer = useTimer()
  const on = state.settings.buzz
  const epoch = room?.epoch
  const round = on && room?.round?.qid === qid ? room.round : null
  // 大屏刷新后服务器上这题还开着：不用再倒数一遍，直接接着抢
  const ready = !on || counted || !!round?.open
  const timeUp = on && ready && !timer.running && timer.left === 0
  const answerKey = JSON.stringify(answer)

  // epoch 变了说明服务器重启过，重新发一次
  useEffect(() => {
    if (!on) return
    const ans = JSON.parse(answerKey) as Answer
    if (revealed) {
      void send({ type: 'close', qid })
      return
    }
    if (!ready) {
      void send({ type: 'ready', qid, answer: ans })
      return
    }
    if (timeUp) {
      void send({ type: 'close', qid, timeUp: true })
      return
    }
    void send({ type: 'open', qid, answer: ans })
    return () => void send({ type: 'close', qid })
  }, [on, revealed, ready, timeUp, qid, epoch, answerKey, send])

  const w = round?.winner ?? null
  // 判过这个抢到者、而且没被撤销：撤销历史里还有这次判分。带上出题序号，同一题以后重洗再出也不会混
  const tag = w ? `${state.asked}/${qid}/${w.player}` : ''
  const judgedNow = !!w && state.history.some((h) => h.tag === tag)
  const teamIdx = w ? state.teams.findIndex((t) => t.id === w.team) : -1
  const pending =
    w && !judgedNow && teamIdx >= 0
      ? { team: state.teams[teamIdx], teamIdx, name: room?.players.find((p) => p.id === w.player)?.name ?? '', checking: w.checking }
      : null

  // 每出现一个新的抢到者只处理一次
  const winnerKey = w ? `${w.team}/${w.player}` : ''
  const handled = useRef('')
  useEffect(() => {
    if (winnerKey === handled.current) return
    handled.current = winnerKey
    if (!winnerKey || teamIdx < 0) return
    dispatch({ type: 'setActive', team: teamIdx })
    if (state.settings.sound) sounds.buzz()
    if (timer.running) timer.toggle()
  })

  const judge = (ok: boolean) => {
    if (!pending || !w) return
    dispatch({ type: 'judge', team: pending.teamIdx, ok, tag })
    if (ok) {
      reveal()
      return
    }
    void send({ type: 'wrong', qid })
    if (!revealed) timer.resume(REBUZZ_MIN_SEC)
  }

  // 抢到的人在手机上判了：照他判的计分（每个抢到者只算一次）
  const verdictKey = w && w.ok !== null ? winnerKey : ''
  const applied = useRef('')
  useEffect(() => {
    if (!verdictKey || verdictKey === applied.current) return
    applied.current = verdictKey
    if (pending && w?.ok !== null && w?.ok !== undefined) judge(w.ok)
  })

  const out = (round?.out ?? []).map((id) => state.teams.find((t) => t.id === id)).filter((t): t is Team => !!t)
  const withPlayers = state.teams.filter((t) => room?.players.some((p) => p.team === t.id))
  const allOut = withPlayers.length > 0 && withPlayers.every((t) => round?.out.includes(t.id))

  // 没人能再抢了：自动揭晓
  const dead = on && ready && !revealed && !pending && (timeUp || allOut)
  const revealRef = useRef(reveal)
  useEffect(() => {
    revealRef.current = reveal
  })
  useEffect(() => {
    if (!dead) return
    const id = window.setTimeout(() => revealRef.current(), AUTO_REVEAL_MS)
    return () => window.clearTimeout(id)
  }, [dead])

  return { on, live: status === 'live', pending, out, allOut, ready, timeUp, revealed, judge }
}
