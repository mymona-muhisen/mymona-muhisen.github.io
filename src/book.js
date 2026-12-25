import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Same convention as the paper and the map: the open book lies on x/y, z is up, the spine runs along y.
export const PAGE = 2.3
export const MOONS = [[1.0, 0.85, 2.35], [-1.25, 0.9, 2.5], [0.95, 0.85, 2.4]]
/** Height of an open page at distance d from the spine. */
export const rise = d => 0.17 * (1 - Math.exp(-d * 7)) - 0.025 * d
const SEG = 28

const paint = (g, color) => {
  g = g.index ? g.toNonIndexed() : g
  const c = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i)
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g
}
/** One page surface. side 1 is the page at +x, -1 the page at -x. */
export function page(side) {
  const g = new THREE.PlaneGeometry(PAGE, PAGE, SEG, 1), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + side * PAGE / 2; p.setXYZ(i, x, p.getY(i), rise(Math.abs(x)) + 0.004) }
  g.computeVertexNormals(); return g
}
/** The turning leaf, in its own frame: hinged at x = 0, lying towards -x, angle a from 0 to PI. */
export function bendLeaf(g, a) {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const d = Math.abs(p.getX(i)); p.setZ(i, (rise(d) + 0.012) * Math.cos(a) - Math.sin(a) * 0.5 * (d / PAGE) ** 2) }
  p.needsUpdate = true; g.computeVertexNormals()
}
/** The back of the leaf reads the other way round. */
export function leafBack(g) { const b = g.clone(), uv = b.attributes.uv.clone(); for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); b.setAttribute('uv', uv); b.setAttribute('position', g.attributes.position); b.setAttribute('normal', g.attributes.normal); return b }

/** Paper that keeps its colour when it stands facing away from the light. */
export function paperMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.6 })
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * 0.38;') }
  return m
}
export function binding() {
  const block = s => {
    const sh = new THREE.Shape(); sh.moveTo(0, -0.06)
    for (let i = 0; i <= SEG; i++) { const d = i / SEG * PAGE; sh.lineTo(d, rise(d)) }
    sh.lineTo(PAGE, -0.06)
    const g = new THREE.ExtrudeGeometry(sh, { depth: PAGE, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, PAGE / 2, 0)
    return paint(s > 0 ? g : g.rotateZ(Math.PI), '#EFE6F2')
  }
  return mergeGeometries([block(1), block(-1), paint(new RoundedBoxGeometry(PAGE * 2 + 0.22, PAGE + 0.22, 0.1, 3, 0.04).translate(0, 0, -0.11), '#B8325F')])
}

// Paper cut-outs, drawn in x/height and stood up on the page.
const cut = (shape, color, y, depth = 0.035, x = 0, z = 0) => paint(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 }).rotateX(Math.PI / 2).translate(x, y, z), color)
const poly = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))
const land = (f, w = 2.1) => { const pts = [[w, 0], [-w, 0]]; for (let i = 0; i <= 70; i++) { const x = -w + i / 70 * 2 * w; pts.push([x, Math.max(0.02, f(x))]) } return poly(pts.reverse()) }
const disc = (r, sx = 1) => { const s = new THREE.Shape(); s.absellipse(0, 0, r * sx, r, 0, Math.PI * 2); return s }
const rect = (w, h) => poly([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]])
const tri = (w, h) => poly([[-w / 2, 0], [w / 2, 0], [0, h]])
const star = r => poly(Array.from({ length: 10 }, (_, k) => { const a = k / 10 * Math.PI * 2 + Math.PI / 2, q = k % 2 ? r * 0.45 : r; return [Math.cos(a) * q, Math.sin(a) * q] }))
const round = (y, list) => list.map(([x, z, r, c, d = 0.035]) => cut(disc(r), c, y, d, x, z))
const hero = (x, y, z = 0) => [
  cut(poly([[-0.05, 0.33], [0.06, 0.33], [-0.02, 0.02], [-0.27, 0.06]]), '#C62F62', y + 0.02, 0.03, x, z),
  cut(poly([[-0.09, 0.09], [0.09, 0.09], [0.065, 0.34], [-0.065, 0.34]]), '#4D408E', y - 0.02, 0.03, x, z),
  cut(rect(0.05, 0.1), '#2A2158', y - 0.02, 0.03, x - 0.045, z), cut(rect(0.05, 0.1), '#2A2158', y - 0.02, 0.03, x + 0.045, z),
  cut(disc(0.135), '#4A2740', y, 0.03, x, z + 0.47), cut(disc(0.11), '#F3C9A5', y - 0.03, 0.03, x + 0.015, z + 0.44),
]
const layers = (...ls) => ls.map(([y, parts]) => ({ y, geo: mergeGeometries(parts.flat()) }))
const stars = (y, list) => list.map(([x, z, r]) => cut(star(r), '#FFD66B', y, 0.03, x, z))

