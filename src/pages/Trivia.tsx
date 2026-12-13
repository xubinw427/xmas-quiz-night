import { useMemo, useState } from 'react'
import { CardRound, type CardQ } from '../components/CardRound'
import { Exhausted } from '../components/Exhausted'
import { GameHeader } from '../components/GameHeader'
import { StartGate } from '../components/StartGate'
import { trivia } from '../data'
import { useDeck } from '../hooks/useDeck'
import { useAdvance } from '../hooks/useRound'
import type { Trivia as Q, TriviaCat } from '../types'

type Cat = 'all' | TriviaCat
const CATS: Cat[] = ['all', '文化', '历史', '地理', '自然', '人体', '数理', '文体', '生活']

function toCard(t: Q): CardQ {
  return {
    id: t.id,
    name: t.q,
    text: true,
    tag: t.cat,
    // 题面本身就是问句
    ask: '',
    answer: t.a,
    note: t.note || undefined,
    also: t.accept.length ? `答${t.accept.join('、')}也算对` : undefined,
  }
}

/** 常识问答：《下一个是谁》里观众最喜欢的“小学生问答”那一类，去掉了选项，只留答案短而唯一的题 */
export function Trivia() {
  const [cat, setCat] = useState<Cat>('all')
  const pool = useMemo(() => (cat === 'all' ? trivia : trivia.filter((t) => t.cat === cat)), [cat])
  const deck = useDeck('trivia', pool)
  const advance = useAdvance(deck.next)

  return (
    <div className="page">
      <div className="wrap stack-40">
        <GameHeader numeral="X" title="常识问答" />
        <div className="filters">
          <div className="chips" role="radiogroup" aria-label="分类">
            {CATS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={cat === c} className={`chip ${cat === c ? 'chip--on' : ''}`} onClick={() => setCat(c)}>
                {c === 'all' ? '全部' : c}
              </button>
            ))}
          </div>
          <span className="muted small">这个范围还有 {deck.fresh} 题没出</span>
        </div>
        {deck.current ? (
          <StartGate rule="好像知道、又不太确定的常识题，直接说答案。">
            <CardRound key={deck.current.id} q={toCard(deck.current)} n={deck.total - deck.fresh} onNext={advance} />
          </StartGate>
        ) : deck.exhausted ? (
          <Exhausted onReshuffle={deck.reshuffle} what="题" />
        ) : null}
      </div>
    </div>
  )
}
