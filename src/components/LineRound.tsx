import type { ReactNode } from 'react'
import { useBuzzRound } from '../hooks/useBuzz'
import { useHotkeys } from '../hooks/useHotkeys'
import { useRemote } from '../hooks/useRemote'
import { useAutoTimer, useJudge, useLeadIn, useReveal } from '../hooks/useRound'
import { toRoman } from '../lib/assets'
import { BuzzBanner, BuzzHint, BuzzJudge, HostBar, JudgeButtons, KeyHint, LeadIn } from './GameHeader'
import { TimerRing } from './TimerRing'

/**
 * 接下句：大屏出上句，口答（或手机抢答）下句，揭晓下句和出处。诗词、歌词共用。
 * 不显示下句的字数格子（用户要求不给提示）。
 */
export function LineRound({
  id,
  up,
  down,
  source,
  alt,
  eyebrow,
  n,
  onNext,
}: {
  id: string
  up: string
  down: string
  /** 揭晓时显示的出处 */
  source: ReactNode
  /** 常见的另一种写法，揭晓时提示也算对 */
  alt?: string
  /** 英文眉题，如 VERSE、LYRIC */
  eyebrow: string
  n: number
  onNext: (passTurn: boolean) => void
}) {
  const { revealed, reveal, settled } = useReveal()
  const left = useLeadIn()
  const buzz = useBuzzRound(id, revealed, reveal, left === 0, { text: down, also: alt ? `也算对：${alt}` : undefined })
  const ready = buzz.ready
  useAutoTimer(ready)
  const { judged, judge } = useJudge()
  const next = () => onNext(revealed)
  useHotkeys({
    Space: () => (revealed ? settled() && next() : ready && reveal()),
    ArrowRight: next,
  })
  useRemote(!ready || buzz.pending ? null : revealed ? '下一题' : '都不会，揭晓下句', revealed ? next : reveal, !revealed)

  return (
    <>
      <section className="poem rise">
        <div className="stage__top">
          <span className="eyebrow">
            {eyebrow} {toRoman(n)}
          </span>
          <TimerRing />
        </div>
        {ready ? <p className="poem__line">{up}</p> : <LeadIn left={left} />}
        {!ready ? null : revealed ? (
          <div className="poem__answer" aria-live="polite">
            <p className="poem__line poem__line--down">{down}</p>
            <span className="muted">{source}</span>
            {alt ? <span className="muted">也算对：{alt}</span> : null}
          </div>
        ) : (
          <p className="poem__ask">下一句是？</p>
        )}
      </section>

      <BuzzBanner buzz={buzz} />
      <HostBar hint={buzz.on ? <BuzzHint buzz={buzz} /> : <KeyHint />}>
        {!revealed ? (
          <>
            {buzz.pending ? (
              <BuzzJudge buzz={buzz} />
            ) : (
              <button type="button" className="btn btn-lg" onClick={next}>
                跳过
              </button>
            )}
            <button type="button" className="btn btn-lg btn-gold" onClick={reveal} disabled={!ready}>
              揭晓下句
            </button>
          </>
        ) : (
          <>
            {buzz.on ? <BuzzJudge buzz={buzz} /> : <JudgeButtons judged={judged} onJudge={judge} />}
            <button type="button" className="btn btn-lg btn-gold" onClick={next}>
              下一题 →
            </button>
          </>
        )}
      </HostBar>
    </>
  )
}
