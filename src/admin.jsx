import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/baloo-bhaijaan-2/800.css'
import '@fontsource/readex-pro/400.css'
import '@fontsource/readex-pro/600.css'
import './admin.css'

const EMPTY = { id: '', hidden: false, name: { ar: '', en: '' }, line: { ar: '', en: '' }, tech: '', site: '', code: '' }
const okLink = v => { if (!v.trim()) return true; try { return /^https?:$/.test(new URL(v.trim()).protocol) } catch { return false } }

function Form({ value, onSave, onCancel, busy }) {
  const [p, set] = useState(value), [tried, setTried] = useState(false), first = useRef()
  useEffect(() => first.current.focus(), [])
  const bad = { name: !p.name.ar.trim(), site: !okLink(p.site), code: !okLink(p.code) }
  const field = (label, val, change, o = {}) => <label className={o.wide ? 'wide' : ''}>{label}
    {o.area ? <textarea rows="3" dir={o.dir} value={val} maxLength={600} onChange={e => change(e.target.value)} /> : <input ref={o.ref} dir={o.dir} value={val} maxLength={o.max ?? 80} inputMode={o.url ? 'url' : undefined} aria-invalid={!!(tried && o.bad)} onChange={e => change(e.target.value)} />}
    {tried && o.bad && <em>{o.bad}</em>}</label>
  return <form onSubmit={e => { e.preventDefault(); setTried(true); if (!bad.name && !bad.site && !bad.code) onSave(p) }}>
    {field('الاسم بالعربي', p.name.ar, v => set({ ...p, name: { ...p.name, ar: v } }), { ref: first, bad: bad.name && 'اكتب اسم المشروع.' })}
    {field('الاسم بالإنجليزي', p.name.en, v => set({ ...p, name: { ...p.name, en: v } }), { dir: 'ltr' })}
    {field('الوصف بالعربي', p.line.ar, v => set({ ...p, line: { ...p.line, ar: v } }), { area: true })}
    {field('الوصف بالإنجليزي', p.line.en, v => set({ ...p, line: { ...p.line, en: v } }), { area: true, dir: 'ltr' })}
    {field('التقنيات', p.tech, v => set({ ...p, tech: v }), { dir: 'ltr', max: 200, wide: true })}
    {field('رابط الموقع', p.site, v => set({ ...p, site: v }), { dir: 'ltr', max: 500, url: true, bad: bad.site && 'الرابط لازم يبلّش بـ https://' })}
    {field('رابط الكود', p.code, v => set({ ...p, code: v }), { dir: 'ltr', max: 500, url: true, bad: bad.code && 'الرابط لازم يبلّش بـ https://' })}
    <p className="note wide">الخانات الفاضية ما بتظهر. إذا ما في إنجليزي، بيظهر النص العربي مكانه.</p>
    <div className="row wide"><button className="main" disabled={busy}>احفظ المشروع</button><button type="button" onClick={onCancel}>إلغاء</button></div>
  </form>
}

