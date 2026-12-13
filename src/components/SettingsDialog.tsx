import { useEffect, useRef } from 'react'
import { MAX_TEAMS, MIN_TEAMS, TEAM_COLORS } from '../store/reducer'
import { useGame } from '../store/store'
import { ConfirmButton } from './ConfirmButton'
import { CrossIcon } from './Icons'

const TIMER_OPTIONS = [15, 30, 45, 60, 90]

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const s = state.settings
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="settings-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="dialog__body">
        <div className="dialog__head">
          <h2 id="settings-title">队伍与设置</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <CrossIcon />
          </button>
        </div>

        <section className="dialog__section">
          <h3>队伍</h3>
          {state.teams.map((t, i) => (
            <div key={t.id} className="team-row">
              <div className="swatches" role="radiogroup" aria-label={`${t.name}的颜色`}>
                {TEAM_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={t.color === c}
                    aria-label={`颜色 ${c}`}
                    className={`swatch ${t.color === c ? 'swatch--on' : ''}`}
                    style={{ background: c }}
                    onClick={() => dispatch({ type: 'setTeamColor', team: i, color: c })}
                  />
                ))}
              </div>
              <label className="sr-only" htmlFor={`team-${t.id}`}>
                第 {i + 1} 队队名
              </label>
              <input
                id={`team-${t.id}`}
                className="input"
                value={t.name}
                maxLength={8}
                onChange={(e) => dispatch({ type: 'renameTeam', team: i, name: e.target.value })}
                onBlur={(e) => {
                  if (!e.target.value.trim()) dispatch({ type: 'renameTeam', team: i, name: `第${i + 1}队` })
                }}
              />
              <span className="num team-row__score">{t.score} 分</span>
              <button
                type="button"
                className="btn btn-sm"
                disabled={state.teams.length <= MIN_TEAMS}
                onClick={() => dispatch({ type: 'removeTeam', team: i })}
                aria-label={`删除${t.name}`}
              >
                删除
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-sm"
            disabled={state.teams.length >= MAX_TEAMS}
            onClick={() => dispatch({ type: 'addTeam' })}
          >
            + 加一队（最多 {MAX_TEAMS} 队）
          </button>
        </section>

        <section className="dialog__section">
          <h3>计时</h3>
          <div className="chips" role="radiogroup" aria-label="每题计时">
            {TIMER_OPTIONS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={s.timerSec === n}
                className={`chip ${s.timerSec === n ? 'chip--on' : ''}`}
                onClick={() => dispatch({ type: 'settings', patch: { timerSec: n } })}
              >
                {n} 秒
              </button>
            ))}
          </div>
          <label className="switch">
            <input type="checkbox" checked={s.sound} onChange={(e) => dispatch({ type: 'settings', patch: { sound: e.target.checked } })} />
            <span>音效（倒计时、答对、三连）</span>
          </label>
          <label className="switch">
            <input type="checkbox" checked={s.buzz} onChange={(e) => dispatch({ type: 'settings', patch: { buzz: e.target.checked } })} />
            <span>
              手机抢答（先在首页「手机抢答」里扫码组队）
            </span>
          </label>
          <label className="switch">
            <input
              type="checkbox"
              disabled={s.buzz}
              checked={s.autoRotate}
              onChange={(e) => dispatch({ type: 'settings', patch: { autoRotate: e.target.checked } })}
            />
            <span>轮流作答时，每题揭晓后自动换下一队（揭晓前跳过的题不换）</span>
          </label>
        </section>

        <section className="dialog__section">
          <h3>重新开始</h3>
          <p className="muted">清零只清分数和连对，抽过的题仍然不会再出。重洗题库后所有题会重新出现。</p>
          <div className="row">
            <ConfirmButton confirmText="再点一次确认清零" onConfirm={() => dispatch({ type: 'newGame' })}>
              分数清零
            </ConfirmButton>
            <ConfirmButton confirmText="再点一次确认重洗" onConfirm={() => dispatch({ type: 'resetAllDecks' })}>
              重洗所有题库
            </ConfirmButton>
          </div>
        </section>
      </div>
    </dialog>
  )
}
