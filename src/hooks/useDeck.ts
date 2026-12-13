import { useCallback, useEffect, useMemo, useRef } from 'react'
import { countFresh, drawNext } from '../lib/deck'
import { useGame } from '../store/store'
import type { DeckId } from '../types'

const byId = (x: { id: string }) => x.id

/**
 * 页面加载以后有没有换过页面。刷新页面时停在游戏页上，接着原来那道题；
 * 从首页（或别的页面）点进来，就换一道新题（原来那道已经算出过了，不会再出）。
 */
let navigated = false
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => (navigated = true))

/** 下一次点进这个游戏时接着当前这道题，不换（首页“从这部开始”的电影卡片用） */
let keep: DeckId | null = null
export function keepCurrentOnce(deck: DeckId) {
  keep = deck
}

/**
 * 不重复抽题。抽到的题立刻记为“出过”，刷新页面后还是同一题；从别的页面点进来换一道新题。
 * 当前题不在筛选后的题池里（比如换了筛选条件）时自动抽一道新的。
 */
export function useDeck<T extends { id: string }>(deck: DeckId, pool: readonly T[]) {
  const { state, dispatch } = useGame()
  const usedList = state.used[deck]
  const used = useMemo(() => new Set(usedList ?? []), [usedList])
  const currentId = state.current[deck]
  const current = useMemo(() => pool.find((x) => x.id === currentId) ?? null, [pool, currentId])
  const fresh = countFresh(pool, used, byId)

  const next = useCallback(() => {
    const item = drawNext(pool, used, byId)
    dispatch({ type: 'draw', deck, id: item ? item.id : null })
    return item
  }, [pool, used, dispatch, deck])

  const reshuffle = useCallback(() => {
    const item = drawNext(pool, new Set(), byId)
    dispatch({ type: 'resetDeck', deck, ids: pool.map(byId) })
    dispatch({ type: 'draw', deck, id: item ? item.id : null })
  }, [pool, dispatch, deck])

  // StrictMode 下 effect 会跑两次，用 ref 防止一次抽两道
  const pending = useRef(false)

  // 点进来的（不是刷新）：当前这道上次已经出过了，换一道。只在挂载时判断一次
  const entry = useRef(navigated && keep !== deck)
  useEffect(() => {
    if (keep === deck) keep = null
    if (!entry.current) return
    entry.current = false
    if (current) {
      pending.current = true
      next()
    }
  }, [current, next, deck])
  const lastId = useRef(currentId)
  useEffect(() => {
    if (lastId.current !== currentId) {
      lastId.current = currentId
      pending.current = false
    }
  }, [currentId])
  useEffect(() => {
    if (!current && fresh > 0 && !pending.current) {
      pending.current = true
      next()
    }
  }, [current, fresh, next])

  return { current, fresh, total: pool.length, next, reshuffle, exhausted: !current && fresh === 0 }
}
