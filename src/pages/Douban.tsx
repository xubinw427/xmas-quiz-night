import { useState } from 'react'
import { Exhausted } from '../components/Exhausted'
import { GameHeader } from '../components/GameHeader'
import { GuessRound, type GuessSpec } from '../components/GuessRound'
import { Img, PosterFallback } from '../components/Img'
import { StartGate } from '../components/StartGate'
import { movies } from '../data'
import { useDeck } from '../hooks/useDeck'
import { useAdvance } from '../hooks/useRound'
import { parseGuess } from '../lib/scoring'
import type { Movie } from '../types'

type Filter = 'all' | 'top' | 'bad'
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'top', label: '豆瓣 Top 250' },
  { key: 'bad', label: '烂片（5 分以下）' },
]
const POOLS: Record<Filter, Movie[]> = {
  all: movies,
  top: movies.filter((m) => m.top250),
  bad: movies.filter((m) => m.rating < 5),
}

export function Douban() {
  const [filter, setFilter] = useState<Filter>('all')
  const deck = useDeck('douban', POOLS[filter])
  const advance = useAdvance(deck.next)

  return (
    <div className="page">
      <div className="wrap stack-40">
        <GameHeader numeral="I" title="猜豆瓣评分" />
        <div className="filters">
          <div className="chips" role="radiogroup" aria-label="选片范围">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                role="radio"
                aria-checked={filter === f.key}
                className={`chip ${filter === f.key ? 'chip--on' : ''}`}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="muted small">
            第 <b className="num ivory">{deck.total - deck.fresh}</b> 部 / 共 {deck.total} 部 · 抽过的不再出
          </span>
        </div>
        {deck.current ? (
          // 豆瓣是各队同时猜，不轮换作答队
          <StartGate rule="看海报和片名，猜豆瓣评分。最接近的一队 +1，一分不差 +2。" how="guess">
            <DoubanRound key={deck.current.id} movie={deck.current} onNext={() => advance(false)} />
          </StartGate>
        ) : deck.exhausted ? (
          <Exhausted onReshuffle={deck.reshuffle} what="电影" />
        ) : null}
      </div>
    </div>
  )
}

const DOUBAN: GuessSpec = {
  kind: 'rating',
  eyebrow: ['GUESS THE RATING', 'ANSWER REVEALED'],
  ask: '各队写下猜的评分（0–10）',
  parse: parseGuess,
  placeholder: '7.8',
  inputMode: 'decimal',
  invalid: '填 0 到 10 之间的数',
  answerLabel: '豆瓣评分',
  answerSuffix: '/ 10',
  countFrom: () => 0,
  scale: { min: 0, max: 10, snap: 0.5, pad: 0.5, minSpan: 2, steps: [0.5, 1], fmt: (v) => v.toFixed(1) },
  exact: '一分不差',
  unit: '部',
  revealText: '揭晓评分',
}

function DoubanRound({ movie, onNext }: { movie: Movie; onNext: () => void }) {
  return (
    <GuessRound
      qid={movie.id}
      brief={`《${movie.title}》（${movie.year}）`}
      spec={DOUBAN}
      answer={movie.rating}
      aside={
        <figure className="movie__poster">
          <Img src={movie.poster} alt={`《${movie.title}》海报`} className="movie__img" eager fallback={<PosterFallback title={movie.title} year={movie.year} className="movie__img" />} />
          <figcaption className="faint small">海报来自豆瓣电影</figcaption>
        </figure>
      }
      title={movie.title}
      meta={
        <>
          {movie.year}　·　{movie.region}　·　导演 {movie.director}
        </>
      }
      onNext={onNext}
    />
  )
}
