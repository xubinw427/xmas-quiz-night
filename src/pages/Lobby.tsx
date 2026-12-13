import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState } from 'react'
import { CrossIcon } from '../components/Icons'
import { TeamName } from '../components/TeamName'
import { go } from '../hooks/useHashRoute'
import { MAX_TEAMS } from '../store/reducer'
import { useRoom } from '../store/room'
import { useGame } from '../store/store'

/** 大屏：扫码加入、看各队有谁、开启手机抢答 */
export function Lobby() {
  const { state, dispatch } = useGame()
  const { room, status, send } = useRoom()
  const [info, setInfo] = useState<{ ips: string[]; publicUrl: string | null } | null>(null)

  useEffect(() => {
    let alive = true
    fetch('api/info')
      .then((r) => r.json() as Promise<{ ips: string[]; publicUrl: string | null }>)
      .then((d) => alive && setInfo(d))
      .catch(() => alive && setInfo({ ips: [], publicUrl: null }))
    return () => {
      alive = false
    }
  }, [])

  // 二维码：npm run share 时用公网链接（手机用流量也能进）；
  // 否则用局域网地址（电脑上开的可能是 localhost，手机访问不了）
  const ip = info?.ips[0]
  const origin = info?.publicUrl ?? (ip ? `${location.protocol}//${ip}${location.port ? `:${location.port}` : ''}` : location.origin)
  const url = `${origin}${location.pathname}#/buzz`
  const shared = !!info?.publicUrl
  const players = room?.players ?? []
  const loose = players.filter((p) => !p.team || !state.teams.some((t) => t.id === p.team))
  const kick = (id: string) => send({ type: 'kick', player: id })
  // 主持人：他的手机上多一个翻题按钮。再点一次他的名字就取消
  const host = room?.host ?? null
  const hostName = players.find((p) => p.id === host)?.name
  const member = (p: { id: string; name: string }) => (
    <Member key={p.id} name={p.name} host={p.id === host} onHost={() => send({ type: 'host', player: p.id === host ? null : p.id })} onKick={() => kick(p.id)} />
  )

  return (
    <div className="page">
      <div className="wrap stack-40">
        <header className="topbar">
          <div className="topbar__left">
            <a className="btn" href="#/">
              ← 回首页
            </a>
            <h1 className="topbar__title">手机抢答 · 组队</h1>
          </div>
          <span className={`small ${status === 'down' ? 'bad-text' : 'muted'}`}>
            {status === 'live' ? `已加入 ${players.length} 人` : status === 'down' ? '抢答服务没连上' : '连接中…'}
          </span>
        </header>

        <section className="lobby">
          <div className="lobby__join">
            <div className="lobby__qr">
              <QRCodeSVG value={url} size={220} level="M" marginSize={2} bgColor="#ece2cf" fgColor="#0b0b0d" title="扫码加入抢答" />
            </div>
            <div className="stack-8">
              <span className="eyebrow">SCAN TO JOIN</span>
              <h2 className="h2">扫码，填名字，选队</h2>
              <p className="muted">
                {shared ? '手机用流量或任何 Wi-Fi 都能扫码。' : '手机和这台电脑连同一个 Wi-Fi；想用流量也能进，用 npm run share 启动。'}
                选错了队可以在手机上退出重选。
              </p>
              <code className="lobby__url">{url}</code>
              {info && !shared && !ip ? <p className="bad-text small">没找到这台电脑的局域网地址，先连上 Wi-Fi。</p> : null}
              {status === 'down' ? <p className="bad-text small">要用 npm run dev 或 npm run share 启动，手机才连得上。</p> : null}
            </div>
          </div>

          {/* 右边一栏：各队成员、还没选队的人、玩法。玩法放在这儿而不是页面最下面，矮屏幕上也在一屏里 */}
          <div className="stack-26">
            <div className="lobby__teams">
              {state.teams.map((t, i) => {
                const members = players.filter((p) => p.team === t.id)
                return (
                  <div key={t.id} className="lobby-team" style={{ borderTopColor: t.color }}>
                    <div className="lobby-team__head">
                      <span className="dot" style={{ background: t.color }} />
                      <span className="lobby-team__name">
                        <TeamName index={i} />
                      </span>
                      <span className="muted small">{members.length} 人</span>
                    </div>
                    <ul className="members">
                      {members.length ? (
                        members.map(member)
                      ) : (
                        <li className="faint small">还没人</li>
                      )}
                    </ul>
                  </div>
                )
              })}
              {state.teams.length < MAX_TEAMS ? (
                <button type="button" className="lobby-team lobby-team--add" onClick={() => dispatch({ type: 'addTeam' })}>
                  + 加一队（最多 {MAX_TEAMS} 队）
                </button>
              ) : null}
            </div>
            {loose.length ? (
              <section className="stack-8">
                <span className="label">还没选队</span>
                <ul className="members members--row">
                  {loose.map(member)}
                </ul>
              </section>
            ) : null}

            {players.length ? (
              <p className="lobby-host">
                {hostName ? (
                  <>
                    主持人：<b className="gold">{hostName}</b>，他的手机上能翻题（出第一题、揭晓、下一题）。
                  </>
                ) : (
                  '点一个人的名字指定主持人：他的手机上能翻题，不用守着电脑。'
                )}
              </p>
            ) : null}

            <section className="lobby-rules stack-8">
              <span className="label">怎么玩</span>
              <ol>
                <li>每题先倒数 3 秒再出题，出题就能抢。点“下一题”的人也来得及拿手机。</li>
                <li>抢到的人先大声说答案，再在手机上看答案、自己判。答错这队本题出局，其他队接着抢。</li>
                <li>猜豆瓣评分、哪年发生的：每队在手机上交一个数，揭晓前大屏只显示谁交了。</li>
              </ol>
            </section>
          </div>
        </section>

        <div className="row row--end">
          {state.settings.buzz ? (
            <>
              <button type="button" className="btn btn-xl" onClick={() => dispatch({ type: 'settings', patch: { buzz: false } })}>
                关掉手机抢答，改回轮流答
              </button>
              <a className="btn btn-xl btn-gold" href="#/">
                去选游戏 →
              </a>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-xl btn-gold"
              onClick={() => {
                dispatch({ type: 'settings', patch: { buzz: true } })
                go('/')
              }}
            >
              人齐了，开始抢答 →
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Member({ name, host, onHost, onKick }: { name: string; host: boolean; onHost: () => void; onKick: () => void }) {
  return (
    <li className={`member ${host ? 'member--host' : ''}`}>
      <button type="button" className="member__name" onClick={onHost} aria-pressed={host} title={host ? '取消主持人' : '设为主持人'}>
        {name}
        {host ? <span className="member__tag">主持</span> : null}
      </button>
      <button type="button" className="member__kick" onClick={onKick} aria-label={`把${name}移出`} title="移出">
        <CrossIcon size={14} />
      </button>
    </li>
  )
}
