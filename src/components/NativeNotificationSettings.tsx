import { useCallback, useEffect, useState } from 'react'
import { useApp } from '../state/AppContext'
import {
  isNativeApp,
  nativeNotificationStatus,
  requestNativeNotifications,
  testRestAlarm,
  type NativeNotificationStatus,
} from '../lib/nativeRestAlarm'

const ON_ANDROID = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)

/**
 * Carte des réglages, sur Android seulement : autoriser les notifications de
 * fin de repos, les tester, et afficher l'état technique en cas de souci.
 */
export function NativeNotificationSettings() {
  const { t } = useApp()
  const [status, setStatus] = useState<NativeNotificationStatus | null>(null)
  const [result, setResult] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(() => {
    nativeNotificationStatus().then(setStatus).catch((error) => setResult(String(error)))
  }, [])

  useEffect(() => {
    if (ON_ANDROID || isNativeApp) refresh()
  }, [refresh])

  if (!ON_ANDROID && !isNativeApp) return null

  const allow = async () => {
    setBusy(true)
    setResult(await requestNativeNotifications())
    setBusy(false)
    refresh()
  }

  const test = async () => {
    setBusy(true)
    const outcome = await testRestAlarm(10, {
      title: t('rest.notifTitle'),
      body: t('rest.notifBody'),
      channelName: t('rest.channelName'),
      liveTitle: t('train.restTimerLabel'),
      liveText: t('rest.liveText'),
      liveChannelName: t('rest.liveChannel'),
    })
    setResult(outcome)
    setBusy(false)
    refresh()
  }

  const granted = status?.display === 'granted'

  return (
    <div className="card">
      <div className="card-title">{t('notif.title')}</div>
      {!isNativeApp ? (
        <p className="hint">{t('notif.webOnly')}</p>
      ) : (
        <>
          <p className="hint">{granted ? t('notif.granted') : t('notif.notGranted')}</p>
          <div className="stack" style={{ marginTop: 12 }}>
            {!granted ? (
              <button type="button" className="btn" onClick={allow} disabled={busy}>
                {t('notif.allow')}
              </button>
            ) : null}
            <button type="button" className="btn secondary" onClick={test} disabled={busy}>
              {t('notif.test')}
            </button>
          </div>
        </>
      )}
      {status ? (
        <p className="hint" style={{ marginTop: 12, fontSize: '0.72rem', fontFamily: 'monospace', wordBreak: 'break-word' }}>
          native={String(status.native)} bridge={String(status.bridge)} ln={String(status.localNotifications)} live=
          {String(status.restLive)} perm={status.display} exact={status.exactAlarm}
          {status.error ? ` err=${status.error}` : ''}
          {result ? ` → ${result}` : ''}
        </p>
      ) : null}
    </div>
  )
}
