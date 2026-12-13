import { createContext, useContext } from 'react'

export type Ui = { openSettings: () => void; toggleFullscreen: () => void }

export const UiCtx = createContext<Ui>({ openSettings: () => {}, toggleFullscreen: () => {} })

export function useUi(): Ui {
  return useContext(UiCtx)
}

export function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen?.()
  else void document.documentElement.requestFullscreen?.().catch(() => {})
}
