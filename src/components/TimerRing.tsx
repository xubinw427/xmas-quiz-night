import { useTimer } from '../store/timer'

/** 细线倒计时圈，点一下开始 / 暂停（快捷键 T） */
export function TimerRing({ size = 72 }: { size?: number }) {
  const { left, total, running, toggle } = useTimer()
  const r = size / 2 - 3
  const c = 2 * Math.PI * r
  const frac = total > 0 ? left / total : 0
  const urgent = running && left <= 5
  const label = running ? `倒计时还剩 ${left} 秒，点击暂停` : left === total ? `开始 ${total} 秒倒计时` : `已暂停，还剩 ${left} 秒，点击继续`
  return (
    <button
      type="button"
      className={`timer ${urgent ? 'timer--urgent' : ''} ${running ? 'timer--running' : ''}`}
      style={{ width: size, height: size }}
      onClick={toggle}
      aria-label={label}
      title="计时（T）"
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="timer__track" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          className="timer__bar"
          strokeDasharray={`${c * frac} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className={`timer__num ${left === 0 ? 'timer__num--done' : ''}`} aria-hidden="true">
        {left === 0 ? '时间到' : left}
      </span>
    </button>
  )
}
