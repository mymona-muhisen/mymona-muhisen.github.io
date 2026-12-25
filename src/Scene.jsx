import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { LOGO, NAME, letters, emboss, dotGeometry, sheet, paperZ, stampGeometry, PIN } from './geometry'
import { buildCity, STOPS, MARKS } from './city'
import { MOONS, page, bendLeaf, leafBack, binding, stories, drawPage, paperMaterial } from './book'
import { RADIUS, MIC, MIC_R, BARS, bar, level, loadHospital } from './ward'
import { drawPaper, SEAL, CLAUSE } from './paper'
import { play } from './sound'

const { lerp, clamp, damp } = THREE.MathUtils
const ease = t => t * t * (3 - 2 * t)
const part = (a, b, t) => clamp((t - a) / (b - a), 0, 1)
const bounce = t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375 }
const back = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2
const Y = [0, -10, -20, -30, -40, -50, -60], END = 6
const BG = ['#E8E4F8', '#4D408E', '#C9BFF0', '#2A2158', '#5B1638', '#0E4640', '#E8E4F8'].map(c => new THREE.Color(c))
const VIEW = 2 * 12 * Math.tan(THREE.MathUtils.degToRad(17.5))
const PRESS = 1.5
// The logo is centred together with its dot.
const LOGO_END = LOGO.dot[0] + LOGO.dot[2], LOGO_W = LOGO_END + LOGO.size[0] / 2, LOGO_X = (LOGO.size[0] / 2 - LOGO_END) / 2

/** Where each object stands, from the window's shape and the reading direction (1 = Arabic, -1 = English). */
function layout(aspect, dir, free, freeMap, freeBook, freeWard) {
  const W = VIEW * aspect, tall = aspect < 0.85
  const logo = Math.min(1.45, W * 0.84 / LOGO_W), name = Math.min(1.45, W * 0.86 / 5.2)
  const end = tall ? W * 0.62 / LOGO_W : Math.min(0.95, W * 0.36 / LOGO_W)
  // On phones the contract fills whatever is left between the header and the text.
  const top = VIEW / 2 - free[0], room = free[1] - free[0], fit = Math.min(0.86, W * 0.72 / 3.4, room / 5.5)
  const mapTop = VIEW / 2 - freeMap[0], mapRoom = freeMap[1] - freeMap[0]
  const bk = tall ? Math.min(W * 0.92 / 4.8, (freeBook[1] - freeBook[0]) / 3.9) : Math.min(1.3, W * 0.4 / 4.8)
  // On a short phone the moon hangs in the gap between the two header buttons.
  const sway = tall ? clamp(((freeBook[1] - freeBook[0]) / bk - 3.95) / 0.5, 0.12, 1) : 1
  const wd = tall ? Math.min(W * 0.98 / (2 * RADIUS), (freeWard[1] - freeWard[0]) / 23) : Math.min(0.235, W * 0.5 / (2 * RADIUS))
  return {
    ward: tall ? [0, VIEW / 2 - freeWard[1] + 9.6 * wd, wd] : [-dir * W * 0.215, -2.5 * wd, wd],
    sway, book: tall ? [0, VIEW / 2 - freeBook[1] + 1.1 * bk, bk] : [-dir * W * 0.21, -1.05 * bk, bk],
    map: tall ? [0, mapTop - mapRoom * 0.52, Math.min(W * 0.93 / 6.4, mapRoom / 4)] : [-dir * W * 0.2, 0, Math.min(1.05, W * 0.455 / 6.4)],
    logo: [LOGO_X * logo, tall ? 0.9 : 0.75, logo],
    name: [0, tall ? 1 : 0.95, name],
    paper: tall ? [0, top - room / 2, fit] : [-dir * Math.min(W * 0.23, 3.1), 0.05, Math.min(1.12, W * 0.36 / 3.4)],
    end: tall ? [LOGO_X * end, 2.25, end] : [-dir * W * 0.25 + LOGO_X * end, 0.3, end],
  }
}

