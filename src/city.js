import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Everything lies on the x/y plane with z up, so it shares the paper's convention.
export const MAP = [6.4, 5.1]
export const STOPS = [[-0.95, -0.8], [1.35, -0.8], [1.35, 1.1], [-0.95, 1.1]]
const XS = [[-3.1, -1.17], [-0.73, 1.13], [1.57, 3.1]], YS = [[-2.45, -1.02], [-0.58, 0.88], [1.32, 2.45]]
const PLATE = 0.08

let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const paint = (g, color) => {
  g = g.index ? g.toNonIndexed() : g
  const c = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i)
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g
}
/** A box standing on height z. */
const box = (x, y, z, w, d, h, color, round = 0) => paint((round ? new RoundedBoxGeometry(w, d, h, 3, round) : new THREE.BoxGeometry(w, d, h)).translate(x, y, z + h / 2), color)

function town() {
  const solid = [box(0, 0, -0.3, MAP[0], MAP[1], 0.3, '#3D3275', 0.08)], glow = []
  XS.forEach(([x0, x1], i) => YS.forEach(([y0, y1], j) => {
    const w = x1 - x0, d = y1 - y0
    solid.push(box((x0 + x1) / 2, (y0 + y1) / 2, 0, w, d, PLATE, i === 1 && j === 1 ? '#6C5FBE' : '#5647A3', 0.035))
    if (i === 1 && j === 1) { // park
      for (let k = 0; k < 9; k++) {
        const x = x0 + 0.25 + (k % 3) * (w - 0.5) / 2 + (rnd() - 0.5) * 0.2, y = y0 + 0.25 + Math.floor(k / 3) * (d - 0.5) / 2 + (rnd() - 0.5) * 0.15, s = 0.13 + rnd() * 0.07
        solid.push(box(x, y, PLATE, 0.04, 0.04, 0.12, '#4D408E'))
        solid.push(paint(new THREE.IcosahedronGeometry(s, 3).translate(x, y, PLATE + 0.1 + s), k % 2 ? '#9C8FE0' : '#8779D6'))
      }
      return
    }
    const site = (i === 2 && j !== 1) || (i === 0 && j === 2) // kept clear for a landmark
    const nx = Math.round(w / 0.62), ny = 2
    for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) {
      if (site || rnd() < 0.12) continue
      const cw = w / nx, cd = d / ny, bw = cw * (0.62 + rnd() * 0.18), bd = cd * (0.6 + rnd() * 0.18), h = (j === 0 ? 0.22 : 0.35) + rnd() * (j === 0 ? 0.25 : 0.6)
      const x = x0 + cw * (a + 0.5), y = y0 + cd * (b + 0.5)
      solid.push(box(x, y, PLATE, bw, bd, h, ['#B9ACEE', '#A496E4', '#CDC3F4', '#9183D8'][Math.floor(rnd() * 4)], 0.03))
      for (let r = 0; r < Math.floor(h / 0.17); r++) for (let q = 0; q < 3; q++) if (rnd() < 0.45)
        glow.push(box(x + (q - 1) * bw * 0.28, y - bd / 2, PLATE + 0.07 + r * 0.17, bw * 0.15, 0.012, 0.075, '#FFE6A8'))
    }
  }))
  const lane = '#7E71C8'
  for (const y of [-0.8, 1.1]) for (let x = -3; x < 3.1; x += 0.3) solid.push(box(x, y, 0, 0.14, 0.025, 0.006, lane))
  for (const x of [-0.95, 1.35]) for (let y = -2.35; y < 2.5; y += 0.3) solid.push(box(x, y, 0, 0.025, 0.14, 0.006, lane))
  return { solid: mergeGeometries(solid), glow: mergeGeometries(glow) }
}

