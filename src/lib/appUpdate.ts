import { isNativeApp } from './nativeRestAlarm'

/**
 * Mises à jour de l'appli Android (APK installé hors Play Store) : compare le
 * numéro de build embarqué au dernier APK publié sur GitHub.
 */

export const APK_URL = 'https://github.com/cavalcantilp/FufsGym/releases/download/android-latest/FufsGym.apk'
const RELEASE_API = 'https://api.github.com/repos/cavalcantilp/FufsGym/releases/tags/android-latest'

/** Numéro du run GitHub qui a compilé cet APK (0 hors compilation Android). */
export const APP_BUILD = Number(import.meta.env.VITE_APP_BUILD ?? 0) || 0

/** Renvoie le numéro du dernier APK publié s'il est plus récent que celui installé, sinon null. */
export async function newerApkBuild(signal?: AbortSignal): Promise<number | null> {
  if (!isNativeApp || !APP_BUILD) return null
  try {
    const response = await fetch(RELEASE_API, { signal, headers: { Accept: 'application/vnd.github+json' } })
    if (!response.ok) return null
    const release = (await response.json()) as { body?: string | null; name?: string | null }
    const match = /build (\d+)/i.exec(`${release.name ?? ''} ${release.body ?? ''}`)
    const latest = match ? Number(match[1]) : 0
    return latest > APP_BUILD ? latest : null
  } catch {
    return null
  }
}

/** Ouvre le téléchargement de l'APK (Chrome le récupère, Android propose ensuite la mise à jour). */
export function downloadApk(): void {
  window.location.href = APK_URL
}
