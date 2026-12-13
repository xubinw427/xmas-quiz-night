import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from 'react'
import { initialState, reducer, revive, type Action, type State } from './reducer'

const KEY = 'xmas-quiz-night/v1'

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? revive(JSON.parse(raw)) : initialState()
  } catch {
    return initialState()
  }
}

type Ctx = { state: State; dispatch: Dispatch<Action> }
const GameCtx = createContext<Ctx | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)

  useEffect(() => {
    try {
      const saved: Partial<State> = { ...state }
      delete saved.event
      localStorage.setItem(KEY, JSON.stringify(saved))
    } catch {
      // 隐私模式等情况下存不了，不影响玩
    }
  }, [state])

  const value = useMemo(() => ({ state, dispatch }), [state])
  return <GameCtx.Provider value={value}>{children}</GameCtx.Provider>
}

export function useGame(): Ctx {
  const ctx = useContext(GameCtx)
  if (!ctx) throw new Error('useGame 必须在 GameProvider 里使用')
  return ctx
}
