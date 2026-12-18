import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(useGSAP)

const reducedQuery = '(prefers-reduced-motion: reduce)'
const mobileQuery = '(max-width: 900px)'
const ease = 'power3.out'
const timings = { title: 0.52, panel: 0.46, route: 0.58, nav: 0.37 }

function subscribeReduced(callback) {
  const query = window.matchMedia(reducedQuery)
  query.addEventListener('change', callback)
  return () => query.removeEventListener('change', callback)
}
const getReduced = () => window.matchMedia(reducedQuery).matches
const still = () => true
export function useReducedMotion() {
  return useSyncExternalStore(subscribeReduced, getReduced, still)
}

function subscribeVisibility(callback) {
  document.addEventListener('visibilitychange', callback)
  return () => document.removeEventListener('visibilitychange', callback)
}
const getVisibility = () => !document.hidden
export function useMotionVisible() {
  return useSyncExternalStore(subscribeVisibility, getVisibility, still)
}

function titlePieces(text, letters) {
  return text.split(/(\s+)/).map((word, index) => /^\s+$/.test(word) ? word :
    <span key={index} className="motion-word">
      {letters ? Array.from(word, (letter, position) =>
        <span className="motion-piece" key={position}>{letter}</span>) :
        <span className="motion-piece">{word}</span>}
    </span>)
}

export function AnimatedHeading({ as: Heading = 'h1', text, accent, letters = true, shortOnMobile,
  ready = true, focusOnMount = false, ...props }) {
  const scope = useRef(null)
  const reduced = useReducedMotion()
  const label = accent ? text + ' ' + accent : text
  useEffect(() => {
    if (focusOnMount) scope.current?.focus()
  }, [focusOnMount])

  useGSAP(() => {
    if (!ready || reduced || document.hidden) return
    const compact = matchMedia('(max-width: 600px)').matches
    const pieces = Array.from(scope.current.querySelectorAll('.motion-piece'))
      .filter(piece => !compact || !piece.closest('.robot-title-prefix'))
    gsap.from(pieces, {
      yPercent: 116, rotation: compact ? 5 : 9, opacity: 0,
      transformOrigin: 'left bottom',
      duration: timings.title + (accent && !compact ? 0.1 : 0),
      ease: 'power2.inOut',
      stagger: { amount: letters ? (compact ? 0.16 : 0.26) : 0.14 },
      clearProps: 'opacity,transform,transformOrigin'
    })
  }, { scope, dependencies: [label, ready, reduced], revertOnUpdate: true })

  return <Heading {...props} ref={scope} aria-label={label}>
    <span aria-hidden="true">
      {shortOnMobile ? <><span className="robot-title-prefix">{titlePieces('Robot', letters)} </span>{titlePieces('control', letters)}</> :
        titlePieces(text, letters)}
      {accent && <> <em>{titlePieces(accent, letters)}</em></>}
    </span>
  </Heading>
}

export function useStagger(scope, { selector = '[data-enter]', replay, enabled = true, interactive = false } = {}) {
  const reduced = useReducedMotion()
  useGSAP((_, contextSafe) => {
    const root = scope.current
    if (!root || !enabled || reduced) return
    let tween
    const observer = new IntersectionObserver(contextSafe(([entry]) => {
      if (!entry.isIntersecting || document.hidden) return
      observer.disconnect()
      const items = [...root.querySelectorAll(selector)].slice(0, 8)
      if (!items.length) return
      tween = gsap.from(items, {
        opacity: interactive ? 0.72 : 0.43, y: interactive ? 13 : 20,
        stagger: { amount: 0.21 }, duration: timings.panel, ease,
        clearProps: 'opacity,transform'
      })
    }))
    const finish = () => tween?.progress(1)
    observer.observe(root)
    root.addEventListener('focusin', finish)
    root.addEventListener('pointerdown', finish)
    return () => {
      observer.disconnect()
      root.removeEventListener('focusin', finish)
      root.removeEventListener('pointerdown', finish)
    }
  }, { scope, dependencies: [enabled, replay, selector, interactive, reduced], revertOnUpdate: true })
}

