import { useMemo, useState } from 'react'
import { CardRound, type CardQ } from '../components/CardRound'
import { Exhausted } from '../components/Exhausted'
import { GameHeader } from '../components/GameHeader'
import { StartGate } from '../components/StartGate'
import { words } from '../data'
import { useDeck } from '../hooks/useDeck'
import { useAdvance } from '../hooks/useRound'
import type { Word, WordTag } from '../types'

type Filter = 'all' | WordTag
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: '常读错', label: '常读错的词' },
  { key: '生僻字', label: '生僻字' },
  { key: '难词', label: '难词' },
  { key: '人名', label: '人名' },
  { key: '姓氏', label: '姓氏' },
  { key: '地名', label: '地名' },
]

function toCard(w: Word): CardQ {
  return {
    id: w.id,
    name: w.word,
    tag: w.tag,
    // 姓氏多半是多音字，问的是作姓时的读音
    ask: w.tag === '姓氏' ? '作姓氏时怎么念？' : '怎么念？',
    answer: w.pinyin,
    pinyin: true,
    note: w.note || undefined,
    also: w.wrong ? `常读错成 ${w.wrong}` : undefined,
  }
}

export function Words() {
  const [filter, setFilter] = useState<Filter>('all')
  const pool = useMemo(() => (filter === 'all' ? words : words.filter((w) => w.tag === filter)), [filter])
  const deck = useDeck('words', pool)
  const advance = useAdvance(deck.next)

  return (
    <div className="page">
      <div className="wrap stack-40">
        <GameHeader numeral="VII" title="这字怎么念" />
        <div className="filters">
          <div className="chips" role="radiogroup" aria-label="范围">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" role="radio" aria-checked={filter === f.key} className={`chip ${filter === f.key ? 'chip--on' : ''}`} onClick={() => setFilter(f.key)}>
                {f.label}
              </button>
            ))}
          </div>
          <span className="muted small">这个范围还有 {deck.fresh} 个没出 · 读音以《现代汉语词典》为准</span>
        </div>
        {deck.current ? (
          <StartGate rule="大屏出一个字或词，念出正确的读音。">
            <CardRound key={deck.current.id} q={toCard(deck.current)} n={deck.total - deck.fresh} onNext={advance} />
          </StartGate>
        ) : deck.exhausted ? (
          <Exhausted onReshuffle={deck.reshuffle} what="词" />
        ) : null}
      </div>
    </div>
  )
}
