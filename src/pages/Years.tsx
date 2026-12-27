import { useMemo, useState } from 'react'
import { ChoiceRound } from '../components/ChoiceRound'
import { Exhausted } from '../components/Exhausted'
import { GameHeader } from '../components/GameHeader'
import { StartGate } from '../components/StartGate'
import { years } from '../data'
import { useDeck } from '../hooks/useDeck'
import { useAdvance } from '../hooks/useRound'
import { yearOptions } from '../lib/choices'
import type { YearQ } from '../types'

type Cat = 'all' | YearQ['cat']
const CATS: Cat[] = ['all', '科技', '娱乐', '音乐', '体育', '历史']
const THIS_YEAR = new Date().getFullYear()

/** 哪年发生的：选择题，四个年份里选一个（用户嫌直接写年份太难，改成了选择题） */
export function Years() {
  const [cat, setCat] = useState<Cat>('all')
  const pool = useMemo(() => (cat === 'all' ? years : years.filter((y) => y.cat === cat)), [cat])
  const deck = useDeck('years', pool)
  const advance = useAdvance(deck.next)
  const q = deck.current
  const options = useMemo(() => (q ? yearOptions(q, THIS_YEAR) : []), [q])

  return (
    <div className="page">
      <div className="wrap stack-40">
        <GameHeader numeral="V" title="哪年发生的" />
        <div className="filters">
          <div className="chips" role="radiogroup" aria-label="分类">
            {CATS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={cat === c} className={`chip ${cat === c ? 'chip--on' : ''}`} onClick={() => setCat(c)}>
                {c === 'all' ? '全部' : c}
              </button>
            ))}
          </div>
          <span className="muted small">这个范围还有 {deck.fresh} 题没出 · 各队同时选，不轮换</span>
        </div>
        {q ? (
          <StartGate rule="这件事发生在哪一年？四个年份里选一个，选对的队 +1。" how="choice">
            {/* 各队同时选，不轮换作答队 */}
            <ChoiceRound
              key={q.id}
              qid={q.id}
              brief={q.q}
              title={q.q}
              meta={q.cat}
              note={q.note}
              options={options}
              answer={String(q.year)}
              onNext={() => advance(false)}
            />
          </StartGate>
        ) : deck.exhausted ? (
          <Exhausted onReshuffle={deck.reshuffle} />
        ) : null}
      </div>
    </div>
  )
}
