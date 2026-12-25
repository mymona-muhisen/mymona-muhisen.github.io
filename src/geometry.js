import * as THREE from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import data from './outlines.json'
export const LOGO = data.logo, NAME = data.name
const v2 = p => new THREE.Vector2(p[0], p[1])

export function letters({ shapes }, depth = 0.42, bevel = 0.1) {
  return shapes.map(s => {
    const shape = new THREE.Shape(s.outer.map(v2))
    shape.holes = s.holes.map(h => new THREE.Path(h.map(v2)))
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 6 })
    g.translate(0, 0, -depth / 2)
    return toCreasedNormals(g, 0.7)
  })
}
export const emboss = () => mergeGeometries(letters(LOGO, 0.2, 0.07))

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
// Normals across the sphere's seam have to agree, or a line shows on the wax.
function seamless(g, w, h) {
  g.computeVertexNormals()
  const n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3()
  for (let r = 0; r <= h; r++) {
    const i = r * (w + 1), j = i + w
    a.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, j)).normalize()
    n.setXYZ(i, a.x, a.y, a.z); n.setXYZ(j, a.x, a.y, a.z)
  }
  for (let k = 0; k <= w; k++) { n.setXYZ(k, 0, 0, 1); n.setXYZ(h * (w + 1) + k, 0, 0, -1) }
}
export const PIN = 2.6 // distance from the pin's centre to its tip, in head radii
const PIN_EDGE = Math.PI - Math.acos(1 / PIN)
const clampTail = t => Math.max(0, (t * Math.PI - PIN_EDGE) / (Math.PI - PIN_EDGE))
/** A slightly hand-made ball that morphs into a pressed wax seal facing +z, or a map pin standing on -z. */
export function dotGeometry(w = 96, h = 72) {
  const ball = new THREE.SphereGeometry(1, w, h).rotateX(Math.PI / 2)
  const seal = ball.clone(), pin = ball.clone(), tip = pin.attributes.position, p = ball.attributes.position, q = seal.attributes.position
  for (let r = 0; r <= h; r++) for (let k = 0; k <= w; k++) {
    const i = r * (w + 1) + k, x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = Math.atan2(y, x), t = r / h
    // Map pin: a round head whose sides run straight down to a point.
    const a = Math.min(t * Math.PI, PIN_EDGE), s = clampTail(t), pr = Math.sin(a) * (1 - s), pz = Math.cos(a) * (1 - s) - PIN * s
    tip.setXYZ(i, Math.cos(f) * pr, Math.sin(f) * pr, pz)
    const lump = 1 + 0.025 * Math.sin(3 * f + 0.6) * Math.sin(Math.PI * t) + 0.015 * Math.sin(2 * f)*Math.sin(Math.PI * t)
    p.setXYZ(i, x * lump, y * lump, z)
    const wob = 1 + 0.05 * Math.sin(3 * f + 1) + 0.04 * Math.sin(5 * f + 2.2) + 0.025 * Math.sin(8 * f)
    let rad, ht
    if (t < 0.45) { rad = 0.95 * (t / 0.45); ht = 0.3 }
    else if (t < 0.85) { const a = ((t - 0.45) / 0.4) * Math.PI; rad = (1.2 - 0.25 * Math.cos(a)) ; ht = 0.3 + 0.27 * Math.sin(a) - 0.28 * smooth(0.5, 1, a / Math.PI); rad *= 1 + (wob - 1) * smooth(0, 1, a / Math.PI) }
    else { rad = 1.45 * wob * (1 - (t - 0.85) / 0.15); ht = 0 }
    q.setXYZ(i, Math.cos(f) * rad, Math.sin(f) * rad, ht - 1)
  }
  seamless(ball, w, h); seamless(seal, w, h); seamless(pin, w, h)
  ball.morphAttributes.position = [seal.attributes.position, pin.attributes.position]
  ball.morphAttributes.normal = [seal.attributes.normal, pin.attributes.normal]
  return ball
}
export const PAPER = [3.4, 4.8]
export const paperZ = y => 0.07 * (y / 2.4) ** 2
export function sheet() {
  const g = new THREE.PlaneGeometry(PAPER[0], PAPER[1], 1, 24), p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, paperZ(p.getY(i)))
  g.computeVertexNormals(); return g
}
export function stampGeometry() {
  const c = new THREE.CatmullRomCurve3([[0.0, 2.05], [0.2, 2.02], [0.36, 1.82], [0.34, 1.55], [0.19, 1.25], [0.16, 0.95], [0.24, 0.62], [0.5, 0.42]].map(([x, y]) => new THREE.Vector3(x, y, 0)))
  const pts = c.getPoints(60).map(v => new THREE.Vector2(Math.max(0, v.x), v.y)).reverse()
  const base = [[0, 0], [0.56, 0], [0.62, 0.05], [0.62, 0.3], [0.56, 0.36], [0.5, 0.42]].map(v2)
  return {
    handle: new THREE.LatheGeometry(pts, 64).rotateX(Math.PI / 2),
    base: toCreasedNormals(new THREE.LatheGeometry(base, 64).rotateX(Math.PI / 2), 0.6),
  }
}