function Admin() {
  const [list, setList] = useState(null), [edit, setEdit] = useState(null), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false), [waiting, setWaiting] = useState(false), [sending, setSending] = useState(false)
  useEffect(() => { fetch('/api/projects').then(r => r.ok ? r.json() : Promise.reject()).then(setList).catch(() => setMsg({ bad: true, text: 'ما انفتحت المشاريع. تأكد إن السيرفر شغّال، وحدّث الصفحة.' })) }, [])
  const save = async (next, text, undo) => {
    setBusy(true)
    try {
      const r = await fetch('/api/projects', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(next) })
      if (!r.ok) throw 0
      setList(await r.json()); setMsg({ text, undo }); return true
    } catch { setMsg({ bad: true, text: 'ما انحفظ التعديل. تأكد إن السيرفر شغّال، وجرّب مرة تانية.' }); return false } finally { setBusy(false) }
  }
  // Does the list here differ from the one on GitHub?
  useEffect(() => { if (list) fetch('/api/publish').then(r => r.json()).then(r => setWaiting(!!r.waiting)).catch(() => {}) }, [list])
  const publish = async () => {
    setBusy(true); setSending(true); setMsg(null)
    try {
      const r = await fetch('/api/publish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
      if (!r.ok) throw 0
      setWaiting((await r.json()).waiting); setMsg({ text: 'انبعتت التعديلات. بتظهر للناس بعد دقيقة أو دقيقتين.' })
    } catch { setMsg({ bad: true, text: 'ما انتشرت التعديلات، بس محفوظة هون. تأكد من الإنترنت ومن تسجيل دخولك لـ GitHub، وجرّب مرة تانية.' }) } finally { setBusy(false); setSending(false) }
  }
  const put = async p => { const isNew = edit === 'new'; if (await save(isNew ? [...list, { ...p, id: 'p' + Date.now() }] : list.map(x => x.id === p.id ? p : x), isNew ? 'انضاف المشروع.' : 'انحفظ التعديل.')) setEdit(null) }
  const move = (n, d) => { const next = [...list]; [next[n], next[n + d]] = [next[n + d], next[n]]; save(next, 'تغيّر الترتيب.') }
  return <main>
    <div className="top"><h1>إدارة المشاريع</h1><a href="/#work" target="_blank" rel="noreferrer">شوف الموقع</a></div>
    <p className="note">هالصفحة لقسم «باقي المشاريع» بس. عدّل على راحتك: ما بيتغيّر شي عند الناس قبل ما تكبس «انشر التعديلات».</p>
    {(waiting || sending) && <div className="publish"><p>{sending ? 'عم تنبعت التعديلات…' : 'عندك تعديلات لسا ما شافها الناس.'}</p><button className="main" disabled={busy} onClick={publish}>انشر التعديلات</button></div>}
    <div className={'msg' + (msg?.bad ? ' bad' : '')} role="status">{msg && <>{msg.text}{msg.undo && <button disabled={busy} onClick={() => save(msg.undo, 'رجع المشروع.')}>تراجع</button>}</>}</div>
    {list && <>
      {!list.length && <p>ما في مشاريع. ضيف أول مشروع ليظهر القسم بالموقع.</p>}
      <ol>{list.map((p, n) => <li key={p.id} className={p.hidden ? 'off' : ''}>
        {edit === p.id ? <Form value={p} onSave={put} onCancel={() => setEdit(null)} busy={busy} /> : <>
          <div><h2>{p.name.ar || p.name.en}{p.hidden && <span>مخفي</span>}</h2><p>{p.line.ar || p.line.en}</p></div>
          <div className="row">
            <button disabled={busy} onClick={() => setEdit(p.id)}>عدّل</button>
            <button disabled={busy} onClick={() => save(list.map(x => x === p ? { ...p, hidden: !p.hidden } : x), p.hidden ? 'صار المشروع ظاهر.' : 'انخفى المشروع.')}>{p.hidden ? 'أظهر' : 'اخفي'}</button>
            <button disabled={busy || !n} aria-label={'ارفع ' + p.name.ar} onClick={() => move(n, -1)}>لفوق</button>
            <button disabled={busy || n === list.length - 1} aria-label={'نزّل ' + p.name.ar} onClick={() => move(n, 1)}>لتحت</button>
            <button className="del" disabled={busy} onClick={() => save(list.filter(x => x !== p), `انحذف «${p.name.ar || p.name.en}».`, list)}>احذف</button>
          </div></>}
      </li>)}</ol>
      {edit === 'new' ? <div className="new"><h2>مشروع جديد</h2><Form value={EMPTY} onSave={put} onCancel={() => setEdit(null)} busy={busy} /></div> : <button className="main" onClick={() => setEdit('new')}>ضيف مشروع</button>}
    </>}
  </main>
}
createRoot(document.getElementById('admin')).render(<Admin />)
