import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { ConfirmButton } from '../components/ConfirmButton'
import { Strokes, WritePad } from '../components/WritePad'
import { NAME_MAX, type Answer, type GuessBox, type Room, type WriteBox } from '../lib/room'
import { LETTERS } from '../lib/choices'
import { parseGuess } from '../lib/scoring'
import { useRoom, type Send } from '../store/room'

const ME_KEY = 'xmas-quiz-night/me'
/** 这部手机是谁；epoch 记着报名时的服务器，服务器重启后用来自动重新报名 */
type Me = { id: string; name: string; epoch: string; team: string | null }

function loadMe(): Me | null {
  try {
    const raw = localStorage.getItem(ME_KEY)
    return raw ? (JSON.parse(raw) as Me) : null
  } catch {
    return null
  }
}
function saveMe(me: Me) {
  try {
    localStorage.setItem(ME_KEY, JSON.stringify(me))
  } catch {
    // 存不了就每次重新报名
  }
}
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

/** 手机上的抢答器：报名 → 选队 → 抢 */
export function Buzzer() {
  const { room, status, send } = useRoom()
  const [me, setMe] = useState<Me | null>(loadMe)
  const [draft, setDraft] = useState(me?.name ?? '')
  const player = room && me ? (room.players.find((p) => p.id === me.id) ?? null) : null
  const remember = (m: Me) => {
    setMe(m)
    saveMe(m)
  }
  const pick = (team: string | null) => {
    if (!me) return
    send({ type: 'pick', player: me.id, team })
    remember({ ...me, team })
  }

  // 服务器重启过（epoch 变了）：带着原来的名字和队自动重新报名。
  // 同一个服务器上找不到自己，说明被主持人移出了，这时显示报名表
  const epoch = useRef(me?.epoch)
  useEffect(() => {
    if (!room || !me || player || epoch.current === room.epoch) return
    epoch.current = room.epoch
    send({ type: 'join', player: me.id, name: me.name, team: me.team })
    saveMe({ ...me, epoch: room.epoch })
  })

  const join = (e: FormEvent) => {
    e.preventDefault()
    const name = draft.trim().slice(0, NAME_MAX)
    if (!name || !room) return
    const id = me?.id ?? newId()
    send({ type: 'join', player: id, name })
    epoch.current = room.epoch
    remember({ id, name, epoch: room.epoch, team: null })
  }

  let body
  if (!room) {
    body = (
      <p className={`buzz-msg ${status === 'down' ? 'bad-text' : 'muted'}`}>
        {status === 'down' ? '连不上主持人的电脑。用的是局域网地址的话，确认手机和电脑连同一个 Wi-Fi；然后刷新一下。' : '正在连接…'}
      </p>
    )
  } else if (!player) {
    body = (
      <form className="buzz-join" onSubmit={join}>
        <label className="label" htmlFor="buzz-name">
          你叫什么？
        </label>
        <input
          id="buzz-name"
          className="input buzz-join__input"
          value={draft}
          maxLength={NAME_MAX}
          autoComplete="nickname"
          placeholder="名字"
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="btn btn-xl btn-gold" disabled={!draft.trim()}>
          加入
        </button>
      </form>
    )
  } else if (!player.team || !room.teams.some((t) => t.id === player.team)) {
    body = (
      <div className="stack-18">
        <h2 className="buzz-title">{player.name}，选你的队</h2>
        {room.teams.length ? (
          <div className="buzz-teams">
            {room.teams.map((t) => {
              const members = room.players.filter((p) => p.team === t.id)
              return (
                <button key={t.id} type="button" className="buzz-team" style={{ borderColor: t.color }} onClick={() => pick(t.id)}>
                  <span className="buzz-team__name">
                    <span className="dot" style={{ background: t.color }} />
                    {t.name}
                  </span>
                  <span className="muted small">{members.length ? members.map((p) => p.name).join('、') : '还没人'}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <p className="muted">等主持人在大屏上打开「手机抢答」。</p>
        )}
      </div>
    )
  } else {
    body = <Pad room={room} me={player.id} team={player.team} onLeave={() => pick(null)} send={send} />
  }

  return (
    <div className="buzz-page">
      <header className="buzz-head">
        <span className="brand">圣诞闯关夜</span>
        <span className="muted small">抢答器</span>
      </header>
      {body}
    </div>
  )
}

type PadProps = { room: Room; me: string; team: string; send: Send }

function Pad({ room, me, team, onLeave, send }: PadProps & { onLeave: () => void }) {
  const myTeam = room.teams.find((t) => t.id === team)
  const nameOf = (id: string) => room.players.find((p) => p.id === id)?.name ?? ''
  // 自己抢到了、正等着判：这时候退队，大屏上就没人能核对了
  const answering = !!room.round?.open && room.round.winner?.player === me
  return (
    <div className="pad" style={{ '--team': myTeam?.color ?? '#c9a96a' } as CSSProperties}>
      <div className="pad__who">
        <span className="dot" style={{ background: myTeam?.color }} />
        <span>
          {nameOf(me)} · {myTeam?.name}
          {room.host === me ? <span className="pad__host">主持</span> : null}
        </span>
        {/* 点两次才换：抢的时候手忙脚乱，免得碰到一下就退了队 */}
        {answering ? null : (
          <ConfirmButton className="btn btn-sm" confirmText="再点一次换队" onConfirm={onLeave}>
            换队
          </ConfirmButton>
        )}
      </div>
      {room.write ? (
        <WritePanel key={room.write.qid} box={room.write} room={room} me={me} team={team} send={send} />
      ) : room.guess?.kind === 'choice' ? (
        <ChoicePanel key={room.guess.qid} guess={room.guess} room={room} me={me} team={team} send={send} />
      ) : room.guess ? (
        <GuessPanel key={room.guess.qid} guess={room.guess} room={room} me={me} team={team} send={send} />
      ) : (
        <BuzzPanel room={room} me={me} team={team} send={send} />
      )}
      {room.host === me && room.cue ? <RemoteButton key={room.cue.label} room={room} me={me} send={send} /> : null}
      <ul className="pad__scores" aria-label="比分">
        {room.teams.map((t) => (
          <li key={t.id} className={t.id === team ? 'pad__score--mine' : ''}>
            <span className="dot" style={{ background: t.color }} />
            {t.name}
            <b className="num">{t.score}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * 主持人的翻题按钮：大屏现在按空格会干什么（room.cue），这里就显示什么。
 * 要确认的（没人答就提前揭晓）点两次；按过之后等大屏换了提示再放开，免得连点翻过两题。
 */
function RemoteButton({ room, me, send }: { room: Room; me: string; send: Send }) {
  const cue = room.cue
  const [sent, setSent] = useState(false)
  // 服务器没收（比如大屏那边刚好变了）就不会有新提示来换掉这个按钮，过一会儿自己放开
  useEffect(() => {
    if (!sent) return
    const id = window.setTimeout(() => setSent(false), 1500)
    return () => window.clearTimeout(id)
  }, [sent])
  if (!cue) return null
  const fire = () => {
    setSent(true)
    void send({ type: 'press', player: me, label: cue.label })
  }
  if (cue.confirm) {
    return (
      <ConfirmButton className="btn btn-lg remote remote--quiet" confirmText={`再点一次：${cue.label}`} onConfirm={fire}>
        {cue.label}
      </ConfirmButton>
    )
  }
  return (
    <button type="button" className="btn btn-xl btn-ivory remote" disabled={sent} onClick={fire}>
      {cue.label} →
    </button>
  )
}

/** 抢答按钮；自己抢到了就换成核对答案 */
function BuzzPanel({ room, me, team, send }: PadProps) {
  const round = room.round
  const w = round?.winner ?? null
  const lag = useLag()
  // 按下后到服务器回话之前显示“已按下”；状态一变（有人抢到、重新开抢、换题）就失效
  const stamp = round ? `${round.qid}/${round.open}/${w?.player ?? ''}/${round.out.length}` : ''
  const [pressed, setPressed] = useState('')

  // 自己队抢到了震一下（iPhone 不支持震动，会忽略）
  const wonKey = w && w.team === team ? `${round?.qid}/${w.player}` : ''
  useEffect(() => {
    if (wonKey) navigator.vibrate?.([80, 40, 80])
  }, [wonKey])

  if (round?.open && w && w.player === me) return <CheckPanel key={`${round.qid}/${me}`} qid={round.qid} me={me} winner={w} send={send} />

  const nameOf = (id: string) => room.players.find((p) => p.id === id)?.name ?? ''
  const teamOf = (id: string) => room.teams.find((t) => t.id === id)
  let view: { text: string; sub?: string; tone: 'idle' | 'prep' | 'ready' | 'pressed' | 'win' | 'lose' | 'out'; can?: boolean }
  if (!round) view = { text: '等主持人出题', tone: 'idle' }
  else if (round.ready) view = { text: '准备', sub: '看大屏，倒数完出题就抢', tone: 'prep' }
  else if (!round.open) view = round.timeUp ? { text: '时间到', sub: '等揭晓', tone: 'idle' } : { text: '等下一题', tone: 'idle' }
  else if (w && w.team === team) view = { text: `${nameOf(w.player)}抢到了`, sub: '你们队来答', tone: 'win' }
  else if (w) view = { text: `${teamOf(w.team)?.name ?? ''}抢到了`, sub: nameOf(w.player), tone: 'lose' }
  else if (round.out.includes(team)) view = { text: '这题你们答错了', sub: '等下一题', tone: 'out' }
  else if (pressed === stamp) view = { text: '已按下…', tone: 'pressed' }
  else view = { text: '抢！', tone: 'ready', can: true }

  const buzz = () => {
    if (!round || !view.can) return
    setPressed(stamp)
    void send({ type: 'buzz', player: me, qid: round.qid, lag: lag() })
    navigator.vibrate?.(20)
  }

  return (
    <button
      type="button"
      className={`buzzer buzzer--${view.tone}`}
      disabled={!view.can}
      onPointerDown={buzz}
      // 键盘或读屏操作时没有 pointerdown，用 click 兜底（detail 为 0 表示不是鼠标点的）
      onClick={(e) => {
        if (e.detail === 0) buzz()
      }}
    >
      <span className="buzzer__text">{view.text}</span>
      {view.sub ? <span className="buzzer__sub">{view.sub}</span> : null}
    </button>
  )
}

/**
 * 抢到的人自己判：先大声说答案，再点“看答案”，答案只发到他这部手机（大屏同时显示“正在核对”，
 * 没说就偷看大家都看得到）。判错这队本来就出局，知道了答案也占不到便宜；
 * 判对会直接在大屏揭晓，说的和答案对不上大家都看得见，主持人按 Z 撤销就行。
 */
function CheckPanel({ qid, me, winner, send }: { qid: string; me: string; winner: NonNullable<NonNullable<Room['round']>['winner']>; send: Send }) {
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [busy, setBusy] = useState(false)
  const look = async () => {
    setBusy(true)
    const r = await send({ type: 'check', player: me, qid })
    setBusy(false)
    if (r?.status === 200) setAnswer((await r.json()) as Answer)
  }
  const verdict = (ok: boolean) => void send({ type: 'verdict', player: me, qid, ok })

  if (winner.ok !== null) {
    return (
      <div className="buzzer buzzer--win">
        <span className="buzzer__text">{winner.ok ? '答对了' : '答错了'}</span>
        <span className="buzzer__sub">看大屏</span>
      </div>
    )
  }
  if (!answer) {
    return (
      <div className="check">
        <div className="buzzer buzzer--win">
          <span className="buzzer__text">你抢到了！</span>
          <span className="buzzer__sub">先大声说出答案</span>
        </div>
        <button type="button" className="btn btn-xl btn-gold" onClick={() => void look()} disabled={busy}>
          {winner.checking ? '再看一次答案' : '说完了，看答案自己判'}
        </button>
      </div>
    )
  }
  return (
    <div className="check">
      <div className="check__answer">
        <span className="label">正确答案 · 别给别人看</span>
        <span className="check__text">{answer.text}</span>
        {answer.also ? <span className="muted">{answer.also}</span> : null}
      </div>
      <p className="muted small">刚才说的对吗？判对会在大屏揭晓答案，大家都看得到。</p>
      <div className="check__judge">
        <button type="button" className="btn btn-xl" onClick={() => verdict(false)}>
          我答错了
        </button>
        <button type="button" className="btn btn-xl btn-ok" onClick={() => verdict(true)}>
          我答对了
        </button>
      </div>
    </div>
  )
}

/** 猜豆瓣评分：每队在手机上交一个数，大屏只显示交了没有，揭晓时才亮出来 */
function GuessPanel({ guess, room, me, team, send }: PadProps & { guess: GuessBox }) {
  const [draft, setDraft] = useState('')
  const valid = parseGuess(draft) !== null
  const mine = guess.values[team]
  const by = mine ? (mine.by === me ? '你' : (room.players.find((p) => p.id === mine.by)?.name ?? '队友')) : ''

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    void send({ type: 'guess', player: me, qid: guess.qid, value: draft.trim() })
    setDraft('')
    ;(document.activeElement as HTMLElement | null)?.blur()
  }

  if (!guess.open) {
    return (
      <div className="buzzer buzzer--idle">
        <span className="buzzer__text">{mine ? `你们交了 ${mine.v}` : '这题没交'}</span>
        <span className="buzzer__sub">看大屏</span>
      </div>
    )
  }
  return (
    <form className="guess-pad" onSubmit={submit}>
      <p className="guess-pad__title">{guess.title}</p>
      {mine ? (
        <p className="guess-pad__sent">
          <span>
            已交 <b className="num">{mine.v}</b>
          </span>
          <span className="muted small">{by}交的 · 揭晓前还能改，以最后一次为准</span>
        </p>
      ) : null}
      <label className="label" htmlFor="guess-input">
        {mine ? '想改就再交一次' : '你们队猜豆瓣多少分（0–10）'}
      </label>
      <input
        id="guess-input"
        className="input guess-pad__input num"
        inputMode="decimal"
        autoComplete="off"
        placeholder={mine ? '' : '7.8'}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      {draft.trim() && !valid ? <span className="bad-text small">填 0 到 10 之间的数</span> : null}
      <button type="submit" className="btn btn-xl btn-gold" disabled={!valid}>
        {mine ? '改成这个' : '交上去'}
      </button>
      {mine ? null : <p className="muted">每队交一个数，队友交了也算。别说出来，大屏揭晓前只显示交没交</p>}
    </form>
  )
}

/**
 * 选择题（哪年发生的）：点一个选项就交了，揭晓前可以改，同队以最后一次为准。
 * 大屏揭晓前只显示“已选”，揭晓时才亮出各队选的是哪个。
 */
function ChoicePanel({ guess, room, me, team, send }: PadProps & { guess: GuessBox }) {
  const options = guess.options ?? []
  const mine = guess.values[team]
  const by = mine ? (mine.by === me ? '你' : (room.players.find((p) => p.id === mine.by)?.name ?? '队友')) : ''
  const label = (o: string) => `${LETTERS[options.indexOf(o)] ?? ''} ${o}`

  if (!guess.open) {
    return (
      <div className="buzzer buzzer--idle">
        <span className="buzzer__text">{mine ? `你们选了 ${label(mine.v)}` : '这题没选'}</span>
        <span className="buzzer__sub">看大屏</span>
      </div>
    )
  }
  return (
    <div className="choice-pad">
      <p className="guess-pad__title">{guess.title}</p>
      <div className="choice-pad__opts" role="group" aria-label="选一个">
        {options.map((o, k) => (
          <button
            key={o}
            type="button"
            className={`choice-pad__opt ${mine?.v === o ? 'choice-pad__opt--on' : ''}`}
            aria-pressed={mine?.v === o}
            onClick={() => void send({ type: 'guess', player: me, qid: guess.qid, value: o })}
          >
            <span className="choice-pad__letter">{LETTERS[k]}</span>
            <span className="num">{o}</span>
          </button>
        ))}
      </div>
      <p className={mine ? 'gold' : 'muted'}>
        {mine ? `已选 ${label(mine.v)}（${by}选的）。揭晓前还能改，以最后一次为准` : '每队选一个，队友选了也算。别说出来，大屏揭晓前只显示选没选'}
      </p>
    </div>
  )
}

/**
 * 汉字听写：大屏给拼音和意思，在手机上用手指写出来。每队交一份，揭晓前可以重写再交。
 * 揭晓后对照大屏上的正确写法和自己队写的字，自己判对错（一队只能判一次）。
 */
function WritePanel({ box, room, me, team, send }: PadProps & { box: WriteBox }) {
  const [strokes, setStrokes] = useState<number[][]>([])
  // 交上去的时候写了几笔；之后又动过就提醒重新交
  const [sent, setSent] = useState(-1)
  const mine = box.pads[team]
  const by = mine ? (mine.by === me ? '你' : (room.players.find((p) => p.id === mine.by)?.name ?? '队友')) : ''
  const submit = () => {
    void send({ type: 'write', player: me, qid: box.qid, strokes })
    setSent(strokes.length)
  }
  const judge = (ok: boolean) => void send({ type: 'writeOk', player: me, qid: box.qid, ok })

  if (!box.open) {
    const verdict = box.ok[team]
    return (
      <div className="write">
        <div className="check__answer">
          <span className="label">正确写法</span>
          <span className="write__answer">{box.answer}</span>
        </div>
        {strokes.length ? <Strokes n={box.n} strokes={strokes} className="write__mine" /> : null}
        {verdict === undefined ? (
          <>
            <p className="muted small">对照大屏上你们队写的字，一笔都不能错。{mine ? '' : '你们队没交，写在纸上的也可以自己判。'}</p>
            <div className="check__judge">
              <button type="button" className="btn btn-xl" onClick={() => judge(false)}>
                写错了
              </button>
              <button type="button" className="btn btn-xl btn-ok" onClick={() => judge(true)}>
                写对了
              </button>
            </div>
          </>
        ) : (
          <p className={verdict ? 'gold' : 'muted'}>{verdict ? '已记：写对了 +1' : '已记：写错了'}</p>
        )}
      </div>
    )
  }
  return (
    <div className="write">
      <p className="write__pinyin">{box.pinyin}</p>
      {/* 几个字看格子就知道了，这里不再写，省一行 */}
      <p className="write__hint">{box.hint}</p>
      <WritePad n={box.n} strokes={strokes} onChange={setStrokes} />
      <div className="write__tools">
        <button type="button" className="btn" disabled={!strokes.length} onClick={() => setStrokes((s) => s.slice(0, -1))}>
          撤一笔
        </button>
        <button type="button" className="btn" disabled={!strokes.length} onClick={() => setStrokes([])}>
          清空
        </button>
        <button type="button" className="btn btn-gold write__send" disabled={!strokes.length} onClick={submit}>
          {mine ? '重新交' : '交上去'}
        </button>
      </div>
      <p className={mine ? 'gold small' : 'muted small'}>
        {mine
          ? `已交（${by}交的）。${mine.by === me && sent !== strokes.length ? '又改过了，记得重新交。' : '揭晓前还能重写再交。'}`
          : '每队交一份，队友交了也算。一个格子写一个字。'}
      </p>
    </div>
  )
}

/** 估这部手机到服务器的单程延迟（毫秒）：最近几次 ping 往返里最快那次的一半。抢答时报给服务器做补偿 */
function useLag(): () => number {
  const samples = useRef<number[]>([])
  useEffect(() => {
    let stop = false
    void (async () => {
      for (let i = 0; !stop; i++) {
        const t = performance.now()
        try {
          const r = await fetch('api/ping', { cache: 'no-store' })
          if (r.ok) samples.current = [...samples.current.slice(-7), performance.now() - t]
        } catch {
          // 断网时不记
        }
        // 刚进来连测几次，之后每 5 秒一次（顺便让连接保持热着，抢的时候不用重新握手）
        await new Promise((ok) => setTimeout(ok, i < 5 ? 200 : 5000))
      }
    })()
    return () => {
      stop = true
    }
  }, [])
  return useCallback(() => (samples.current.length ? Math.round(Math.min(...samples.current) / 2) : 0), [])
}
