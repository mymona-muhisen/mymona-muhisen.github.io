const W = 1024, H = 1446
export const SEAL = { x: 0.95, y: -1.55 } // paper units; x is mirrored with the reading direction
/** `phase` is how far the check has got: 1 and 2 pass a clause, 3 warns about the third, 4 rewrites it, 5 passes the last. */
export function drawPaper(canvas, copy, lang, phase = 0) {
  canvas.width = W; canvas.height = H
  const c = canvas.getContext('2d'), rtl = lang === 'ar', x = rtl ? W - 90 : 90, t = copy.paper
  c.fillStyle = '#FFFDFE'; c.fillRect(0, 0, W, H)
  c.direction = rtl ? 'rtl' : 'ltr'; c.textAlign = rtl ? 'right' : 'left'; c.textBaseline = 'alphabetic'
  c.fillStyle = '#4D408E'; c.font = '800 98px "Baloo Bhaijaan 2"'; c.fillText(t.title, x, 180)
  c.fillStyle = '#6B62A0'; c.font = '400 34px "Readex Pro"'; c.fillText(t.sample, x, 240)
  let y = 356
  const risky = phase === 3, fixed = phase > 3
  t.clauses.forEach((text, i) => {
    const lines = i === 2 && fixed ? t.fixed : text
    const top = y - 58, h = lines.length * 62 + 26
    if (i === 2 && (risky || phase === 4)) { c.fillStyle = risky ? '#FFD66B' : '#CFF1E6'; c.beginPath(); c.roundRect(20, top, W - 40, h, 22); c.fill() }
    if (phase > i && !(i === 2 && risky)) {
      const m = rtl ? W - 48 : 48
      c.strokeStyle = '#1F8F6B'; c.lineWidth = 8; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(m - 17, y - 15); c.lineTo(m - 5, y - 2); c.lineTo(m + 17, y - 30); c.stroke()
    }
    c.fillStyle = '#2A2158'; c.font = `${i === 2 && (risky || phase === 4) ? 600 : 400} 44px "Readex Pro"`
    lines.forEach(l => { c.fillText(l, x, y); y += 62 })
    y += 40
  })
  const sx = W / 2 + (rtl ? -1 : 1) * SEAL.x * W / 3.4, sy = H / 2 - SEAL.y * H / 4.8
  c.strokeStyle = '#A79CD6'; c.lineWidth = 4; c.lineCap = 'butt'; c.setLineDash([14, 12]); c.beginPath(); c.arc(sx, sy, 158, 0, 7); c.stroke(); c.setLineDash([])
  c.fillStyle = '#6B62A0'; c.font = '400 38px "Readex Pro"'; c.fillText(t.sign, x, sy + 12)
}
