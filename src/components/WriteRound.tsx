import { useEffect, useRef } from 'react'
import { useHotkeys } from '../hooks/useHotkeys'
import { useRemote } from '../hooks/useRemote'
import { useAutoTimer, useReveal } from '../hooks/useRound'
import { toRoman } from '../lib/assets'
import { useRoom } from '../store/room'
import { useGame } from '../store/store'
import type { Dictation } from '../types'
import { HostBar, Kbd } from './GameHeader'
import { TimerRing } from './TimerRing'
import { Strokes } from './WritePad'

const LEVELS = { 1: '提笔忘字', 2: '容易写错', 3: '难字' }

/**
 * 汉字听写：大屏给拼音和释义，各队把词写出来，揭晓正确写法。
 * 开着手机抢答时：各队在手机上手写（揭晓前大屏只显示交没交），揭晓时亮出各队写的字，
 * 各队对照着在手机上自己判，写对的 +1（不影响连对，不轮换）。
 * 没开手机时：各队写在纸上，揭晓后主持人按数字键给写对的队加分。
 */
export function WriteRound({ item, n, onNext }: { item: Dictation; n: number; onNext: () => void }) {
  const { state, dispatch } = useGame()
  const { room, send } = useRoom()
  useAutoTimer()
  const { revealed, reveal, settled } = useReveal()
  const phones = state.settings.buzz
  const qid = item.id
  const chars = [...item.word].length
  const box = phones && room?.write?.qid === qid ? room.write : null
  const epoch = room?.epoch

  // 手机收字：出题就开，揭晓时关并带上正确写法，换题、离开页面时清掉
  useEffect(() => {
    if (!phones) return
    void send(revealed ? { type: 'writeClose', qid, answer: item.word } : { type: 'writeOpen', qid, n: chars, pinyin: item.pinyin, hint: item.hint })
  }, [phones, revealed, qid, chars, item.word, item.pinyin, item.hint, epoch, send])
  useEffect(() => {
    if (phones) return () => void send({ type: 'writeClose', qid, clear: true })
  }, [phones, qid, send])

  // 哪队在手机上判了“写对了”就加一分。每队只加一次：加过的记在撤销历史里（刷新页面也不会重复加），
  // 这次挂载里处理过的记在 done 里（撤销之后不会又自动加回来）
  const done = useRef(new Set<string>())
  useEffect(() => {
    for (const [id, ok] of Object.entries(box?.ok ?? {})) {
      if (!ok || done.current.has(id)) continue
      done.current.add(id)
      const team = state.teams.findIndex((t) => t.id === id)
      const tag = `${state.asked}/${qid}/${id}`
      if (team < 0 || state.history.some((h) => h.tag === tag)) continue
      dispatch({ type: 'award', awards: [{ team, points: 1 }], note: `${state.teams[team].name}写对了 +1`, tag })
    }
  })

  // 有人的队里还没交的
  const waiting = box ? state.teams.filter((t) => !box.pads[t.id] && room?.players.some((p) => p.team === t.id)) : []
  const allIn = !!box && Object.keys(box.pads).length > 0 && waiting.length === 0

  useHotkeys({
    Space: () => (revealed ? settled() && onNext() : reveal()),
    ArrowRight: onNext,
  })
  useRemote(revealed ? '下一题' : '揭晓写法', revealed ? onNext : reveal, !revealed && !allIn)

  return (
    <>
      <section className="dict rise">
        <div className="dict__top">
          <span className="eyebrow">
            {revealed ? 'ANSWER REVEALED' : 'WRITE IT DOWN'} · {toRoman(n)}
          </span>
          <span className="tag">{LEVELS[item.level]}</span>
          <span className="dict__timer">
            <TimerRing size={56} />
          </span>
        </div>
        {revealed ? (
          <h2 className="dict__word" aria-live="polite">
            {item.word}
          </h2>
        ) : null}
        <p className={`dict__pinyin ${revealed ? 'dict__pinyin--small' : ''}`}>{item.pinyin}</p>
        <p className="dict__hint">
          {item.hint}
          {revealed ? null : <span className="muted">　·　{chars} 个字</span>}
          {revealed && item.wrong ? <span className="muted">　·　常错写成“{item.wrong}”</span> : null}
        </p>

        {phones ? (
          <div className="dict__teams">
            {state.teams.map((t) => {
              const pad = box?.pads[t.id]
              const ok = box?.ok[t.id]
              return (
                <div key={t.id} className={`dict-team ${ok === true ? 'dict-team--ok' : ''}`}>
                  <div className="dict-team__head">
                    <span className="guess__team">
                      <span className="dot" style={{ background: t.color }} />
                      {t.name}
                    </span>
                    {revealed ? (
                      <span className={ok === true ? 'gold' : 'muted'}>{ok === true ? '写对了 +1' : ok === false ? '写错了' : pad ? '等他们自己判' : ''}</span>
                    ) : null}
                  </div>
                  {revealed ? (
                    pad ? (
                      <Strokes n={chars} strokes={pad.strokes} row className="dict-team__pad" />
                    ) : (
                      <span className="dict-team__none">没交</span>
                    )
                  ) : (
                    <span className={pad ? 'guess__sent' : 'dict-team__none'}>{pad ? '已交 ✓' : '还没交'}</span>
                  )}
                </div>
              )
            })}
          </div>
        ) : null}
      </section>

      <HostBar
        hint={
          revealed ? (
            phones ? (
              <>
                各队对照着在手机上自己判，写对 +1；按数字键也能直接给分　<Kbd>空格</Kbd> 下一题
              </>
            ) : (
              <>
                写对的队按数字键 <Kbd>1</Kbd>–<Kbd>{state.teams.length}</Kbd> 加分　<Kbd>空格</Kbd> 下一题
              </>
            )
          ) : phones ? (
            <>
              {allIn ? <span className="gold">都交齐了</span> : waiting.length ? `还没交：${waiting.map((t) => t.name).join('、')}` : '各队在手机上手写'}　<Kbd>空格</Kbd> 揭晓
            </>
          ) : (
            <>
              各队写在纸上　<Kbd>空格</Kbd> 揭晓
            </>
          )
        }
      >
        {revealed ? (
          <button type="button" className="btn btn-lg btn-gold" onClick={onNext}>
            下一题 →
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-lg" onClick={onNext}>
              跳过
            </button>
            <button type="button" className="btn btn-lg btn-gold" onClick={reveal}>
              揭晓写法
            </button>
          </>
        )}
      </HostBar>
    </>
  )
}
