// Short sounds made in the browser: nothing to download, and nothing plays until the visitor turns them on.
const SCALE = [0, 2, 4, 7, 9, 12], note = n => 293.66 * 2 ** (SCALE[n % SCALE.length] / 12) // D major, five notes
let ctx, master, on = false
export const canPlay = typeof AudioContext !== 'undefined'

const noises = new WeakMap()
function noise(c) {
  if (!noises.has(c)) {
    const b = c.createBuffer(1, c.sampleRate * 0.6, c.sampleRate), d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    noises.set(c, b)
  }
  const s = c.createBufferSource(); s.buffer = noises.get(c); return s
}
// Every sound rises in a few milliseconds and fades to nothing, so none of them clicks.
function env(c, out, t, peak, attack, length) {
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + length)
  g.connect(out); return g
}
function tone(c, out, t, { from, to = from, bend = 0.06, peak, attack = 0.004, length, type = 'sine' }) {
  const o = c.createOscillator(); o.type = type
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + bend)
  o.connect(env(c, out, t, peak, attack, length)); o.start(t); o.stop(t + length)
}
function hiss(c, out, t, { from, to = from, q = 0.8, peak, attack = 0.002, length }) {
  const s = noise(c), f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length)
  s.connect(f).connect(env(c, out, t, peak, attack, length)); s.start(t, Math.random() * 0.05); s.stop(t + length)
}
const bell = (c, out, t, f, peak, length) => { tone(c, out, t, { from: f, peak, attack: 0.006, length }); tone(c, out, t, { from: f * 2, peak: peak * 0.25, attack: 0.004, length: length * 0.5 }) }

export const SOUNDS = {
  bounce: (c, o, t) => { tone(c, o, t, { from: 420, to: 210, peak: 0.24, length: 0.16 }); hiss(c, o, t, { from: 1400, peak: 0.05, length: 0.03 }) },
  float: (c, o, t) => { bell(c, o, t, note(3), 0.1, 0.7); bell(c, o, t + 0.09, note(5), 0.09, 0.9) },
  seal: (c, o, t) => { tone(c, o, t, { from: 230, to: 95, bend: 0.09, peak: 0.42, attack: 0.003, length: 0.3 }); hiss(c, o, t, { from: 1100, to: 300, peak: 0.34, length: 0.12 }) },
  step: (c, o, t, n) => bell(c, o, t, note(n), 0.17, 0.5),
  warn: (c, o, t) => { bell(c, o, t, note(2), 0.13, 0.3); bell(c, o, t + 0.13, note(0), 0.15, 0.45) },
  page: (c, o, t) => { hiss(c, o, t, { from: 900, to: 3400, q: 0.7, peak: 0.38, attack: 0.2, length: 0.5 }); hiss(c, o, t + 0.46, { from: 1500, to: 700, peak: 0.4, length: 0.07 }) },
  pop: (c, o, t) => tone(c, o, t, { from: 380, to: 620, bend: 0.04, peak: 0.2, length: 0.11 }),
  key: (c, o, t) => hiss(c, o, t, { from: 2100 + Math.random() * 700, q: 1.6, peak: 0.24, attack: 0.001, length: 0.03 }),
  mic: (c, o, t) => tone(c, o, t, { from: note(0), to: note(3), bend: 0.07, peak: 0.15, length: 0.2 }),
  done: (c, o, t) => [0, 2, 5].forEach((n, k) => bell(c, o, t + k * 0.08, note(n), 0.12, 0.6)),
}

/** Plays a sound now, or `delay` seconds from now. Does nothing while the sound is off. */
export function play(name, { delay = 0, n = 0 } = {}) {
  if (on && ctx.state === 'running') SOUNDS[name](ctx, master, ctx.currentTime + delay, n)
}
/** Call it from a click: browsers only allow sound after one. */
export async function setSound(next) {
  on = next
  if (on && !ctx) {
    ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination)
    document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend(); else if (on) ctx.resume() })
  }
  if (!ctx) return
  master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.008)
  if (on) { await ctx.resume(); play('bounce', { delay: 0.05 }) }
}
