const W = 1024, H = 1446
export const SEAL = { x: 0.95, y: -1.55 } // paper units; x is mirrored with the reading direction
export const CLAUSE = { top: 0, bottom: 0 } // the risky clause, as v on the sheet
export function drawPaper(canvas, copy, lang, warn) {
  canvas.width = W; canvas.height = H
  const c = canvas.getContext('2d'), rtl = lang === 'ar', x = rtl ? W - 90 : 90, t = copy.paper
  c.fillStyle = '#FFFDFE'; c.fillRect(0, 0, W, H)
  c.direction = rtl ? 'rtl' : 'ltr'; c.textAlign = rtl ? 'right' : 'left'; c.textBaseline = 'alphabetic'
  c.fillStyle = '#4D408E'; c.font = '800 98px "Baloo Bhaijaan 2"'; c.fillText(t.title, x, 180)
  c.fillStyle = '#6B62A0'; c.font = '400 34px "Readex Pro"'; c.fillText(t.sample, x, 240)
  let y = 356
  t.clauses.forEach((lines, i) => {
    const top = y - 58, h = lines.length * 62 + 26
    if (i === 2) {
      CLAUSE.top = 1 - top / H; CLAUSE.bottom = 1 - (top + h) / H
      if (warn) { c.fillStyle = '#FFD66B'; c.beginPath(); c.roundRect(56, top, W - 112, h, 22); c.fill() }
    }
    c.fillStyle = '#2A2158'; c.font = `${i === 2 && warn ? 600 : 400} 44px "Readex Pro"`
    lines.forEach(l => { c.fillText(l, x, y); y += 62 })
    y += 40
  })
  const sx = W / 2 + (rtl ? -1 : 1) * SEAL.x * W / 3.4, sy = H / 2 - SEAL.y * H / 4.8
  c.strokeStyle = '#A79CD6'; c.lineWidth = 4; c.setLineDash([14, 12]); c.beginPath(); c.arc(sx, sy, 158, 0, 7); c.stroke(); c.setLineDash([])
  c.fillStyle = '#6B62A0'; c.font = '400 38px "Readex Pro"'; c.fillText(t.sign, x, sy + 12)
}
