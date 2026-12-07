import { useEffect, useState } from 'react'
import { useApp } from '../state/AppContext'
import { downloadApk, newerApkBuild } from '../lib/appUpdate'

/** Appli Android : bandeau « mise à jour disponible », vérifié au démarrage et au retour dans l'appli. */
export function ApkUpdateBanner() {
  const { t } = useApp()
  const [latest, setLatest] = useState<number | null>(null)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    let lastCheck = 0
    const check = () => {
      // Au plus une vérification par heure : l'API GitHub limite les appels anonymes.
      if (Date.now() - lastCheck < 60 * 60 * 1000) return
      lastCheck = Date.now()
      newerApkBuild(controller.signal).then(setLatest)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') check()
    }
    check()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      controller.abort()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  if (!latest || dismissed) return null

  return (
    <div style={{ padding: '0 16px' }}>
      <div className="notice info" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ flex: 1 }}>{t('apk.available')}</span>
        <button type="button" className="btn" style={{ width: 'auto', padding: '8px 14px' }} onClick={downloadApk}>
          {t('apk.update')}
        </button>
        <button
          type="button"
          className="btn secondary"
          style={{ width: 'auto', padding: '8px 12px' }}
          onClick={() => setDismissed(true)}
        >
          {t('apk.later')}
        </button>
      </div>
    </div>
  )
}
