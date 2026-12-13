import { useMemo, useState } from 'react'
import { CardRound, type CardQ } from '../components/CardRound'
import { Exhausted } from '../components/Exhausted'
import { GameHeader } from '../components/GameHeader'
import { StartGate } from '../components/StartGate'
import { foods, places, provinceName, provinces } from '../data'
import { useDeck } from '../hooks/useDeck'
import { useAdvance } from '../hooks/useRound'
import type { Food, Place } from '../types'

type Level = 'all' | 0 | 1 | 2 | 'food'
const LEVEL_LABEL = ['省会', '地级市', '县级'] as const
const LEVELS: { key: Level; label: string }[] = [
  { key: 'all', label: '全部地名' },
  { key: 0, label: '省会' },
  { key: 1, label: '地级市' },
  { key: 2, label: '县级' },
  { key: 'food', label: '美食特产' },
]

/** 地名和美食特产统一成卡片题 */
function toQuestion(x: Place | Food): CardQ {
  if ('level' in x) {
    // 兴安、甘南这类跨省同名的地名，答另一个省也算对
    const same = places.filter((p) => p.name === x.name && p.prov !== x.prov)
    return {
      id: x.id,
      name: x.name,
      tag: LEVEL_LABEL[x.level],
      ask: '在哪个省？',
      answer: provinces[x.prov]?.name ?? '',
      full: x.full,
      also: same.length ? `同名的还有${same.map((p) => `${provinces[p.prov]?.name}${p.full}`).join('、')}，答这个也算对` : undefined,
    }
  }
  return {
    id: x.id,
    name: x.name,
    tag: '美食特产',
    ask: '是哪个省的？',
    answer: provinceName(x.prov),
    note: x.note,
    also: x.accept.length ? `答${x.accept.join('、')}也算对` : undefined,
  }
}

export function ProvinceGame() {
  const [level, setLevel] = useState<Level>('all')
  const pool = useMemo<readonly (Place | Food)[]>(
    () => (level === 'food' ? foods : level === 'all' ? places : places.filter((p) => p.level === level)),
    [level],
  )
  const deck = useDeck('province', pool)
  const advance = useAdvance(deck.next)

  return (
    <div className="page">
      <div className="wrap stack-40">
        <GameHeader numeral="III" title="猜省份" />
        <div className="filters">
          <div className="chips" role="radiogroup" aria-label="地名级别">
            {LEVELS.map((l) => (
              <button key={String(l.key)} type="button" role="radio" aria-checked={level === l.key} className={`chip ${level === l.key ? 'chip--on' : ''}`} onClick={() => setLevel(l.key)}>
                {l.label}
              </button>
            ))}
          </div>
          <span className="muted small">这个范围还有 {deck.fresh.toLocaleString('en-US')} 个没出</span>
        </div>
        {deck.current ? (
          <StartGate rule="大屏出一个城市、县，或者一样美食特产，说出它在哪个省。">
            <CardRound key={deck.current.id} q={toQuestion(deck.current)} n={deck.total - deck.fresh} onNext={advance} />
          </StartGate>
        ) : deck.exhausted ? (
          <Exhausted onReshuffle={deck.reshuffle} what={level === 'food' ? '美食' : '地名'} />
        ) : null}
      </div>
    </div>
  )
}
