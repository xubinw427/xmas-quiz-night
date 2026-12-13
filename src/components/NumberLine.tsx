export type Mark = { label: string; value: number; color: string; win: boolean }

/** 数轴的范围和刻度规则 */
export type Scale = {
  /** 数轴不会超出的范围 */
  min: number
  max: number
  /** 两端先对齐到 snap 的整数倍，再各留 pad */
  snap: number
  pad: number
  /** 最窄的跨度，答案和猜的都很接近时不至于挤成一团 */
  minSpan: number
  /** 可选的刻度间隔，从小到大，挑第一个让刻度不超过 10 个的 */
  steps: number[]
  fmt: (v: number) => string
}

/** 揭晓后的数轴：金线是正确答案，各队猜的值是圆点，得分的队高亮 */
export function NumberLine({ value, marks, scale }: { value: number; marks: Mark[]; scale: Scale }) {
  const vals = [value, ...marks.map((m) => m.value)]
  let lo = Math.max(scale.min, Math.floor(Math.min(...vals) / scale.snap) * scale.snap - scale.pad)
  let hi = Math.min(scale.max, Math.ceil(Math.max(...vals) / scale.snap) * scale.snap + scale.pad)
  if (hi - lo < scale.minSpan) {
    lo = Math.max(scale.min, Math.min(lo, scale.max - scale.minSpan))
    hi = Math.min(scale.max, lo + scale.minSpan)
  }
  const step = scale.steps.find((s) => (hi - lo) / s <= 10) ?? scale.steps[scale.steps.length - 1]
  const ticks: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) ticks.push(Math.round(v * 10) / 10)
  const pos = (v: number) => ((v - lo) / (hi - lo)) * 100

  // 标签太近时错开成几行
  const rowsEnd: number[] = []
  const placed = [...marks]
    .sort((a, b) => a.value - b.value)
    .map((m) => {
      const p = pos(m.value)
      let row = rowsEnd.findIndex((end) => p - end > 11)
      if (row === -1) row = rowsEnd.length
      rowsEnd[row] = p
      return { ...m, p, row }
    })
  const rows = Math.max(1, rowsEnd.length)

  return (
    <div className="nl" role="img" aria-label={`正确答案 ${scale.fmt(value)}。${marks.map((m) => m.label).join('，')}`}>
      <div className="nl__marks" style={{ height: rows * 32 + 12 }}>
        {placed.map((m) => (
          <div key={m.label} className={`nl__mark ${m.win ? 'nl__mark--win' : ''}`} style={{ left: `${m.p}%`, bottom: m.row * 32 }}>
            <span className="nl__label">{m.label}</span>
            <span className="nl__dot" style={{ background: m.color }} />
          </div>
        ))}
      </div>
      <div className="nl__track">
        <div className="nl__truth" style={{ left: `${pos(value)}%` }} />
      </div>
      <div className="nl__ticks">
        {ticks.map((t) => (
          <span key={t} style={{ left: `${pos(t)}%` }} className="num">
            {scale.fmt(t)}
          </span>
        ))}
      </div>
    </div>
  )
}
