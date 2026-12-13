import { useBuzzRound } from '../hooks/useBuzz'
import { useHotkeys } from '../hooks/useHotkeys'
import { useRemote } from '../hooks/useRemote'
import { useAutoTimer, useJudge, useLeadIn, useReveal } from '../hooks/useRound'
import { toRoman } from '../lib/assets'
import { BuzzBanner, BuzzHint, BuzzJudge, HostBar, JudgeButtons, KeyHint, LeadIn } from './GameHeader'
import { TimerRing } from './TimerRing'

/** 大字卡片题：猜省份、世界知多少、这字怎么念共用 */
export type CardQ = {
  id: string
  name: string
  /** 题面下面的小字，如品牌的英文名 */
  sub?: string
  tag: string
  ask: string
  answer: string
  /** 揭晓时写在答案前面，如地名全称“兴安盟” */
  full?: string
  /** 揭晓时的补充说明 */
  note?: string
  /** 也算对 / 常见错读之类的提示，揭晓后显示 */
  also?: string
  /** 答案是拼音，用更大的字 */
  pinyin?: boolean
  /** 题面是一句台词，加引号、用小一号的字 */
  quote?: boolean
  /** 题面是一整句问题（常识问答），用小一号的字，不加引号 */
  text?: boolean
}

/** 一道卡片题：大字出题，口答（或手机抢答），揭晓后判对错 */
export function CardRound({ q, n, onNext }: { q: CardQ; n: number; onNext: (passTurn: boolean) => void }) {
  const { revealed, reveal, settled } = useReveal()
  const left = useLeadIn()
  // 发到抢到的人手机上核对用：说明（比如“顺序不限，说全才算”）也带上，他判的时候要看
  const answer = { text: q.full ? `${q.full} · ${q.answer}` : q.answer, also: [q.also, q.note].filter(Boolean).join('　') || undefined }
  const buzz = useBuzzRound(q.id, revealed, reveal, left === 0, answer)
  const ready = buzz.ready
  useAutoTimer(ready)
  const { judged, judge } = useJudge()
  const next = () => onNext(revealed)

  useHotkeys({
    Space: () => (revealed ? settled() && next() : ready && reveal()),
    ArrowRight: next,
  })
  // 主持人的手机：揭晓后是“下一题”；没人抢到时可以提前揭晓（要点两次）；倒数、有人在答的时候没有按钮
  useRemote(!ready || buzz.pending ? null : revealed ? '下一题' : '都不会，揭晓答案', revealed ? next : reveal, !revealed)

  return (
    <>
      <section className="place rise">
        <div className="place__card">
          <div className="place__top">
            <span className="eyebrow">NO. {toRoman(n)}</span>
            <span className="tag">{q.tag}</span>
            <span className="place__timer">
              <TimerRing size={64} />
            </span>
          </div>
          {ready ? (
            <>
              <h2 className={`place__name ${q.quote || q.text ? 'place__name--quote' : q.name.length > 4 ? 'place__name--long' : ''}`}>
                {q.quote ? `“${q.name}”` : q.name}
              </h2>
              {q.sub ? <p className="place__sub">{q.sub}</p> : null}
              {q.ask ? <p className="place__ask">{q.ask}</p> : null}
            </>
          ) : (
            <LeadIn left={left} />
          )}
          {revealed ? (
            <>
              <p className={`place__answer ${q.pinyin ? 'place__answer--pinyin' : ''}`} aria-live="polite">
                {q.full ? `${q.full} · ` : ''}
                <span className="gold">{q.answer}</span>
              </p>
              {q.note ? <p className="place__note">{q.note}</p> : null}
              {q.also ? <p className="muted">{q.also}</p> : null}
            </>
          ) : null}
        </div>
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
              揭晓答案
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
