let ctx: AudioContext | null = null

function tone(freq: number, start: number, dur: number, vol: number) {
  if (!ctx) return
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = 'sine'
  o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, ctx.currentTime + start)
  g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + start + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur)
  o.connect(g).connect(ctx.destination)
  o.start(ctx.currentTime + start)
  o.stop(ctx.currentTime + start + dur + 0.05)
}

function play(notes: [freq: number, start: number, dur: number][], vol = 0.12) {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    for (const [f, s, d] of notes) tone(f, s, d, vol)
  } catch {
    // 浏览器不支持或被禁止时静默
  }
}

export const sounds = {
  tick: () => play([[740, 0, 0.12]], 0.08),
  /** 抢答倒数完、出题的那一下 */
  go: () => play([[988, 0, 0.32]], 0.12),
  timeUp: () => play([[523, 0, 0.18], [392, 0.18, 0.5]], 0.14),
  correct: () => play([[660, 0, 0.12], [880, 0.1, 0.22]]),
  wrong: () => play([[220, 0, 0.3]], 0.1),
  triple: () => play([[523, 0, 0.14], [659, 0.12, 0.14], [784, 0.24, 0.14], [1047, 0.36, 0.4]]),
  reveal: () => play([[587, 0, 0.1], [784, 0.08, 0.3]], 0.1),
  buzz: () => play([[880, 0, 0.08], [1175, 0.07, 0.3]], 0.16),
}
