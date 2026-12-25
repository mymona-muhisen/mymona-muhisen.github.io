import fs from 'node:fs'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The admin page lives only on this computer: the build takes index.html alone, so neither admin.html nor this endpoint is ever published.
const FILE = new URL('./src/projects.json', import.meta.url)
const text = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : ''
const link = v => { const s = text(v, 500); if (!s) return ''; const u = new URL(s); if (!/^https?:$/.test(u.protocol)) throw 0; return u.href }
const clean = list => {
  if (!Array.isArray(list) || list.length > 100) throw 0
  return list.map(p => {
    const name = { ar: text(p.name?.ar, 80), en: text(p.name?.en, 80) }
    if (!name.ar && !name.en) throw 0
    return { id: text(p.id, 60) || 'p' + Date.now(), hidden: p.hidden === true, name, line: { ar: text(p.line?.ar, 600), en: text(p.line?.en, 600) }, tech: text(p.tech, 200), site: link(p.site), code: link(p.code) }
  })
}
// Publishing sends the project list alone to GitHub, which then rebuilds the site.
const LIST = 'src/projects.json', run = promisify(execFile)
const git = (...args) => run('git', args, { cwd: fileURLToPath(new URL('.', import.meta.url)), timeout: 90000, windowsHide: true })
const same = (...args) => git('diff', '--quiet', ...args, '--', LIST).then(() => true, e => { if (e.code === 1) return false; throw e })
const publish = async () => {
  if (!await same('HEAD')) await git('commit', '-m', 'Update the project list', '--', LIST)
  await git('push', 'origin', 'HEAD:main')
}
const reply = res => (code, body) => { res.statusCode = code; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.end(body) }
// Only this page may write, never another site open in the same browser.
const ours = req => req.headers.origin === 'http://' + req.headers.host && /^application\/json/.test(req.headers['content-type'] ?? '')
const admin = {
  name: 'projects-admin', apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/api/publish', async (req, res) => {
      const send = reply(res)
      if (req.method !== 'GET' && (req.method !== 'POST' || !ours(req))) return send(403, '{}')
      try {
        if (req.method === 'POST') await publish()
        send(200, JSON.stringify({ waiting: !await same('origin/main') }))
      } catch (e) { server.config.logger.error(String(e.stderr || e)); send(500, '{}') }
    })
    server.middlewares.use('/api/projects', (req, res) => {
      const send = reply(res)
      if (req.method === 'GET') return send(200, fs.readFileSync(FILE, 'utf8'))
      if (req.method !== 'PUT' || !ours(req)) return send(403, '{}')
      const parts = []; let size = 0
      req.on('data', c => { size += c.length; if (size <= 300000) parts.push(c) })
      req.on('end', () => {
        try {
          if (size > 300000) throw 0
          const out = JSON.stringify(clean(JSON.parse(Buffer.concat(parts).toString('utf8'))), null, 2) + '\n'
          fs.writeFileSync(FILE, out); send(200, out)
        } catch { send(400, '{}') }
      })
    })
  },
}
// The published address, without a slash at the end. Chat apps need it to find the share image.
const SITE = 'https://mymona-muhisen.github.io'
const meta = { name: 'site-address', transformIndexHtml: html => html.replaceAll('%SITE%', SITE || '.') }
export default defineConfig({ base: './', plugins: [react(), admin, meta] })
