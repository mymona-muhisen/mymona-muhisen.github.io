import { Component, Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/baloo-bhaijaan-2/800.css'
import '@fontsource/readex-pro/400.css'
import '@fontsource/readex-pro/600.css'
import './style.css'
import { COPY, CV, EMAIL, LINKS } from './copy'
import projects from './projects.json'
import { canPlay, play, setSound } from './sound'

const Stage = lazy(() => import('./Stage'))
// Without WebGL the page still reads as a normal page.
class Quiet extends Component { state = { off: false }; static getDerivedStateFromError() { return { off: true } } render() { return this.state.off ? null : this.props.children } }
const shown = projects.filter(p => !p.hidden)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const Out = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>

/** Runs [wait, value] pairs one after the other; reduced motion goes straight to the last. Returns the way to undo it. */
function playThrough(beats, show, reset) {
  let at = 0
  const ids = (reduced ? [[0, beats.at(-1)[1]]] : beats).map(([wait, value]) => setTimeout(show, at += wait, value))
  return () => { ids.forEach(clearTimeout); reset() }
}
/** Which project scene is playing (2 to 5): from the moment it fills the window until it has left it. */
function useRunning(main) {
  const [run, setRun] = useState(0)
  useEffect(() => {
    const look = () => setRun(was => {
      const boxes = [...main.current.querySelectorAll('.project')].map(s => s.getBoundingClientRect())
      const now = boxes.findIndex(b => b.top <= 60 && b.bottom >= innerHeight - 60)
      if (now >= 0) return now + 2
      const b = boxes[was - 2]
      return b && b.top < innerHeight && b.bottom > 0 ? was : 0
    })
    look(); addEventListener('scroll', look, { passive: true }); addEventListener('resize', look)
    return () => { removeEventListener('scroll', look); removeEventListener('resize', look) }
  }, [main])
  return run
}

function App() {
  const [lang, setLang] = useState('ar'), [ready, setReady] = useState(false)
  const [phase, setPhase] = useState(0), [step, setStep] = useState(0), [story, setStory] = useState(0), [note, setNote] = useState('idle'), [typed, setTyped] = useState(0)
  const [loud, setLoud] = useState(false)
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
  const run = useRunning(main)
  // Each scene plays by itself when the reader reaches it, stops on its last frame, and starts over on the next visit.
  useEffect(() => {
    if (run === 2) return playThrough([[900, 1], [600, 2], [600, 3], [2800, 4], [1700, 5], [900, 6], [700, 7]], n => { setPhase(n); if (n < 6) play(n === 3 ? 'warn' : 'step', { n }) }, () => setPhase(0))
    if (run === 3) return playThrough([[2800, 1], [3800, 2], [3800, 3]], setStep, () => setStep(0))
    if (run === 4) return playThrough([[4000, 1], [4800, 2]], setStory, () => setStory(0))
    if (run === 5) return playThrough([[1100, 'rec']], n => setNote(reduced ? 'ok' : n), () => setNote('idle'))
  }, [run])
  useEffect(() => {
    if (note !== 'rec') return
    setTyped(0)
    const id = setInterval(() => setTyped(n => n + 1), 60)
    return () => clearInterval(id)
  }, [note])
  useEffect(() => { if (note === 'rec' && typed >= t.noteText.length) setNote('draft') }, [note, typed, t])
  useEffect(() => { if (note !== 'draft') return; const id = setTimeout(() => setNote('ok'), 2600); return () => clearTimeout(id) }, [note])
  useEffect(() => { if (note !== 'idle') play(note === 'ok' ? 'done' : 'mic') }, [note])
  useEffect(() => { if (note === 'rec' && typed % 2) play('key') }, [note, typed])
  const written = note === 'idle' ? '' : note === 'rec' ? t.noteText.slice(0, typed) : t.noteText
  return <>
    <div className="stage" aria-hidden="true">{ready && <Quiet><Suspense fallback={null}><Stage {...{ copy: t, lang, run, phase, sealing: phase >= 6, step, story, note, timeline, reduced }} /></Suspense></Quiet>}</div>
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
        <p className="status" role="status">{phase === 0 ? '' : phase === 3 ? t.warn : phase === 4 ? t.fixed : phase === 7 ? t.sealed : t.checking}</p>
        <div className="actions"><Out href={LINKS.contractCode}>{t.code}</Out><Out href={LINKS.contractVideo}>{t.video}</Out></div>
      </div></div></section>
      <section className="project marsad" id="marsad"><div className="pin"><div className="copy">
        <h2>{t.mH}</h2><p>{t.mP}</p>
        <ol className="steps">{t.steps.map(([name], n) => <li key={n} className={n <= step ? 'past' : ''} aria-current={n === step ? 'step' : undefined}>{name}</li>)}</ol>
        <p className="status" role="status">{t.steps[step][1]}</p>
        <div className="actions"><Out href={LINKS.marsad}>{t.code}</Out></div>
      </div></div></section>
      <section className="project hobka" id="hobka"><div className="pin"><div className="copy">
        <h2>{t.hH}</h2><p>{t.hP}</p>
        <ul className="steps values" aria-label={t.valueLabel}>{t.stories.map((s, n) => <li key={n} className={n === story ? 'past' : ''} aria-current={n === story || undefined}>{s.value}</li>)}</ul>
        <p className="sr" role="status">{[...t.stories[story].title, ...t.stories[story].line].join(' ').replace('{name}', t.heroName)}</p>
        <div className="actions"><Out href={LINKS.hobka}>{t.site}</Out></div>
      </div></div></section>
      <section className="project ward" id="hospital"><div className="pin"><div className="copy">
        <h2>{t.wH}</h2><p>{t.wP}</p>
        <p className="ask">{t.note}</p>
        <div className={'paper ' + note}><span aria-hidden={note === 'rec'}>{note === 'idle' ? t.noteEmpty : written}</span></div>
        <p className="state" role="status">{t.noteState[note]}</p>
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
        <div className="actions"><a className="main" href={'mailto:' + EMAIL}>{t.mail}</a><a href={CV[lang]} download>{t.cv}</a><Out href={LINKS.linkedin}>LinkedIn</Out><Out href={LINKS.github}>GitHub</Out></div>
      </div></section>
    </main>
  </>
}
createRoot(document.getElementById('root')).render(<App />)