function car(color) {
  const wheel = (x, y) => paint(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 20).translate(x, y, 0.065), '#1E1742')
  return mergeGeometries([
    box(0, 0, 0.05, 0.66, 0.32, 0.14, color, 0.05), box(-0.03, 0, 0.17, 0.36, 0.27, 0.13, '#F4F0FF', 0.045),
    wheel(-0.2, -0.15), wheel(0.2, -0.15), wheel(-0.2, 0.15), wheel(0.2, 0.15),
  ])
}
const flat = (pts, depth, color) => paint(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth, bevelEnabled: false }), color)
const upright = g => g.rotateX(Math.PI / 2) // drawn in x/y, then stood up to face the viewer

// The signed decision: a page with a QR block on it.
function report() {
  const parts = [box(0, 0.05, 0, 1.1, 0.3, 0.07, '#8779D6', 0.03), box(0, 0.05, 0.07, 0.86, 0.06, 1.12, '#FFFDFE', 0.02)]
  const ink = (x, z, w, h, c = '#2A2158') => parts.push(box(x, 0.012, z, w, 0.02, h, c))
  ink(0.12, 1.02, 0.46, 0.07, '#4D408E'); ink(0, 0.9, 0.68, 0.03, '#A79CD6'); ink(0.06, 0.82, 0.56, 0.03, '#A79CD6'); ink(0, 0.74, 0.68, 0.03, '#A79CD6')
  const n = 9, s = 0.052, corner = (a, b) => a < 3 && b < 3
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
    const eye = [[a, b], [n - 1 - a, b], [a, n - 1 - b]].find(([p, q]) => corner(p, q))
    if (eye ? !(eye[0] === 1 && eye[1] === 1) : rnd() < 0.48) ink((a - 4) * s, 0.62 - b * s, s, s)
  }
  return mergeGeometries(parts)
}
function insurer() {
  const sh = new THREE.Shape(); sh.moveTo(0, 0.34); sh.quadraticCurveTo(0.16, 0.25, 0.29, 0.25); sh.quadraticCurveTo(0.31, -0.14, 0, -0.34); sh.quadraticCurveTo(-0.31, -0.14, -0.29, 0.25); sh.quadraticCurveTo(-0.16, 0.25, 0, 0.34)
  const shield = paint(upright(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 20 })).translate(0, 0.04, 1.1), '#FFD66B')
  const parts = [box(0, 0, 0, 1.1, 0.72, 0.1, '#8779D6', 0.03), box(0, 0.05, 0.1, 0.94, 0.52, 0.56, '#CDC3F4', 0.03), box(0, 0, 0.66, 1.06, 0.66, 0.09, '#F4F0FF', 0.03), shield]
  for (let k = 0; k < 4; k++) parts.push(paint(new THREE.CylinderGeometry(0.05, 0.05, 0.56, 20).rotateX(Math.PI / 2).translate(-0.39 + k * 0.26, -0.27, 0.38), '#F4F0FF'))
  return mergeGeometries(parts)
}
function settled() {
  const tick = upright(flat([[-0.3, 0.02], [-0.19, 0.13], [-0.07, 0.01], [0.2, 0.3], [0.31, 0.19], [-0.07, -0.2]], 0.09, '#FFD66B')).translate(0, 0.34, 0.78)
  return mergeGeometries([paint(new THREE.CylinderGeometry(0.58, 0.62, 0.1, 48).rotateX(Math.PI / 2).translate(0, 0, 0.05), '#8779D6'), car('#CDC3F4').translate(0, -0.08, 0.1), box(0, 0.38, 0.08, 0.05, 0.05, 0.55, '#F4F0FF'), tick])
}
function crash() {
  const star = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, r = k % 2 ? 0.2 : 0.4 + (k % 4 ? 0.09 : 0); star.push([Math.cos(a) * r, Math.sin(a) * r]) }
  return mergeGeometries([
    car('#CDC3F4').rotateZ(0.32).translate(-0.47, 0.05, 0), car('#8FD3F2').rotateZ(2.2).translate(0.27, 0.34, 0),
    flat(star, 0.015, '#FFD66B').translate(-0.03, 0.02, 0.012),
  ])
}
export const buildCity = () => ({ ...town(), crash: crash(), marks: [report(), insurer(), settled()] })
export const MARKS = [[2.32, -1.72], [2.32, 1.85], [-2.1, 1.85]]