export default function Scene({ copy, lang, warn, press, step, story, hero, note, timeline, reduced, onWarn, onSeal, onSealed, onStep, onStory, onNote }) {
  const { gl, scene, camera, size, setDpr } = useThree()
  const r = useRef({ sy: null, dir: lang === 'ar' ? 1 : -1, t: 0, pressT: -1, step: 0, from: 0, to: 0, flip: 1, hit: false, sealed: false, slow: 0, light: false }).current
  const logoRef = useRef(), endRef = useRef(), nameRef = useRef(), paper = useRef(), map = useRef(), trail = useRef(), marks = useRef(), eye = useRef(), book = useRef(), pops = useRef(), leaf = useRef(), halo = useRef(), ward = useRef(), turn3 = useRef(), ring = useRef(), dot = useRef(), mark = useRef(), stamp = useRef(), light = useRef(), wall = useRef()
  const geo = useMemo(() => ({ logo: letters(LOGO), name: letters(NAME, 0.4, 0.08), mark: emboss(), dot: dotGeometry(), sheet: sheet(), stamp: stampGeometry(), city: buildCity(), leg: new THREE.BoxGeometry(1, 0.075, 0.02).translate(0.5, 0, 0.012) }), [])
  const tale = useMemo(() => {
    const front = page(-1), tex = [0, 1, 2].map(() => [0, 1].map(() => { const t = new THREE.CanvasTexture(document.createElement('canvas')); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t }))
    const m = (n, e, side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ map: tex[n][e], roughness: 0.9, envMapIntensity: 0.6, side })
    const g = document.createElement('canvas'); g.width = g.height = 256
    const c = g.getContext('2d'), f = c.createRadialGradient(128, 128, 30, 128, 128, 128); f.addColorStop(0, 'rgba(255,170,226,.75)'); f.addColorStop(0.4, 'rgba(255,140,215,.25)'); f.addColorStop(1, 'rgba(255,120,210,0)'); c.fillStyle = f; c.fillRect(0, 0, 256, 256)
    return { tex, front, back: leafBack(front), first: page(1), second: page(-1), binding: binding(), pops: stories(),
      mats: { first: m(0, 0), second: m(0, 1), front: m(0, 1, THREE.FrontSide), back: m(0, 0, THREE.BackSide) },
      halo: new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(g), transparent: true, depthWrite: false, toneMapped: false }) }
  }, [])
  const barGeo = useMemo(bar, []), seat = useMemo(() => new THREE.Object3D(), [])
  const mat = useMemo(() => {
    const m = (color, o) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35, ...o })
    return { purple: m('#4D408E'), lilac: m('#DCD5F6'), pink: m('#FB5FD0', { emissive: '#FF9BE0', emissiveIntensity: 0, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.2 }), mark: m('#E23DB4'), folder: m('#5D4FA6'), city: m('#fff', { vertexColors: true, roughness: 0.6, clearcoat: 0.15 }), glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), white: m('#fff'), bars: new THREE.MeshBasicMaterial({ color: '#FFD66B', toneMapped: false }), cutout: paperMaterial(), card: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.7 }), back: m('#F1EDFB', { roughness: 0.9, clearcoat: 0 }) }
  }, [])
  const tex = useMemo(() => { const t = new THREE.CanvasTexture(document.createElement('canvas')); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }, [])

  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl), env = pm.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env; scene.environmentIntensity = 0.55
    return () => { env.dispose(); pm.dispose() }
  }, [gl, scene])
  useEffect(() => { drawPaper(tex.image, copy, lang, warn); tex.dispose(); tex.needsUpdate = true }, [copy, lang, warn, tex])
  useEffect(() => {
    tale.tex.forEach((pair, n) => pair.forEach((t, e) => {
      const fresh = !t.image.dataset.drawn; t.image.dataset.drawn = '1'
      drawPage(t.image, copy.stories[n], hero || copy.heroName, lang, n, e)
      t.repeat.x = lang === 'ar' ? 1 : -1; t.offset.x = lang === 'ar' ? 0 : 1 // the English book is mirrored, its text is not
      if (fresh) t.dispose(); t.needsUpdate = true
    }))
  }, [tale, copy, lang, hero])
  useEffect(() => { if (press) { r.pressT = 0; r.hit = false; r.sealed = false } }, [press, r])

  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler(), c: new THREE.Color() }), [])

  // Where the dot rests at each stop: position and radius.
  const rest = (i, L, out) => {
    if (i === 0) { const [x, y, s] = L.logo; out.set(x + LOGO.dot[0] * s, Y[0] + y + LOGO.dot[1] * s, 0); return LOGO.dot[2] * s }
    if (i === 1) { const [x, y, s] = L.name; out.set(x + NAME.dot[0] * s, Y[1] + y + NAME.dot[1] * s, 0.1); return NAME.dot[2] * s * 1.12 }
    if (i === 2) { const rad = 0.36; out.set(-r.dir * SEAL.x, SEAL.y, paperZ(SEAL.y) + rad); paper.current.localToWorld(out); return rad * L.paper[2] }
    if (i === 3) {
      const n = Math.min(2, Math.floor(r.step)), f = r.step - n, p = STOPS[n], q = STOPS[n + 1], k = ease(f), rad = 0.27
      out.set(lerp(p[0], q[0], k), lerp(p[1], q[1], k), 0.03 + rad * PIN + Math.sin(Math.PI * f) * (reduced ? 0 : 0.85)); map.current.localToWorld(out); return rad * L.map[2]
    }
    if (i === 4) {
      const a = MOONS[r.from], b = MOONS[r.to], k = ease(part(0.15, 0.95, r.flip))
      out.set(lerp(a[0], b[0], k) * L.sway, lerp(a[1], b[1], k), lerp(a[2], b[2], k) + (r.from === r.to ? 0 : Math.sin(Math.PI * k) * 0.35)); book.current.localToWorld(out); return 0.3 * L.book[2]
    }
    if (i === 5) { out.set(...MIC); if (!reduced) out.y += Math.sin(r.t * 1.5) * 0.12; ward.current.localToWorld(out); return MIC_R * L.ward[2] }
    const [x, y, s] = L.end; out.set(x + LOGO.dot[0] * s, Y[END] + y + LOGO.dot[1] * s, 0); return LOGO.dot[2] * s
  }

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), k = reduced ? 1000 : 7
    r.t += dt
    // On a device that stays under about 35 fps, draw fewer pixels.
    if (!r.light && r.t > 2.5 && document.hasFocus()) { r.slow = damp(r.slow, dtRaw > 0.028 ? 1 : 0, 1, dt); if (r.slow > 0.85) { r.light = true; setDpr(1) } }
    r.sy = r.sy === null ? window.scrollY : damp(r.sy, window.scrollY, reduced ? 1000 : 9, dt)
    r.dir = damp(r.dir, lang === 'ar' ? 1 : -1, reduced ? 1000 : 5, dt)
    const hold = timeline.current, unit = VIEW / size.height
    const L = layout(size.width / size.height, r.dir, [70 * unit, (hold.copyTop?.[0] ?? size.height * 0.6) * unit], [90 * unit, (hold.copyTop?.[1] ?? size.height * 0.6) * unit], [80 * unit, (hold.copyTop?.[2] ?? size.height * 0.6) * unit], [76 * unit, (hold.copyTop?.[3] ?? size.height * 0.6) * unit])
    let i = 0, u = 0
    if (hold.length === END + 1) {
      // A direct link stops exactly on a section's edge, which the eased scroll only ever approaches.
      while (i < END && r.sy + 1 >= hold[i + 1][0]) i++
      if (i < END && r.sy > hold[i][1]) u = part(hold[i][1], hold[i + 1][0], r.sy)
    }
    // The dot is heard where it touches down, unless a link is rushing past several stops.
    const at = i + u, was = r.at ?? at; r.at = at
    if (at !== was && Math.abs(window.scrollY - r.sy) < size.height * 1.2) {
      const crossed = x => (was < x) !== (at < x)
      if (crossed(i + 0.35)) play('bounce')
      for (const n of [i, i + 1]) if (n && crossed(n - 0.12)) play(n === 4 || n === 5 ? 'float' : 'bounce') // the moon and the microphone hang in the air
    }
    const j = Math.min(END, i + 1), over = i === END ? (r.sy - hold[END][0]) / size.height * VIEW : 0
    const camY = lerp(Y[i], Y[j], ease(u)) - over
    camera.position.set(0, camY, 12)
    light.current.position.set(-3.5, camY + 6, 7); light.current.target.position.set(0, camY, 0); light.current.target.updateMatrixWorld()
    wall.current.position.y = camY; wall.current.position.z = -1.1 - 3 * (1 - part(0, 0.9, Math.min(Math.abs(camY - Y[3]), Math.abs(camY - Y[5])) / 8))
    wall.current.material.opacity = 0.2 * part(1, 6, Math.abs(camY - Y[5])) // the hospital carries its own shadows
    tmp.c.copy(BG[i]).lerp(BG[j], ease(part(0.25, 0.75, u)))
    document.body.style.backgroundColor = '#' + tmp.c.getHexString()

    const px = reduced ? 0 : state.pointer.x, py = reduced ? 0 : state.pointer.y
    const place = (o, [x, y, s], st, tilt = 1) => {
      o.position.set(x, Y[st] + y, 0); o.scale.setScalar(s)
      o.rotation.y = damp(o.rotation.y, px * 0.16 * tilt, k, dt); o.rotation.x = damp(o.rotation.x, -py * 0.1 * tilt, k, dt)
      o.visible = Math.abs(Y[st] + y - camY) < 9
    }
    place(logoRef.current, L.logo, 0); place(nameRef.current, L.name, 1); place(endRef.current, L.end, END)
    const intro = !reduced && i === 0 && r.t < 2.4
    logoRef.current.children.forEach((c, n) => { c.position.y = intro ? (back(part(0.15 + n * 0.14, 0.85 + n * 0.14, r.t)) - 1) * 5 : 0 })

    // Pressing the seal
    let P = -1
    if (r.pressT >= 0) {
      r.pressT += dt / (reduced ? 0.3 : PRESS); P = Math.min(1, r.pressT)
      if (P >= 0.45 && !r.hit) { r.hit = true; r.sealed = true; onSealed(); play('seal') }
      if (P >= 1) r.pressT = -1
    }
    const kick = P > 0.42 && P < 0.7 ? Math.sin(part(0.42, 0.7, P) * Math.PI * 3) * (1 - part(0.42, 0.7, P)) : 0
    const pg = paper.current, [bx, by, bs] = L.paper
    pg.position.set(bx, Y[2] + by - kick * 0.06, -kick * 0.12); pg.scale.setScalar(bs)
    pg.rotation.set(-0.42 - py * 0.05, r.dir * 0.2 + px * 0.08, r.dir * 0.05 + kick * 0.01)
    pg.visible = Math.abs(pg.position.y - camY) < 9.5; pg.updateMatrixWorld()
    const go = P < 0 ? 0 : P < 0.6 ? ease(part(0, 0.3, P)) : 1 - ease(part(0.62, 1, P)), down = P < 0 ? 0 : ease(part(0.32, 0.45, P)) * (1 - ease(part(0.58, 0.74, P)))
    const sx = -r.dir * SEAL.x, float = reduced ? 0 : Math.sin(r.t * 1.6) * 0.05
    stamp.current.position.set(lerp(sx + r.dir * 1.6, sx, go), lerp(SEAL.y - 0.25, SEAL.y, go), lerp(0.45 + float, lerp(1.7, 0.3, down), go))
    stamp.current.rotation.set(lerp(-0.4, 0, go), lerp(r.dir * 1.05, 0, go), 0)

    // The map: English shows the same town mirrored
    const mg = map.current, [mx, my, ms] = L.map
    const before = r.step
    r.step = Math.abs(step - r.step) < 0.002 || reduced ? step : r.step + Math.sign(step - r.step) * Math.min(Math.abs(step - r.step), dt * (step < r.step ? 3.2 : 1.05))
    if (r.step === step && before !== step) play('step', { n: step })
    mg.position.set(mx, Y[3] + my, 0.4); mg.scale.set(ms * (Math.abs(r.dir) < 0.03 ? 0.03 : r.dir), ms, ms)
    mg.rotation.set(-0.82 - py * 0.05, 0, px * 0.07 + r.dir * 0.12); mg.visible = Math.abs(mg.position.y - camY) < 9; mg.updateMatrixWorld()
    trail.current.children.forEach((c, n) => { const k = ease(part(n, n + 1, r.step)); c.visible = k > 0.001; c.scale.x = Math.max(0.001, k * (n === 1 ? 1.9 : 2.3)) })
    marks.current.children.forEach((c, n) => { const k = reduced ? part(n + 0.5, n + 1, r.step) : back(part(n + 0.55, n + 1, r.step)); c.visible = r.step > n + 0.55; c.scale.setScalar(Math.max(0.001, k)) })

    // The book
    const bg = book.current, [kx, ky, ks] = L.book, open = i === 4 ? 1 - ease(part(0, 0.3, u)) : i === 3 ? part(0.55, 0.92, u) : 0
    if (r.flip >= 1 && r.to !== story) { r.from = r.to; r.to = story; r.flip = 0; play('page', { delay: reduced ? 0 : 0.36 }); if (!reduced) play('pop', { delay: 1.4 }) }
    r.flip = Math.min(1, r.flip + dt / (reduced ? 0.2 : 1.7))
    bg.position.set(kx, Y[4] + ky, 0.3); bg.scale.set(ks * (Math.abs(r.dir) < 0.03 ? 0.03 : r.dir), ks, ks)
    bg.rotation.set(-0.8 - py * 0.05, 0, px * 0.06 + r.dir * 0.07); bg.visible = Math.abs(bg.position.y - camY) < 9.5; bg.updateMatrixWorld()
    const fwd = r.to >= r.from, turn = part(0.2, 0.8, r.flip), a = Math.PI * (fwd ? ease(turn) : 1 - ease(turn)), M = tale.mats, T = tale.tex
    M.first.map = T[r.flip < (fwd ? 0.8 : 0.2) ? r.from : r.to][0]; M.second.map = T[r.flip < (fwd ? 0.2 : 0.8) ? r.from : r.to][1]
    M.front.map = T[fwd ? r.from : r.to][1]; M.back.map = T[fwd ? r.to : r.from][0]
    leaf.current.visible = r.from !== r.to && turn > 0 && turn < 1
    if (leaf.current.visible) { leaf.current.rotation.y = a; bendLeaf(tale.front, a) }
    pops.current.children.forEach((g, n) => {
      const last = g.children.length - 1
      g.children.forEach((c, l) => {
        const o = part(l * 0.12, 0.76 + l * 0.12, open), up = r.from === r.to ? 1 : n === r.to ? part(0.72 + (last - l) * 0.04, 0.9 + (last - l) * 0.05, r.flip) : n === r.from ? 1 - part(l * 0.03, 0.17 + l * 0.03, r.flip) : 0
        const v = n === r.to || n === r.from ? (reduced ? o * up : Math.max(0, (o >= 1 ? 1 : back(o)) * (up >= 1 ? 1 : n === r.to ? back(up) : ease(up)))) : 0
        c.visible = v > 0.01; c.scale.z = Math.max(0.001, v); c.rotation.x = (1 - Math.min(1, v)) * -0.9
      })
    })

    // The hospital: scrolling through its stop walks you around it
    if (!r.asked && (i >= 3 || r.t > 8)) { r.asked = true; loadHospital(gl, camera, scene).then(m => { r.model = m; turn3.current?.add(m) }).catch(() => {}) }
    const wg = ward.current, [wx, wy, ws] = L.ward, seen = hold.length === END + 1 ? part(hold[4][1], hold[5][1], r.sy) : 0
    wg.position.set(wx, Y[5] + wy, 0); wg.scale.setScalar(ws); wg.rotation.set(0.62 - py * 0.04, px * 0.08, 0)
    wg.visible = Math.abs(wg.position.y - camY) < 9.5; wg.updateMatrixWorld()
    turn3.current.rotation.y = r.dir * (reduced ? 0.5 : lerp(1.5, -0.5, seen))
    if (wg.visible) {
      r.loud = damp(r.loud ?? 0, note === 'rec' ? 1 : 0, 6, dt); r.calm = damp(r.calm ?? 0, note === 'ok' ? 1 : 0, 6, dt)
      for (let n = 0; n < BARS; n++) {
        const a = n / BARS * Math.PI * 2, h = lerp(lerp(0.12, 0.9, r.calm), level(n, reduced ? 1 : r.t), r.loud)
        seat.position.set(Math.cos(a) * 3, MIC[1], Math.sin(a) * 3); seat.scale.set(1, h, 1); seat.updateMatrix(); ring.current.setMatrixAt(n, seat.matrix)
      }
      ring.current.instanceMatrix.needsUpdate = true
    }

    // The dot
    const m = dot.current, ra = rest(i, L, tmp.a), rb = u > 0 ? rest(j, L, tmp.b) : ra
    if (u > 0) {
      const y0 = tmp.a.y - Y[i], y1 = tmp.b.y - Y[j], low = -2.6, top = y1 + 1.1
      let y
      if (u < 0.35) y = lerp(y0, low, part(0, 0.35, u) ** 2)
      else if (u < 0.7) y = lerp(low, top, 1 - (1 - part(0.35, 0.7, u)) ** 2)
      else if (u < 0.88) y = lerp(top, y1, part(0.7, 0.88, u) ** 2)
      else { const b = part(0.88, 1, u); y = y1 + b * (1 - b) * 0.6 }
      m.position.set(lerp(tmp.a.x, tmp.b.x, ease(part(0.1, 0.88, u))), camY + y, lerp(tmp.a.z, tmp.b.z, u) + Math.sin(Math.PI * part(0.05, 0.88, u)) * 1.6)
    } else m.position.copy(tmp.a)
    if (intro) m.position.y += (1 - bounce(part(0.75, 1.9, r.t))) * 6.5
    const rad = lerp(ra, rb, ease(u))
    const hit = Math.exp(-(((u - 0.35) / 0.035) ** 2)) * 0.32 + Math.exp(-(((u - 0.88) / 0.025) ** 2)) * 0.2 + (P > 0.36 && P < 0.5 ? 0.15 : 0)
    const near = i === 2 ? 1 - ease(part(0, 0.18, u)) : 0
    // It lies flat on whatever it leaves or lands on: the paper (2) or the map (3).
    const on = u < 0.5 ? i : j, facing = on !== 2 && on !== 3 ? 0 : u < 0.5 ? 1 - ease(part(0, 0.3, u)) : ease(part(0.7, 0.88, u))
    tmp.q.setFromEuler((on === 3 ? mg : pg).rotation); m.quaternion.identity().slerp(tmp.q, facing)
    m.scale.set(rad * (1 + hit * 0.5), rad * (1 - (facing > 0.5 ? -hit * 0.5 : hit)), rad * (facing > 0.5 ? 1 - hit : 1 + hit * 0.5))
    const melt = r.sealed ? (P >= 0 ? ease(part(0.44, 0.52, P)) : 1) * near : 0
    m.morphTargetInfluences[0] = melt
    const moon = i === 4 ? 1 - ease(part(0, 0.3, u)) : i === 3 ? ease(part(0.6, 0.95, u)) : 0
    mat.pink.emissiveIntensity = moon * 0.45 + (i === 5 ? (r.loud ?? 0) * (1 - u) * (0.3 + 0.15 * Math.sin(r.t * 8)) : 0); halo.current.visible = moon > 0.01; tale.halo.opacity = moon
    halo.current.position.copy(m.position).setZ(m.position.z - rad * 0.6); halo.current.scale.setScalar(rad * 6.5)
    const pin = i === 3 ? 1 - ease(part(0, 0.2, u)) : i === 2 ? ease(part(0.55, 0.85, u)) : 0
    m.morphTargetInfluences[1] = pin; eye.current.visible = pin > 0.02; eye.current.scale.setScalar(0.4 * pin + 0.001)
    mark.current.visible = melt > 0.5; mark.current.scale.set(0.27, 0.27, 0.4 * part(0.5, 1, melt) + 0.001)
  })

  const cursor = v => () => { document.body.style.cursor = v }
  const hover = { onPointerOver: cursor('pointer'), onPointerOut: cursor('') }
  const click = f => e => { e.stopPropagation(); f() }
  const Letters = ({ g, m, refer }) => <group ref={refer}>{g.map((x, n) => <mesh key={n} geometry={x} material={m} castShadow receiveShadow />)}</group>
  const parts = useMemo(() => <>
    {Letters({ g: geo.logo, m: mat.purple, refer: logoRef })}
    {Letters({ g: geo.name, m: mat.lilac, refer: nameRef })}
    {Letters({ g: geo.logo, m: mat.purple, refer: endRef })}
  </>, [geo, mat])
  return <>
    <directionalLight ref={light} intensity={2.3} castShadow shadow-mapSize={[1536, 1536]} shadow-radius={7} shadow-bias={-0.0004} shadow-normalBias={0.03}
      shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-far={24} />
    <mesh ref={wall} position-z={-1.1} receiveShadow raycast={() => null}><planeGeometry args={[60, 30]} /><shadowMaterial color="#2A2158" opacity={0.2} /></mesh>
    {parts}
    <group ref={paper}>
      <mesh position-z={-0.16} material={mat.folder} castShadow receiveShadow><boxGeometry args={[3.8, 5.2, 0.12]} /></mesh>
      <mesh position-z={-0.07} rotation-z={0.03} geometry={geo.sheet} material={mat.back} receiveShadow />
      <mesh geometry={geo.sheet} receiveShadow castShadow onClick={e => { if (e.uv.y < CLAUSE.top && e.uv.y > CLAUSE.bottom) click(onWarn)(e) }}
        onPointerMove={e => cursor(e.uv.y < CLAUSE.top && e.uv.y > CLAUSE.bottom ? 'pointer' : '')()} onPointerOut={cursor('')}>
        <meshStandardMaterial map={tex} roughness={0.85} envMapIntensity={0.6} />
      </mesh>
      <group ref={stamp} scale={0.8} onClick={click(onSeal)} {...hover}>
        <mesh geometry={geo.stamp.handle} material={mat.purple} castShadow /><mesh geometry={geo.stamp.base} material={mat.lilac} castShadow />
      </group>
    </group>
    <group ref={map} onClick={click(onStep)} {...hover}>
      <mesh geometry={geo.city.solid} material={mat.city} castShadow receiveShadow />
      <mesh geometry={geo.city.glow} material={mat.glow} />
      <mesh geometry={geo.city.crash} material={mat.city} position={[STOPS[0][0], STOPS[0][1], 0]} castShadow receiveShadow />
      <group ref={trail}>{[0, Math.PI / 2, Math.PI].map((a, n) => <mesh key={n} geometry={geo.leg} material={mat.pink} position={[...STOPS[n], 0]} rotation-z={a} />)}</group>
      <group ref={marks}>{geo.city.marks.map((g, n) => <mesh key={n} geometry={g} material={mat.city} position={[...MARKS[n], 0.08]} castShadow receiveShadow />)}</group>
    </group>
    <group ref={book} onClick={click(onStory)} {...hover}>
      <mesh geometry={tale.binding} material={mat.card} castShadow receiveShadow />
      <mesh geometry={tale.first} material={tale.mats.first} receiveShadow />
      <mesh geometry={tale.second} material={tale.mats.second} receiveShadow />
      <group ref={leaf}><mesh geometry={tale.front} material={tale.mats.front} castShadow frustumCulled={false} /><mesh geometry={tale.back} material={tale.mats.back} frustumCulled={false} /></group>
      <group ref={pops}>{tale.pops.map((ls, n) => <group key={n}>{ls.map((l, k) => <mesh key={k} geometry={l.geo} material={mat.cutout} position={[0, l.y, 0.1]} castShadow receiveShadow />)}</group>)}</group>
    </group>
    <group ref={ward}>
      <group ref={turn3} />
      <instancedMesh ref={ring} args={[barGeo, mat.bars, BARS]} frustumCulled={false} raycast={() => null} />
      <mesh position={[0, 0.5, 0]} onClick={click(onNote)} {...hover}><cylinderGeometry args={[RADIUS, RADIUS, 1.2, 24]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>
    </group>
    <mesh ref={halo} material={tale.halo} raycast={() => null}><planeGeometry /></mesh>
    <mesh ref={dot} args={[geo.dot, mat.pink]} castShadow receiveShadow frustumCulled={false} {...hover}
      onClick={click(() => { const y = window.scrollY, h = timeline.current; const at = n => h.length === END + 1 && y >= h[n][0] - 60 && y <= h[n][1]; if (at(2)) onSeal(); else if (at(3)) onStep(); else if (at(4)) onStory(); else if (at(5)) onNote(); else { const n = h.find(x => x[0] > y + 20); window.scrollTo({ top: n ? n[0] + 4 : 0, behavior: reduced ? 'auto' : 'smooth' }) } })}>
      <mesh ref={mark} geometry={geo.mark} material={mat.mark} position={[0, 0, -0.7]} />
      <mesh ref={eye} material={mat.white} position={[0, -0.56, 0.52]} raycast={() => null}><sphereGeometry args={[1, 32, 24]} /></mesh>
    </mesh>
  </>
}
