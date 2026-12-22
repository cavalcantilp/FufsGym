import { useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useApp } from '../state/AppContext'
import { IconMinus, IconPlus } from './icons'
import { REST_STEP_SEC } from '../lib/rest'

interface RestTimerProps {
  remainingMs: number
  /** Durée totale actuelle : sert d'échelle quand on fait glisser le curseur du cadran. */
  totalMs: number
  progress: number
  onAdjust: (deltaMs: number) => void
  onMinimize: () => void
  onSkip: () => void
  /** Libellé affiché au-dessus du cadran : "Repos" par défaut, personnalisable pour un minuteur autonome. */
  label?: string
  /** Libellé du bouton de fermeture du bas : "Passer le repos" par défaut. */
  skipLabel?: string
}

const RADIUS = 90
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
/** Pas d'arrondi du temps restant choisi au glisser. */
const DRAG_STEP_MS = 5000

/** Fraction du tour (0 en haut, sens horaire) pointée par le doigt sur le cadran. */
function pointerFraction(event: ReactPointerEvent, element: Element): number {
  const rect = element.getBoundingClientRect()
  const dx = event.clientX - (rect.left + rect.width / 2)
  const dy = event.clientY - (rect.top + rect.height / 2)
  const angle = Math.atan2(dx, -dy)
  return (angle < 0 ? angle + 2 * Math.PI : angle) / (2 * Math.PI)
}

/**
 * Un seul AudioContext réutilisé pour tous les bips, jamais fermé : en recréer
 * un à chaque bip coupait la lecture Spotify (le SDK Web Playback tourne dans
 * le même onglet et se fait couper quand un nouveau contexte audio s'ouvre).
 */
let sharedAudioCtx: AudioContext | null = null

function getAudioCtx(): AudioContext {
  if (!sharedAudioCtx) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    sharedAudioCtx = new Ctx()
  }
  return sharedAudioCtx
}

/**
 * Deux bips francs, générés à la volée : aucun asset audio à charger, fonctionne
 * hors-ligne. Chaque bip superpose la fondamentale et une octave au-dessus (plus
 * de présence qu'une simple sinusoïde) et passe par un compresseur pour pousser
 * le volume perçu sans écrêter.
 */
export function playChime() {
  try {
    const ctx = getAudioCtx()
    if (ctx.state === 'suspended') void ctx.resume()
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.setValueAtTime(-12, ctx.currentTime)
    compressor.ratio.setValueAtTime(8, ctx.currentTime)
    compressor.connect(ctx.destination)

    const tone = (freq: number, start: number, duration: number, peak: number) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + start)
      gain.gain.exponentialRampToValueAtTime(peak, ctx.currentTime + start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration)
      osc.connect(gain)
      gain.connect(compressor)
      osc.start(ctx.currentTime + start)
      osc.stop(ctx.currentTime + start + duration + 0.05)
    }
    tone(880, 0, 0.22, 0.9)
    tone(1760, 0, 0.16, 0.35)
    tone(880, 0.26, 0.32, 0.9)
    tone(1760, 0.26, 0.22, 0.35)
    setTimeout(() => compressor.disconnect(), 1000)
  } catch {
    // Web Audio indisponible : le minuteur reste utilisable sans le son.
  }
  if (navigator.vibrate) navigator.vibrate([120, 60, 120])
}

export function formatRestDigits(remainingMs: number): string {
  const remainingSeconds = Math.ceil(remainingMs / 1000)
  const minutes = Math.floor(remainingSeconds / 60)
  const secs = remainingSeconds % 60
  return `${minutes}:${String(secs).padStart(2, '0')}`
}

/**
 * Minuteur de repos plein écran, déclenché quand une série est cochée. La
 * circonférence se remplit au fil du temps (0 au départ, complète à
 * l'échéance) plutôt que de se vider, pour un repère visuel de progression.
 * Purement présentationnel : le décompte lui-même vit dans RestTimerHost,
 * monté au niveau de l'appli, pour survivre à un changement d'onglet — la
 * croix ne ferme donc pas le minuteur mais le réduit en bandeau.
 */
