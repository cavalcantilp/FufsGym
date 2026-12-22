import { useEffect, useRef, useState } from 'react'
import { useApp } from '../state/AppContext'
import { useWakeLock } from '../hooks/useWakeLock'
import { RestTimer, formatRestDigits, playChime } from './RestTimer'
import { RestTimerBanner } from './RestTimerBanner'
import { cancelRestAlarm, isNativeApp, scheduleRestAlarm } from '../lib/nativeRestAlarm'

/** Au-delà de ce retard, la fin du repos a eu lieu pendant que l'appli dormait. */
const LATE_MS = 3000

/**
 * Point unique de décompte du minuteur de repos, monté au niveau de l'appli
 * (donc jamais démonté par un changement d'onglet). Bascule entre l'affichage
 * plein écran et le bandeau réduit selon `activeRestTimer.minimized`, tous
 * deux dérivés du même chrono pour ne jamais désynchroniser l'un de l'autre.
 */
export function RestTimerHost() {
  const { t, activeRestTimer, extendRestTimer, minimizeRestTimer, restoreRestTimer, stopRestTimer } = useApp()
  useWakeLock(activeRestTimer !== null)
  const [now, setNow] = useState(() => Date.now())
  const firedKeyRef = useRef<number | null>(null)
  const [lateMs, setLateMs] = useState<number | null>(null)
  const endAt = activeRestTimer ? activeRestTimer.startedAt + activeRestTimer.totalMs : null
  const alarmText = () => ({
    title: t('rest.notifTitle'),
    body: t('rest.notifBody'),
    channelName: t('rest.channelName'),
    liveTitle: activeRestTimer?.label ?? t('train.restTimerLabel'),
    liveText: t('rest.liveText'),
    liveChannelName: t('rest.liveChannel'),
  })
  // Annulation anticipée quand la fin arrive appli ouverte : le carillon suffit.
  const foregroundCancelRef = useRef<number | null>(null)

  // Appli Android : notification programmée chez le système pour l'heure de fin,
  // reprogrammée à chaque ajustement, annulée si le repos est passé.
  useEffect(() => {
    if (!isNativeApp) return
    if (endAt === null) {
      cancelRestAlarm()
      return
    }
    foregroundCancelRef.current = null
    scheduleRestAlarm(endAt, alarmText())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endAt])

  // Appli remise au premier plan puis renvoyée en arrière-plan : la notification
  // éventuellement annulée doit être reprogrammée.
  useEffect(() => {
    if (!isNativeApp || endAt === null) return
    const onVisibility = () => {
      if (document.visibilityState !== 'hidden' || endAt <= Date.now()) return
      foregroundCancelRef.current = null
      scheduleRestAlarm(endAt, alarmText())
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endAt, t])

  useEffect(() => {
    if (lateMs === null) return
    const timeout = setTimeout(() => setLateMs(null), 5000)
    return () => clearTimeout(timeout)
  }, [lateMs])

  useEffect(() => {
    if (!activeRestTimer) return
    const interval = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(interval)
  }, [activeRestTimer?.key])

  const totalMs = activeRestTimer?.totalMs ?? 0
  const elapsedMs = activeRestTimer ? now - activeRestTimer.startedAt : 0
  const remainingMs = activeRestTimer ? Math.max(0, totalMs - elapsedMs) : 0
  const progress = activeRestTimer ? Math.min(1, elapsedMs / Math.max(1, totalMs)) : 0

  useEffect(() => {
    if (!activeRestTimer || remainingMs > 0) return
    if (firedKeyRef.current === activeRestTimer.key) return
    firedKeyRef.current = activeRestTimer.key
    const late = Date.now() - (activeRestTimer.startedAt + activeRestTimer.totalMs)
    if (late > LATE_MS) {
      // Fin survenue appli en arrière-plan : on le signale au retour plutôt que de rester muet.
      setLateMs(late)
      navigator.vibrate?.([200, 100, 200])
      stopRestTimer()
      return
    }
    playChime()
    const timeout = setTimeout(stopRestTimer, 1400)
    return () => clearTimeout(timeout)
  }, [activeRestTimer, remainingMs, stopRestTimer])

  // Fin imminente appli ouverte : le carillon prend le relais de la notification.
  useEffect(() => {
    if (!isNativeApp || !activeRestTimer || document.visibilityState !== 'visible') return
    if (remainingMs > 1500 || foregroundCancelRef.current === activeRestTimer.key) return
    foregroundCancelRef.current = activeRestTimer.key
    cancelRestAlarm()
  }, [activeRestTimer, remainingMs])

  const lateToast =
    lateMs !== null ? (
      <div className="toast" role="status">
        {t('rest.lateDone', { time: formatRestDigits(lateMs) })}
      </div>
    ) : null

  if (!activeRestTimer) return lateToast

  return activeRestTimer.minimized ? (
    <>
    {lateToast}
    <RestTimerBanner
      remainingMs={remainingMs}
      progress={progress}
      label={activeRestTimer.label}
      onExpand={restoreRestTimer}
      onAdd={() => extendRestTimer(15_000)}
      onSkip={stopRestTimer}
    />
    </>
  ) : (
    <RestTimer
      remainingMs={remainingMs}
      totalMs={totalMs}
      progress={progress}
      label={activeRestTimer.label}
      skipLabel={activeRestTimer.skipLabel}
      onAdjust={extendRestTimer}
      onMinimize={minimizeRestTimer}
      onSkip={stopRestTimer}
    />
  )
}