export function stories() {
  const tree = (x, h, c) => [cut(rect(0.06, h * 0.4), '#5B3A56', 0, 0.03, x), cut(tri(h * 0.55, h * 0.55), c, -0.01, 0.03, x, h * 0.25), cut(tri(h * 0.42, h * 0.45), c, -0.03, 0.03, x, h * 0.55)]
  const tower = (x, w, h, y = 0) => [cut(rect(w, h), '#F1E9FF', y, 0.05, x), cut(tri(w * 1.35, w * 1.5), '#C62F62', y - 0.01, 0.05, x, h), cut(rect(w * 0.28, w * 0.5), '#6C5FBE', y - 0.02, 0.05, x, h * 0.62)]
  const wave = (a, h, p) => land(x => h + a * Math.sin(x * 5 + p) + a * 0.4 * Math.sin(x * 11 + p))
  return [
    layers( // a quiet night
      [0.95, [cut(land(x => 0.75 + 0.3 * Math.sin(x * 1.7 + 0.6) + 0.1 * Math.sin(x * 4)), '#6C5FBE', 0), ...stars(0.02, [[-1.6, 1.62, 0.1], [-0.75, 1.95, 0.07], [0.05, 1.6, 0.08], [1.85, 1.5, 0.08]])]],
      [0.5, [cut(land(x => 0.42 + 0.17 * Math.cos(x * 2.1 - 0.5)), '#8F80DA', 0), ...tree(-1.7, 1.15, '#4E8F86'), ...tree(-1.2, 0.9, '#65AB9C'), ...tree(1.65, 1.05, '#4E8F86')]],
      [0.05, [cut(land(x => 0.13 + 0.06 * Math.sin(x * 2.6)), '#B3A6EE', 0), cut(rect(0.95, 0.72), '#FFF3E4', -0.02, 0.05, 0.35, 0.05), cut(tri(1.3, 0.55), '#C62F62', -0.04, 0.05, 0.35, 0.75), cut(rect(0.24, 0.4), '#7A3B62', -0.04, 0.05, 0.12, 0.05), cut(rect(0.26, 0.26), '#FFD66B', -0.04, 0.05, 0.56, 0.32), cut(rect(0.12, 0.3), '#7A3B62', 0, 0.05, 0.72, 0.95), ...hero(-0.75, -0.05, 0.1)]],
    ),
    layers( // courage
      [0.95, [cut(poly([[-2.1, 0], [2.1, 0], [2.1, 0.5], [1.55, 1.25], [1.15, 0.8], [0.5, 1.6], [-0.3, 0.7], [-1.05, 1.35], [-1.7, 0.6], [-2.1, 0.8]]), '#8F80DA', 0), cut(poly([[0.5, 1.6], [0.74, 1.3], [0.55, 1.34], [0.42, 1.24], [0.32, 1.4]]), '#fff', -0.02), cut(poly([[-1.05, 1.35], [-0.83, 1.1], [-1.0, 1.13], [-1.12, 1.05], [-1.23, 1.17]]), '#fff', -0.02)]],
      [0.5, [cut(land(x => 0.32 + 0.3 * Math.exp(-((x - 0.7) ** 2) * 1.6)), '#6C5FBE', 0), cut(rect(1.1, 0.6), '#DCD0FA', -0.01, 0.05, 0.75, 0.4), ...tower(0.2, 0.32, 1.1, -0.03), ...tower(1.3, 0.32, 1.0, -0.03), ...tower(0.75, 0.4, 1.4, -0.02), cut(disc(0.17), '#6C5FBE', -0.05, 0.05, 0.75, 0.52)]],
      [0.05, [cut(land(x => 0.12 + 0.28 * Math.exp(-((x + 1.1) ** 2) * 2.2)), '#65AB9C', 0), ...round(-0.02, [[1.1, 0.16, 0.17, '#fff'], [1.35, 0.22, 0.22, '#fff'], [1.62, 0.16, 0.17, '#fff'], [0.15, 0.12, 0.12, '#fff'], [0.34, 0.16, 0.15, '#fff'], [0.53, 0.12, 0.12, '#fff']]), ...hero(-1.05, -0.05, 0.36)]],
    ),
    layers( // friendship
      [0.95, [cut(wave(0.05, 0.5, 0), '#5AA0DC', 0), ...round(0.02, [[-1.5, 1.45, 0.17, '#fff'], [-1.25, 1.53, 0.22, '#fff'], [-0.98, 1.45, 0.17, '#fff'], [1.5, 1.05, 0.12, '#F1E9FF'], [1.7, 1.1, 0.15, '#F1E9FF']]), ...stars(0.02, [[0, 1.95, 0.08], [1.75, 1.75, 0.09]])]],
      [0.5, [cut(poly([[-0.95, 0.62], [0.95, 0.62], [0.6, 0.15], [-0.6, 0.15]]), '#C62F62', 0, 0.06), cut(rect(0.05, 1.35), '#7A3B62', 0.13, 0.04, 0.05, 0.55), cut(poly([[0.1, 1.0], [0.1, 1.95], [0.85, 1.0]]), '#FFF3E4', 0.12), cut(poly([[0, 1.0], [0, 1.7], [-0.5, 1.0]]), '#FFD66B', 0.12), ...hero(-0.55, 0.09, 0.45),
        cut(disc(0.17, 1.1), '#F0A35E', 0.06, 0.03, 0.52, 0.76), cut(tri(0.13, 0.16), '#F0A35E', 0.06, 0.03, 0.41, 0.86), cut(tri(0.13, 0.16), '#F0A35E', 0.06, 0.03, 0.63, 0.86), ...round(0.025, [[0.46, 0.79, 0.022, '#2A2158', 0.02], [0.58, 0.79, 0.022, '#2A2158', 0.02]])]],
      [0.05, [cut(wave(0.05, 0.24, 1.4), '#8ACBF2', 0), cut(disc(0.13, 1.6), '#FFD66B', 0.03, 0.03, 1.45, 0.52), cut(poly([[1.22, 0.52], [1.02, 0.66], [1.02, 0.38]]), '#FFD66B', 0.03)]],
    ),
  ]
}

