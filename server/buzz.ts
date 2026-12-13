import type { IncomingMessage, ServerResponse } from 'node:http'
import { networkInterfaces } from 'node:os'
import type { Connect, Plugin } from 'vite'
import { emptyRoom, roomReducer, type Answer, type Room, type RoomAction } from '../src/lib/room.ts'

/**
 * 抢答的延迟补偿：手机报上自己的单程延迟（ping 往返的一半，最多算 MAX_LAG），
 * 服务器把“收到的时刻 − 延迟”当成按下的时刻。第一个抢答到达后再等 MAX_LAG 毫秒，
 * 这段时间里到的都算进来，按推算的按下时刻排先后。之后才到的，按下时刻不可能更早。
 */
const MAX_LAG = 250

/**
 * 手机抢答服务：挂在 Vite 的开发 / 预览服务器上，笔记本就是服务器。
 *   GET  /api/poll?v=N  长轮询：版本号和 N 不同就马上返回房间状态，相同就等到状态变了（最多 25 秒）再返回。
 *                       大屏带 host=1，才拿得到听写里各队手写的笔画；手机拿到的那份笔画是空的
 *   POST /api/action    发一个 RoomAction；抢答按推算的按下时刻算先后（见 MAX_LAG）。
 *                       check 的响应里带这题的答案（只发给抢到的人），其他动作回 204
 *   GET  /api/ping      手机测网络往返用
 *   GET  /api/info      局域网 IP 和公网地址（npm run share 时），大屏用来生成二维码
 * 用长轮询不用 SSE：Cloudflare 临时隧道会缓冲 SSE，长轮询每次都是完整响应，什么代理都能过。
 * 状态只在内存里，重启服务器就清空；手机会发现 epoch 变了，自动重新报名。
 */
export function buzzServer(): Plugin {
  let room: Room = emptyRoom(Math.random().toString(36).slice(2, 10))
  // 从当前时间起算，服务器重启后版本号也不会和手机手里的旧版本号撞上
  let version = Date.now()
  // 等着的长轮询，值是“是不是大屏”
  const waiting = new Map<ServerResponse, boolean>()
  // 当前这题的答案：大屏出题时带过来，不放进房间状态
  let answer: { qid: string; answer: Answer } | null = null
  // 补偿窗口里攒着的抢答
  let held: { a: RoomAction; at: number }[] = []

  /** 给手机的房间状态：听写的笔画去掉（四队的字加起来有几十 KB，每次状态变化都发给八部手机太费流量） */
  const forPhone = (r: Room): Room => {
    if (!r.write) return r
    const pads = Object.fromEntries(Object.entries(r.write.pads).map(([team, p]) => [team, { ...p, strokes: [] }]))
    return { ...r, write: { ...r.write, pads } }
  }

  const reply = (res: ServerResponse, host: boolean) => {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({ v: version, room: host ? room : forPhone(room) }))
  }

  const broadcast = () => {
    for (const [res, host] of waiting) reply(res, host)
    waiting.clear()
  }

  const poll = (req: IncomingMessage, res: ServerResponse) => {
    const q = new URL(req.url ?? '', 'http://x').searchParams
    const v = Number(q.get('v'))
    const host = q.get('host') === '1'
    if (v !== version) return reply(res, host)
    waiting.set(res, host)
    const timer = setTimeout(() => {
      if (waiting.delete(res)) reply(res, host)
    }, 25_000)
    req.on('close', () => {
      clearTimeout(timer)
      waiting.delete(res)
    })
  }

  const apply = (a: RoomAction) => {
    const next = roomReducer(room, a)
    if (next === room) return
    room = next
    version += 1
    broadcast()
  }

  const flush = () => {
    const list = held.sort((x, y) => x.at - y.at)
    held = []
    for (const { a } of list) {
      try {
        apply(a)
      } catch {
        // 坏数据，丢掉
      }
    }
  }

  const action = (req: IncomingMessage, res: ServerResponse) => {
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (chunk: string) => {
      body += chunk
      // 听写的笔画最大几十 KB
      if (body.length > 120_000) req.destroy()
    })
    req.on('end', () => {
      try {
        const a = JSON.parse(body) as RoomAction
        if (a.type === 'buzz') {
          const lag = Math.min(MAX_LAG, Math.max(0, Number(a.lag) || 0))
          if (!held.length) setTimeout(flush, MAX_LAG)
          held.push({ a, at: Date.now() - lag })
        } else {
          if ((a.type === 'ready' || a.type === 'open') && a.answer) {
            answer = { qid: String(a.qid), answer: { text: String(a.answer.text).slice(0, 200), also: a.answer.also ? String(a.answer.also).slice(0, 200) : undefined } }
          }
          apply(a)
        }
        const w = room.round?.winner
        if (a.type === 'check' && w?.checking && w.player === a.player && room.round?.qid === a.qid && answer?.qid === a.qid) {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
          res.end(JSON.stringify(answer.answer))
          return
        }
        res.statusCode = 204
      } catch {
        res.statusCode = 400
      }
      res.end()
    })
  }

  const handle: Connect.NextHandleFunction = (req, res, next) => {
    const path = (req.url ?? '').split('?')[0]
    if (path === '/api/poll' && req.method === 'GET') return poll(req, res)
    if (path === '/api/action' && req.method === 'POST') return action(req, res)
    if (path === '/api/ping') {
      res.writeHead(204, { 'Cache-Control': 'no-store' })
      res.end()
      return
    }
    if (path === '/api/info' && req.method === 'GET') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ ips: lanAddresses(), publicUrl: process.env.QUIZ_PUBLIC_URL ?? null }))
      return
    }
    next()
  }

  return {
    name: 'xmas-buzz-server',
    configureServer(server) {
      server.middlewares.use(handle)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle)
    },
  }
}

/** 局域网 IPv4，常见的家用网段排前面（VPN 之类的虚拟网卡排后面） */
function lanAddresses(): string[] {
  const rank = (ip: string) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3)
  return Object.values(networkInterfaces())
    .flat()
    .filter((n) => n !== undefined && n.family === 'IPv4' && !n.internal)
    .map((n) => n!.address)
    .sort((a, b) => rank(a) - rank(b))
}
