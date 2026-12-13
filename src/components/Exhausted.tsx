export function Exhausted({ onReshuffle, what = '题' }: { onReshuffle: () => void; what?: string }) {
  return (
    <div className="empty">
      <p className="empty__title">这个范围的{what}都出过了</p>
      <p className="muted">换个筛选条件，或者把这个范围重洗一遍再玩。</p>
      <div className="row">
        <button type="button" className="btn btn-lg btn-gold" onClick={onReshuffle}>
          重洗这个范围
        </button>
        <a className="btn btn-lg" href="#/">
          换个游戏
        </a>
      </div>
    </div>
  )
}
