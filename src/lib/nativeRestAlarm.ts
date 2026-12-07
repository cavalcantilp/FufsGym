import { Capacitor, registerPlugin } from '@capacitor/core'

/**
 * Alarme de fin de repos pour l'appli Android : une notification locale
 * programmée chez le système, qui sonne même appli fermée ou écran verrouillé.
 * Sur le web, toutes ces fonctions ne font rien (le navigateur ne sait pas
 * programmer une notification à l'avance).
 */

const NOTIFICATION_ID = 4242
const CHANNEL_ID = 'rest-end'

export const isNativeApp = Capacitor.isNativePlatform()

/** Plugin maison de l'APK (RestLivePlugin.java) : chrono du repos dans une notification persistante. */
interface RestLivePlugin {
  show(options: { endAt: number; title: string; text: string; channelName: string }): Promise<void>
  hide(): Promise<void>
}
const RestLive = registerPlugin<RestLivePlugin>('RestLive')

type Plugin = typeof import('@capacitor/local-notifications').LocalNotifications
let pluginPromise: Promise<Plugin | null> | null = null

/** Charge le plugin, crée le canal sonore et demande l'autorisation, une seule fois. */
function plugin(channelName: string): Promise<Plugin | null> {
  if (!isNativeApp) return Promise.resolve(null)
  if (!pluginPromise) {
    pluginPromise = (async () => {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications')
        let perm = await LocalNotifications.checkPermissions()
        if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') {
          perm = await LocalNotifications.requestPermissions()
        }
        if (perm.display !== 'granted') return null
        await LocalNotifications.createChannel({
          id: CHANNEL_ID,
          name: channelName,
          importance: 5,
          visibility: 1,
          vibration: true,
        })
        return LocalNotifications
      } catch {
        return null
      }
    })()
  }
  return pluginPromise.then((p) => {
    // Autorisation refusée : on retentera au prochain minuteur (l'utilisateur a pu changer d'avis dans les réglages).
    if (!p) pluginPromise = null
    return p
  })
}

export interface RestAlarmText {
  title: string
  body: string
  channelName: string
  /** Notification persistante du chrono (titre, texte, nom du canal). */
  liveTitle: string
  liveText: string
  liveChannelName: string
}

/** Programme (ou reprogramme) la notification pour l'instant `endAt` (ms epoch). */
export async function scheduleRestAlarm(endAt: number, text: RestAlarmText): Promise<void> {
  const notifications = await plugin(text.channelName)
  if (!notifications) return
  try {
    await notifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] })
    if (endAt <= Date.now() + 500) return
    // Un APK plus ancien ne connaît pas ce plugin : l'alarme reste programmée quand même.
    RestLive.show({ endAt, title: text.liveTitle, text: text.liveText, channelName: text.liveChannelName }).catch(() => {})
    await notifications.schedule({
      notifications: [
        {
          id: NOTIFICATION_ID,
          title: text.title,
          body: text.body,
          channelId: CHANNEL_ID,
          smallIcon: 'ic_stat_fufsgym',
          autoCancel: true,
          schedule: { at: new Date(endAt), allowWhileIdle: true },
        },
      ],
    })
  } catch {
    // Échec côté système : le minuteur à l'écran reste fonctionnel.
  }
}

export async function cancelRestAlarm(): Promise<void> {
  if (!isNativeApp) return
  RestLive.hide().catch(() => {})
  if (!pluginPromise) return
  const notifications = await pluginPromise
  try {
    await notifications?.cancel({ notifications: [{ id: NOTIFICATION_ID }] })
  } catch {
    // Rien à annuler.
  }
}
