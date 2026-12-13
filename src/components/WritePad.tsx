import { useEffect, useRef, type PointerEvent } from 'react'
import { CELL, padGrid } from '../lib/room'

const pairs = (s: number[]) => {
  const out: string[] = []
  for (let i = 0; i + 1 < s.length; i += 2) out.push(`${s[i]},${s[i + 1]}`)
  return out.join(' ')
}

/**
 * 把一笔从“两行两列的格子”挪到“一横排”里对应的位置：看这一笔的中心落在第几个格子，整笔平移过去。
 * 写出格子一点的笔画也跟着它所在的字走。
 */
function toRow(s: number[], n: number): number[] {
  const { cols, rows } = padGrid(n)
  let cx = 0
  let cy = 0
  for (let i = 0; i + 1 < s.length; i += 2) {
    cx += s[i]
    cy += s[i + 1]
  }
  const count = s.length / 2
  const col = Math.min(cols - 1, Math.max(0, Math.floor(cx / count / CELL)))
  const row = Math.min(rows - 1, Math.max(0, Math.floor(cy / count / CELL)))
  const dx = (row * cols + col - col) * CELL
  const dy = -row * CELL
  return s.map((v, i) => (i % 2 === 0 ? v + dx : v + dy))
}

/**
 * 把手写的笔画画成 SVG：大屏揭晓时亮出各队写的字，手机上看自己交的。
 * row：不管写的时候格子怎么排，都排成一横排（大屏上四个字排两行太小，看不清）
 */
export function Strokes({ n, strokes, row = false, className = '' }: { n: number; strokes: number[][]; row?: boolean; className?: string }) {
  const { cols, rows } = padGrid(n)
  const w = row ? n * CELL : cols * CELL
  const h = row ? CELL : rows * CELL
  return (
    <svg className={`strokes ${className}`} viewBox={`0 0 ${w} ${h}`} role="img" aria-label="手写的字">
      {strokes.map((s, i) => (
        <polyline key={i} points={pairs(row ? toRow(s, n) : s)} />
      ))}
    </svg>
  )
}

/** 手写板下面要留的高度：一排按钮（52px）加上下的间距 */
const BELOW = 76

/** 画布的分辨率是坐标单位的几倍，手机屏幕密度高，画细一点才不糊 */
const SCALE = 2

function paint(el: HTMLCanvasElement | null, n: number, strokes: number[][], current: number[] | null) {
  const ctx = el?.getContext('2d')
  if (!el || !ctx) return
  const { cols, rows } = padGrid(n)
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0)
  ctx.clearRect(0, 0, cols * CELL, rows * CELL)
  // 田字格：一个字一格，多出来的格子不画
  ctx.lineWidth = 2
  for (let i = 0; i < n; i++) {
    const x = (i % cols) * CELL
    const y = Math.floor(i / cols) * CELL
    ctx.strokeStyle = 'rgba(236, 226, 207, 0.28)'
    ctx.setLineDash([])
    ctx.strokeRect(x + 6, y + 6, CELL - 12, CELL - 12)
    ctx.strokeStyle = 'rgba(236, 226, 207, 0.12)'
    ctx.setLineDash([10, 10])
    ctx.beginPath()
    ctx.moveTo(x + CELL / 2, y + 6)
    ctx.lineTo(x + CELL / 2, y + CELL - 6)
    ctx.moveTo(x + 6, y + CELL / 2)
    ctx.lineTo(x + CELL - 6, y + CELL / 2)
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.strokeStyle = '#ece2cf'
  ctx.lineWidth = 9
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const s of current ? [...strokes, current] : strokes) {
    ctx.beginPath()
    ctx.moveTo(s[0], s[1])
    for (let i = 2; i + 1 < s.length; i += 2) ctx.lineTo(s[i], s[i + 1])
    ctx.stroke()
  }
}

/**
 * 手写板：用手指在田字格里写字。笔画由外面保管（strokes / onChange），这样“撤一笔”“清空”都在外面做。
 * 坐标换算成和屏幕大小无关的单位（一格 CELL×CELL），大屏上原样画出来。
 */
export function WritePad({ n, strokes, onChange }: { n: number; strokes: number[][]; onChange: (s: number[][]) => void }) {
  const { cols, rows } = padGrid(n)
  const el = useRef<HTMLCanvasElement>(null)
  const current = useRef<number[] | null>(null)

  useEffect(() => {
    paint(el.current, n, strokes, current.current)
  }, [n, strokes])

  // 手写板按屏幕剩下的高度定大小：下面那排“撤一笔 / 清空 / 交上去”要留在一屏里，
  // 不然小屏手机写四个字（两行两列）时得往下划才能交，而手写板上又划不动页面
  useEffect(() => {
    const fit = () => {
      const c = el.current
      if (!c) return
      const top = c.getBoundingClientRect().top + window.scrollY
      const h = Math.max(150, window.innerHeight - top - BELOW)
      c.style.maxWidth = `${Math.round((h * cols) / rows)}px`
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [cols, rows])

  const at = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect()
    return [Math.round(((e.clientX - r.left) / r.width) * cols * CELL), Math.round(((e.clientY - r.top) / r.height) * rows * CELL)]
  }
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const [x, y] = at(e)
    // 起笔先放两个点：只点一下也能留下一个点（比如“点”这一笔）
    current.current = [x, y, x, y]
    paint(el.current, n, strokes, current.current)
  }
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const line = current.current
    if (!line) return
    const [x, y] = at(e)
    const dx = x - line[line.length - 2]
    const dy = y - line[line.length - 1]
    // 挪得太少就不记，省点数
    if (dx * dx + dy * dy < 16) return
    line.push(x, y)
    paint(el.current, n, strokes, line)
  }
  const up = () => {
    const line = current.current
    if (!line) return
    current.current = null
    onChange([...strokes, line])
  }

  return (
    <canvas
      ref={el}
      className="writepad"
      width={cols * CELL * SCALE}
      height={rows * CELL * SCALE}
      style={{ aspectRatio: `${cols} / ${rows}` }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    />
  )
}
