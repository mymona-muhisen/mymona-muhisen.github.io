import { Component, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/baloo-bhaijaan-2/800.css'
import '@fontsource/readex-pro/400.css'
import '@fontsource/readex-pro/600.css'
import './style.css'
import { COPY, EMAIL, LINKS } from './copy'
import projects from './projects.json'
import { canPlay, play, setSound } from './sound'

const Stage = lazy(() => import('./Stage'))
// Without WebGL the page still reads as a normal page.
class Quiet extends Component { state = { off: false }; static getDerivedStateFromError() { return { off: true } } render() { return this.state.off ? null : this.props.children } }
const shown = projects.filter(p => !p.hidden)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const Out = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>

function App() {
  const [lang, setLang] = useState('ar'), [ready, setReady] = useState(false)
  const [warn, setWarn] = useState(false), [press, setPress] = useState(0), [sealed, setSealed] = useState(false), [step, setStep] = useState(0)
  const [story, setStory] = useState(0), [hero, setHero] = useState('')
  const [note, setNote] = useState('idle'), [typed, setTyped] = useState(0), [loud, setLoud] = useState(false)
  const t = COPY[lang], timeline = useRef([]), main = useRef()
  useEffect(() => {
    const need = ['800 40px "Baloo Bhaijaan 2"', '400 40px "Readex Pro"', '600 40px "Readex Pro"']
    Promise.all(need.flatMap(f => [document.fonts.load(f, 'عقد'), document.fonts.load(f, 'Seal')])).finally(() => setReady(true))
  }, [])
  useLayoutEffect(() => {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; document.title = t.title + (lang === 'ar' ? ' | تطوير واجهات أمامية' : ' | Frontend developer')
    const measure = () => { const more = main.current.querySelector('.more')
      timeline.current = [...main.current.children].filter(s => s !== more).map(s => [s.offsetTop, s.offsetTop + Math.max(0, s.offsetHeight - innerHeight)])
      // The projects sheet slides over the hospital; the dot only leaves once the sheet has started to lift.
      if (more) timeline.current[5][1] = more.offsetTop + Math.max(0, more.offsetHeight - innerHeight); timeline.current.copyTop = [...main.current.querySelectorAll('.project .copy')].map(c => c.offsetTop) }
    measure()
    const ro = new ResizeObserver(measure); ro.observe(main.current); main.current.querySelectorAll('.project .copy').forEach(c => ro.observe(c)); addEventListener('resize', measure)
    return () => { ro.disconnect(); removeEventListener('resize', measure) }
  }, [lang, t])
  // The page is drawn after the browser looked for the #part of the address, so go there ourselves.
  useEffect(() => { if (location.hash && ready) document.getElementById(location.hash.slice(1))?.scrollIntoView() }, [ready])
  const seal = useCallback(() => { setSealed(false); setPress(n => n + 1) }, [])
  const showWarn = useCallback(() => { setWarn(true); play('warn') }, [])
  const next = useCallback(() => setStep(s => (s + 1) % 4), [])
  const turn = useCallback(() => setStory(s => (s + 1) % 3), [])
  const dictate = useCallback(() => setNote(n => ({ idle: 'rec', rec: 'draft', draft: 'ok', ok: 'rec' })[n]), [])
  useEffect(() => {
    if (note !== 'rec') return
    setTyped(0)
    const id = setInterval(() => setTyped(n => n + 1), reduced ? 15 : 60)
    return () => clearInterval(id)
  }, [note])
  useEffect(() => { if (note === 'rec' && typed >= t.noteText.length) setNote('draft') }, [note, typed, t])
  useEffect(() => { if (note !== 'idle') play(note === 'ok' ? 'done' : 'mic') }, [note])
  useEffect(() => { if (note === 'rec' && typed % 2 && !reduced) play('key') }, [note, typed])
  const written = note === 'idle' ? '' : note === 'rec' ? t.noteText.slice(0, typed) : t.noteText
  const done = useCallback(() => setSealed(true), [])
  return <>
    <div className="stage" aria-hidden="true">{ready && <Quiet><Suspense fallback={null}><Stage {...{ copy: t, lang, warn, press, step, story, hero: hero.trim(), note, timeline, reduced }} onWarn={showWarn} onSeal={seal} onSealed={done} onStep={next} onStory={turn} onNote={dictate} /></Suspense></Quiet>}</div>
    <header>
      <a href={shown.length ? '#work' : '#contract'}>{t.all}</a>
      <div>
        {canPlay && <button className="sound" aria-label={loud ? t.mute : t.unmute} onClick={() => { setSound(!loud); setLoud(!loud) }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path className="cone" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d={loud ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'} /></svg>
          <span>{loud ? t.mute : t.unmute}</span>
        </button>}
        <button lang={t.otherLang} onClick={() => setLang(t.otherLang)}>{t.other}</button>
      </div>
    </header>
    <main ref={main}>
      <section className="hero"><div className="pin"><div className="copy row">
        <div><h1>{t.title}</h1><p>{t.role}</p></div><p className="hint">{t.hint}</p>
      </div></div></section>
      <section className="name"><div className="pin"><div className="copy"><h2>{t.nameH}</h2><p>{t.nameP}</p></div></div></section>
      <section className="project contract" id="contract"><div className="pin"><div className="copy">
        <h2>{t.cH}</h2><p>{t.cP}</p>
        <div className="actions"><button className="main" onClick={seal}>{sealed ? t.again : t.seal}</button><button onClick={showWarn}>{t.check}</button></div>
        <div className="status" role="status">{warn && <p>{t.warn}</p>}{sealed && <p>{t.sealed}</p>}</div>
        <p className="links"><Out href={LINKS.contractVideo}>{t.video}</Out><Out href={LINKS.contractCode}>{t.code}</Out></p>
      </div></div></section>
      <section className="project marsad" id="marsad"><div className="pin"><div className="copy">
        <h2>{t.mH}</h2><p>{t.mP}</p>
        <ol className="steps">{t.steps.map(([name], n) => <li key={n}><button className={n <= step ? 'past' : ''} aria-current={n === step ? 'step' : undefined} onClick={() => setStep(n)}>{name}</button></li>)}</ol>
        <p className="status" role="status">{t.steps[step][1]}</p>
        <div className="actions"><button className="main" onClick={next}>{step === 3 ? t.restart : t.next}</button><Out href={LINKS.marsad}>{t.code}</Out></div>
      </div></div></section>
      <section className="project hobka" id="hobka"><div className="pin"><div className="copy">
        <h2>{t.hH}</h2><p>{t.hP}</p>
        <label className="name-field">{t.heroLabel}<input value={hero} onChange={e => setHero(e.target.value)} maxLength={14} placeholder={t.heroName} autoComplete="off" spellCheck="false" /></label>
        <div className="values" role="group" aria-label={t.valueLabel}>{t.stories.map((s, n) => <button key={n} aria-pressed={n === story} onClick={() => setStory(n)}>{s.value}</button>)}</div>
        <p className="sr" role="status">{[...t.stories[story].title, ...t.stories[story].line].join(' ').replace('{name}', hero.trim() || t.heroName)}</p>
        <div className="actions"><Out href={LINKS.hobka}>{t.site}</Out></div>
      </div></div></section>
      <section className="project ward" id="hospital"><div className="pin"><div className="copy">
        <h2>{t.wH}</h2><p>{t.wP}</p>
        <p className="ask">{t.note}</p>
        <div className={'paper ' + note}><span aria-hidden={note === 'rec'}>{note === 'idle' ? t.noteEmpty : written}</span></div>
        <p className="state" role="status">{t.noteState[note]}</p>
        <div className="actions"><button className="main" onClick={dictate}>{t.noteDo[note]}</button></div>
      </div></div></section>
      {shown.length > 0 && <section className="more" id="work">
        <h2>{t.more}</h2>
        <p className="seen">{t.seen} <a href="#contract">{t.cH}</a> <a href="#marsad">{t.mH}</a> <a href="#hobka">{t.hH}</a> <a href="#hospital">{t.wH}</a></p>
        <ul>{shown.map(p => <li key={p.id}>
          <h3>{p.name[lang] || p.name.ar || p.name.en}</h3>
          <div><p>{p.line[lang] || p.line.ar || p.line.en}</p>{p.tech && <p className="tech" dir="ltr">{p.tech}</p>}</div>
          <p className="links">{p.site && <Out href={p.site}>{t.site}</Out>}{p.code && <Out href={p.code}>{t.code}</Out>}</p>
        </li>)}</ul>
      </section>}
      <section className="end"><div className="copy">
        <h2>{t.eH}</h2><p>{t.eP}</p>
        <div className="actions"><a className="main" href={'mailto:' + EMAIL}>{t.mail}</a><Out href={LINKS.linkedin}>LinkedIn</Out><Out href={LINKS.github}>GitHub</Out></div>
      </div></section>
    </main>
  </>
}
createRoot(document.getElementById('root')).render(<App />)