export function RestTimer({ remainingMs, totalMs, progress, onAdjust, onMinimize, onSkip, label, skipLabel }: RestTimerProps) {
  const { t } = useApp()
  // Glisser le curseur rouge : le geste est relatif (pas de saut sous le
  // doigt) et un tour complet vaut la durée totale au début du geste. Avancer
  // retire du temps ; reculer en rajoute, y compris au-delà du départ, ce qui
  // permet d'allonger le repos. Appliqué seulement au relâcher.
  const [drag, setDrag] = useState<{
    scaleMs: number
    startRemainingMs: number
    startProgress: number
    lastFraction: number
    turns: number
  } | null>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const dragRemainingMs = drag
    ? Math.max(
        DRAG_STEP_MS,
        Math.round((drag.startRemainingMs - drag.turns * drag.scaleMs) / DRAG_STEP_MS) * DRAG_STEP_MS,
      )
    : null
  const shownProgress = drag ? Math.min(1, Math.max(0, drag.startProgress + drag.turns)) : progress
  const digits = formatRestDigits(dragRemainingMs ?? remainingMs)
  const knobAngle = 2 * Math.PI * shownProgress
  const knobX = 100 + RADIUS * Math.cos(knobAngle)
  const knobY = 100 + RADIUS * Math.sin(knobAngle)

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!ringRef.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({
      scaleMs: Math.max(totalMs, 60_000),
      startRemainingMs: remainingMs,
      startProgress: progress,
      lastFraction: pointerFraction(event, ringRef.current),
      turns: 0,
    })
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag || !ringRef.current) return
    const fraction = pointerFraction(event, ringRef.current)
    let delta = fraction - drag.lastFraction
    // Passage par le haut du cadran : on déroule l'angle au lieu de sauter d'un tour.
    if (delta > 0.5) delta -= 1
    else if (delta < -0.5) delta += 1
    setDrag({ ...drag, lastFraction: fraction, turns: drag.turns + delta })
  }
  const onPointerEnd = () => {
    if (drag && dragRemainingMs !== null) onAdjust(dragRemainingMs - remainingMs)
    setDrag(null)
  }
  const displayLabel = label ?? t('train.restTimerLabel')

  return (
    <div className="rest-timer-overlay" role="dialog" aria-modal="true" aria-label={displayLabel}>
      <button type="button" className="rest-timer-close" onClick={onMinimize} aria-label={t('train.restMinimizeAria')}>
        <IconMinus size={22} />
      </button>

      <div className="rest-timer-label">{displayLabel}</div>

      <div
        ref={ringRef}
        className={`rest-timer-ring${drag ? ' dragging' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <svg viewBox="0 0 200 200" className="rest-timer-svg">
          <circle cx="100" cy="100" r={RADIUS} className="rest-timer-track" />
          <circle
            cx="100"
            cy="100"
            r={RADIUS}
            className="rest-timer-progress"
            style={{
              strokeDasharray: CIRCUMFERENCE,
              strokeDashoffset: CIRCUMFERENCE * (1 - shownProgress),
            }}
          />
          <circle
            cx={knobX}
            cy={knobY}
            r={11}
            className="rest-timer-knob"
            role="slider"
            tabIndex={0}
            aria-label={t('train.restDragAria')}
            aria-valuemin={0}
            aria-valuenow={Math.ceil((dragRemainingMs ?? remainingMs) / 1000)}
            aria-valuetext={digits}
            onKeyDown={(event) => {
              if (event.key === 'ArrowUp' || event.key === 'ArrowRight') onAdjust(DRAG_STEP_MS)
              else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') onAdjust(-DRAG_STEP_MS)
              else return
              event.preventDefault()
            }}
          />
        </svg>
        <div className="rest-timer-digits">{digits}</div>
      </div>

      <div className="rest-timer-adjust">
        <button
          type="button"
          className="btn secondary rest-timer-add"
          onClick={() => onAdjust(-REST_STEP_SEC * 1000)}
        >
          <IconMinus size={18} />
          {t('train.restSubtract15')}
        </button>
        <button type="button" className="btn secondary rest-timer-add" onClick={() => onAdjust(REST_STEP_SEC * 1000)}>
          <IconPlus size={18} />
          {t('train.restAdd15')}
        </button>
      </div>

      <button type="button" className="rest-timer-skip" onClick={onSkip}>
        {skipLabel ?? t('train.restSkip')}
      </button>
    </div>
  )
}