export function PageTransition({ route }) {
  const scope = useRef(null)
  const reduced = useReducedMotion()
  useGSAP(() => {
    if (reduced || document.hidden) return
    const blade = scope.current.querySelectorAll('i')
    const rail = scope.current.querySelector('.route-shutter-rail')
    gsap.timeline()
      .fromTo(blade, { xPercent: -104, opacity: 1 }, {
        xPercent: 106, duration: timings.route, ease: 'power2.inOut', stagger: 0.035
      }, 0)
      .fromTo(rail, { scaleX: 0, opacity: 0.9 }, {
        scaleX: 1, duration: 0.37, ease: 'power2.out'
      }, 0.09)
      .to(rail, { opacity: 0, duration: 0.24 }, 0.41)
  }, { scope, dependencies: [route, reduced], revertOnUpdate: true })
  return <div className="route-shutter" aria-hidden="true" ref={scope}>
    <i /><i /><i /><span className="route-shutter-rail" />
  </div>
}

export function RouteContent({ route, children }) {
  const scope = useRef(null)
  const reduced = useReducedMotion()
  useGSAP(() => {
    if (reduced || document.hidden) return
    const section = scope.current
    // Animate only the robot visual on Control so the emergency button stays fixed.
    const target = route === '/control' ? section.querySelector('.drive-stage .robot-stage') : section
    if (!target) return
    const tween = gsap.from(target, {
      y: route === '/control' ? 18 : 15,
      opacity: 0.65, duration: 0.5, ease: 'power2.out', clearProps: 'opacity,transform'
    })
    const finish = () => tween.progress(1)
    section.addEventListener('focusin', finish)
    section.addEventListener('pointerdown', finish)
    return () => {
      section.removeEventListener('focusin', finish)
      section.removeEventListener('pointerdown', finish)
    }
  }, { scope, dependencies: [route, reduced], revertOnUpdate: true })
  return <div className="route-content" ref={scope}>{children}</div>
}

export function NavUnderline({ route }) {
  const line = useRef(null)
  const update = useRef(null)
  const reduced = useReducedMotion()

  useGSAP((_, contextSafe) => {
    if (reduced) return
    const menu = line.current.parentElement
    const track = line.current
    const mobile = matchMedia(mobileQuery)
    const x = gsap.quickTo(track, 'x', { duration: timings.nav, ease })
    const scale = gsap.quickTo(track, 'scaleX', { duration: timings.nav, ease })
    const move = contextSafe((animate = false) => {
      const current = menu.querySelector('a.active, a.current-section')
      if (!current || mobile.matches) {
        menu.removeAttribute('data-motion-underline')
        return
      }
      const rect = current.getBoundingClientRect()
      const left = rect.left - menu.getBoundingClientRect().left
      const shouldTween = animate && !document.hidden && menu.hasAttribute('data-motion-underline')
      if (shouldTween) {
        x(left)
        scale(rect.width)
      } else {
        x(left, left)
        scale(rect.width, rect.width)
        x.tween.progress(1)
        scale.tween.progress(1)
      }
      menu.setAttribute('data-motion-underline', '')
    })
    update.current = move
    move()
    const resize = new ResizeObserver(() => move())
    resize.observe(menu)
    void document.fonts.ready.then(() => {
      if (update.current === move) move()
    })
    const onResize = () => move()
    mobile.addEventListener('change', onResize)
    return () => {
      update.current = null
      resize.disconnect()
      mobile.removeEventListener('change', onResize)
      menu.removeAttribute('data-motion-underline')
    }
  }, { scope: line, dependencies: [reduced], revertOnUpdate: true })

  useLayoutEffect(() => { update.current?.(true) }, [route])
  return <span ref={line} className="motion-nav-line" aria-hidden="true" />
}

export function AnimatedValue({ value, motion = true }) {
  return <span className="motion-value" data-roll={motion || undefined}>
    <span key={value}>{value ?? '—'}</span>
  </span>
}

export function LoadingSkeleton({ label, brand = false }) {
  return <div className="skeleton" role="status" aria-label={label}>
    {brand && <span className="brand-mark loading-mark" aria-hidden="true"><i /><i /><i /></span>}
  </div>
}