const GROUND = ['#CFC5F4', '#C4E2D9', '#BFE2F7'], S = 768
/** Draws one page. end = 0 for the page read first (title), 1 for the other (first line). */
export function drawPage(canvas, story, name, lang, n, end) {
  if (canvas.width !== S) canvas.width = canvas.height = S
  const c = canvas.getContext('2d'), rtl = lang === 'ar'
  c.fillStyle = '#FFFBF8'; c.fillRect(0, 0, S, S)
  c.fillStyle = GROUND[n]; c.beginPath(); c.moveTo(0, 0); c.lineTo(S, 0)
  for (let x = S; x >= 0; x -= 16) c.lineTo(x, 425 + 14 * Math.sin(x / S * Math.PI * 4)); c.fill()
  c.direction = rtl ? 'rtl' : 'ltr'; c.textAlign = rtl ? 'right' : 'left'
  const x = rtl ? S - 62 : 62, lines = (end ? story.line : story.title).map(l => l.replace('{name}', name))
  let size = end ? 50 : 88
  const font = () => { c.font = end ? `400 ${size}px "Readex Pro"` : `800 ${size}px "Baloo Bhaijaan 2"` }
  for (font(); size > 26 && lines.some(l => c.measureText(l).width > S - 124); size -= 2) font()
  c.fillStyle = end ? '#4A2740' : '#8F1F48'
  lines.forEach((l, i) => c.fillText(l, x, (end ? 545 : 560) + i * size * (end ? 1.6 : 1.12)))
}
