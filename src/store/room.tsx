import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Room, RoomAction } from '../lib/room'

/** off：没开抢答；connecting：连接中；live：连上了；down：连不上（比如打包后放在别的静态服务器上） */
export type RoomStatus = 'off' | 'connecting' | 'live' | 'down'
/** 发一个动作；返回服务器的响应（发不出去时是 null），只有 check 需要看响应 */
export type Send = (a: RoomAction) => Promise<Response | null>
type Ctx = { room: Room | null; status: RoomStatus; send: Send }

const RoomCtx = createContext<Ctx>({ room: null, status: 'off', send: async () => null })

/** 连上抢答服务器：长轮询收房间状态（见 server/buzz.ts），POST 发动作。active 为 false 时不连 */
export function RoomProvider({ active, host = false, children }: { active: boolean; host?: boolean; children: ReactNode }) {
  const [room, setRoom] = useState<Room | null>(null)
  const [live, setLive] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!active) return
    const ctrl = new AbortController()
    // 当前这一次长轮询；手机锁屏、切到别的 App 再回来时，旧请求可能卡着不返回，直接掐掉重新问
    let req: AbortController | null = null
    const kick = () => {
      if (document.visibilityState === 'visible') req?.abort()
    }
    document.addEventListener('visibilitychange', kick)
    window.addEventListener('online', kick)
    void (async () => {
      let v = -1
      while (!ctrl.signal.aborted) {
        req = new AbortController()
        // 服务器最多挂 25 秒；35 秒还没回说明连接已经断了
        const timeout = setTimeout(() => req?.abort(), 35_000)
        try {
          // 相对路径：dist 放在子目录里也能找到
          const r = await fetch(`api/poll?v=${v}${host ? '&host=1' : ''}`, { signal: req.signal, cache: 'no-store' })
          if (!r.ok) throw new Error(`HTTP ${r.status}`)
          const d = (await r.json()) as { v: number; room: Room }
          v = d.v
          setRoom(d.room)
          setLive(true)
          setFailed(false)
        } catch {
          if (ctrl.signal.aborted) return
          // 被 kick 掐掉的马上重问；真断了就隔一秒重试，连上之前显示“连不上”
          if (req.signal.aborted) continue
          setLive(false)
          setFailed(true)
          await new Promise((ok) => setTimeout(ok, 1000))
        } finally {
          clearTimeout(timeout)
        }
      }
    })()
    return () => {
      ctrl.abort()
      req?.abort()
      document.removeEventListener('visibilitychange', kick)
      window.removeEventListener('online', kick)
      setLive(false)
    }
  }, [active, host])

  // 动作按发出的顺序一个个送，保证“关上一题”不会晚于“开下一题”到达
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const send = useCallback<Send>((a) => {
    const p = queue.current.then(() =>
      fetch('api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) }).catch(() => null),
    )
    queue.current = p
    return p
  }, [])

  const status: RoomStatus = !active ? 'off' : live ? 'live' : failed ? 'down' : 'connecting'
  const value = useMemo(() => ({ room: status === 'live' ? room : null, status, send }), [room, status, send])
  return <RoomCtx.Provider value={value}>{children}</RoomCtx.Provider>
}

export function useRoom(): Ctx {
  return useContext(RoomCtx)
}
