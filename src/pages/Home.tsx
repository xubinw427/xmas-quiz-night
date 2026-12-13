import { ExpandIcon, StarIcon, UndoIcon } from '../components/Icons'
import { Img, PosterFallback } from '../components/Img'
import { TeamName } from '../components/TeamName'
import { COUNTS, TOTAL, movieById, movies, spots } from '../data'
import { keepCurrentOnce } from '../hooks/useDeck'
import { leaderIndex } from '../lib/scoring'
import { useGame } from '../store/store'
import { useUi } from '../store/ui'

// 海报墙用的片子（豆瓣 id）
const WALL = [
  ['1291546', '1291561', '3742360'],
  ['1889243', '1291557', '3541415'],
  ['1307914', '1292213', '1291560'],
]
const DOUBAN_FAN = ['1292052', '1291546', '1292064']

function Poster({ id, className }: { id: string; className: string }) {
  const m = movieById.get(id)
  if (!m) return null
  return <Img src={m.poster} alt={`《${m.title}》海报`} className={className} fallback={<PosterFallback title={m.title} year={m.year} className={className} />} />
}

export function Home() {
  const { state, dispatch } = useGame()
  const { openSettings, toggleFullscreen } = useUi()
  const leader = leaderIndex(state.teams)
  // 首页小卡片上的那部电影：有当前题就用当前题，否则挑一部还没出过的，点进去就从它开始
  const usedDouban = new Set(state.used.douban ?? [])
  const current = movieById.get(state.current.douban ?? '')
  const teaser = current ?? WALL.flat().map((id) => movieById.get(id)).find((m) => m && !usedDouban.has(m.id)) ?? movies[0]
  const santorini = spots.find((s) => s.id === 'ms071') ?? spots[0]

  return (
    <div className="page">
      <div className="wrap stack-56">
        <header className="topbar">
          <div className="topbar__left">
            <span className="gold">
              <StarIcon />
            </span>
            <span className="brand">圣诞闯关夜</span>
            <span className="vrule" />
            <span className="brand-en">Christmas Quiz Night</span>
          </div>
          <div className="topbar__right">
            <a className="btn" href="#/lobby">
              手机抢答{state.settings.buzz ? ' · 已开启' : ''}
            </a>
            <button type="button" className="btn" onClick={toggleFullscreen} title="全屏（F）">
              <ExpandIcon size={16} /> 全屏
            </button>
            <button type="button" className="btn" onClick={() => dispatch({ type: 'undo' })} disabled={!state.history.length}>
              <UndoIcon size={16} /> 撤销上一步
            </button>
            <button type="button" className="btn btn-ivory" onClick={openSettings}>
              队伍设置
            </button>
          </div>
        </header>

        <section className="hero">
          <div className="hero__copy">
            <div className="eyebrow">VOL. I — 十一个游戏 · {TOTAL.toLocaleString('en-US')} 道题</div>
            <h1 className="hero__title">
              今晚，
              <br />
              谁先<span className="gold">三连</span>。
            </h1>
            <p className="hero__lead">猜评分、看名胜、认城市、接诗句、猜年份、走遍世界、念准字音、接歌词、认台词、答常识、听写汉字。抽过的题不会再出，各队轮流作答或用手机抢答，连对三题再奖励一分。</p>
            <div className="row">
              <button
                type="button"
                className="btn btn-xl btn-gold"
                onClick={() => document.getElementById('games')?.scrollIntoView({ behavior: 'smooth' })}
              >
                选一个游戏
              </button>
              <a className="btn btn-xl" href="#/final">
                查看战况
              </a>
            </div>
          </div>
          <div className="wall-wrap">
          <div className="wall" aria-hidden="true">
            <div className="wall__grid">
              {WALL.map((col, ci) => (
                <div key={ci} className={`wall__col wall__col--${ci}`}>
                  {col.map((id) => (
                    <Poster key={id} id={id} className="wall__poster" />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <a
            className="wall__card"
            href="#/douban"
            onClick={() => {
              if (!current) dispatch({ type: 'draw', deck: 'douban', id: teaser.id })
              // 卡片上写着“从这部开始”：点进去就是这部，不换
              keepCurrentOnce('douban')
            }}
          >
            <span className="wall__card-eyebrow">从这部开始</span>
            <span className="wall__card-title">《{teaser.title}》豆瓣几分？</span>
          </a>
          </div>
        </section>

        <section className="board" aria-label="计分板">
          {state.teams.map((t, i) => {
            const lead = i === leader
            return (
              <div key={t.id} className={`board__team ${lead ? 'board__team--lead' : ''}`}>
                <div className="board__info">
                  <span className="board__name">
                    <span className="dot" style={{ background: t.color }} />
                    <TeamName index={i} />
                    {lead ? <span className="board__lead">· 领先</span> : null}
                  </span>
                  <span key={t.score} className="board__score num bump" style={lead ? { color: t.color } : undefined}>
                    {t.score}
                  </span>
                  <span className="board__streak">
                    {t.streak === 0 ? '还没连对' : t.streak % 3 === 2 ? `连对 ${t.streak} · 再对一题三连` : `连对 ${t.streak}`}
                  </span>
                </div>
                <div className="board__btns">
                  <button type="button" className="round-btn" onClick={() => dispatch({ type: 'adjust', team: i, delta: 1 })} aria-label={`${t.name}加 1 分`}>
                    +
                  </button>
                  <button type="button" className="round-btn round-btn--dim" onClick={() => dispatch({ type: 'adjust', team: i, delta: -1 })} aria-label={`${t.name}减 1 分`}>
                    −
                  </button>
                </div>
              </div>
            )
          })}
        </section>

        <section id="games" className="stack-28">
          <div className="section-head">
            <h2 className="h2">十一个游戏</h2>
            <span className="muted small">空格 揭晓　·　→ 下一题　·　T 暂停计时　·　1–{state.teams.length} 给对应队 +1</span>
          </div>
          <div className="games">
            <a href="#/douban" className="game game--wide">
              <div className="game__art game__art--fan" aria-hidden="true">
                {DOUBAN_FAN.map((id, i) => (
                  <Poster key={id} id={id} className={`fan fan--${i}`} />
                ))}
              </div>
              <GameText n="I" title="猜豆瓣评分" desc="各队写下自己猜的评分，最接近的一队 +1，一分不差 +2。" meta={`${COUNTS.douban} 部电影`} />
            </a>
            <a href="#/spots" className="game game--mid">
              <Img src={santorini.image} alt="" className="game__photo" fallback={<div className="game__photo game__photo--empty" />} />
              <GameText n="II" title="名胜答答答" desc="先一起背 12 处名胜，再一张张看照片答。" meta={`${COUNTS.spots} 处名胜`} />
            </a>
            <a href="#/province" className="game">
              <div className="game__art game__art--text" aria-hidden="true">
                京津<span className="gold">冀</span>晋蒙辽吉黑沪苏浙皖闽赣鲁豫鄂湘粤桂琼渝川贵云藏陕甘青宁新港澳台
              </div>
              <GameText n="III" title="猜省份" desc="报一个城市、县或一样美食特产，说出它是哪个省的。" meta={`${COUNTS.province.toLocaleString('en-US')} 个地名 · ${COUNTS.foods} 样美食`} small />
            </a>
            <a href="#/poems" className="game">
              <div className="game__art game__art--books" aria-hidden="true">
                <span className="gold">床前明月光</span>
                <span>疑是地上霜</span>
                <span>举头望明月</span>
              </div>
              <GameText n="IV" title="诗词接下句" desc="念出上句，说出下句，揭晓时附出处。" meta={`${COUNTS.poems} 句`} small />
            </a>
            <a href="#/years" className="game">
              <div className="game__art game__art--years" aria-hidden="true">
                <span>1997</span>
                <span className="gold">2008</span>
                <span>2022</span>
              </div>
              <GameText n="V" title="哪年发生的" desc="四个年份里选一个，各队同时选，选对的 +1。" meta={`${COUNTS.years} 件事`} small />
            </a>
            <a href="#/world" className="game">
              <div className="game__art game__art--text" aria-hidden="true">
                宜家 乐高 雀巢 <span className="gold">哈根达斯</span> 优衣库 堪培拉 渥太华 伯尔尼 惠灵顿 安卡拉
              </div>
              <GameText n="VI" title="世界知多少" desc="这个品牌是哪国的？这个国家的首都是哪？" meta={`${COUNTS.world} 题`} small />
            </a>
            <a href="#/words" className="game">
              <div className="game__art game__art--word" aria-hidden="true">
                <span className="gold">shēn shēn xué zǐ</span>
                <span>莘莘学子</span>
              </div>
              <GameText n="VII" title="这字怎么念" desc="看着眼熟、一念就错的词，揭晓标准读音。" meta={`${COUNTS.words} 个词`} small />
            </a>
            <a href="#/lyrics" className="game">
              <div className="game__art game__art--line" aria-hidden="true">
                <span className="gold">故事的小黄花</span>
                <span>从出生那年就飘着</span>
              </div>
              <GameText n="VIII" title="歌词接下句" desc="出一句华语金曲的歌词，接下一句，唱出来也行。" meta={`${COUNTS.lyrics} 句`} small />
            </a>
            <a href="#/quotes" className="game">
              <div className="game__art game__art--line" aria-hidden="true">
                <span className="gold">“皇上，臣妾做不到啊！”</span>
                <span>出自哪部？</span>
              </div>
              <GameText n="IX" title="台词出自哪" desc="一句经典台词，说出是哪部剧、电影或综艺。" meta={`${COUNTS.quotes} 句`} small />
            </a>
            <a href="#/trivia" className="game">
              <div className="game__art game__art--line" aria-hidden="true">
                <span className="gold">花中四君子是哪四种？</span>
                <span>人体最大的器官是什么？</span>
              </div>
              <GameText n="X" title="常识问答" desc="好像知道、又不太确定的常识，直接说答案。" meta={`${COUNTS.trivia} 题`} small />
            </a>
            <a href="#/dictation" className="game">
              <div className="game__art game__art--word" aria-hidden="true">
                <span className="gold">gān gà</span>
                <span>尴尬</span>
              </div>
              <GameText n="XI" title="汉字听写" desc="给拼音和意思，各队把词写出来，看谁提笔忘字。" meta={`${COUNTS.dictation} 个词`} small />
            </a>
          </div>
        </section>

        <footer className="foot">名胜照片来自维基共享资源，按各自的 CC 许可使用，作者见每张图下方；电影海报来自豆瓣，仅供朋友聚会自用。</footer>
      </div>
    </div>
  )
}

function GameText({ n, title, desc, meta, small }: { n: string; title: string; desc: string; meta: string; small?: boolean }) {
  return (
    <div className="game__text">
      <span className="numeral">{n}</span>
      <span className={`game__title ${small ? 'game__title--sm' : ''}`}>{title}</span>
      <span className="game__desc">{desc}</span>
      <span className="game__meta">
        <span>{meta}</span>
        <span className="gold">进入 →</span>
      </span>
    </div>
  )
}
