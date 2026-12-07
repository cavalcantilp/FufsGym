// En premier : met de côté un éventuel lien de partage avant que quoi que ce soit ne lise l'URL.
import './lib/share'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppProvider } from './state/AppContext'
import { AuthProvider } from './state/AuthContext'
import { SyncProvider } from './state/SyncContext'
import { SyncGate } from './components/SyncGate'
import { SpotifyProvider } from './state/SpotifyContext'
import { App } from './App'
import './styles/global.css'
import { isNativeApp } from './lib/nativeRestAlarm'

// Appli Android : un service worker hérité de l'ancienne version (site chargé
// à distance) servirait encore les anciens fichiers. On le retire, puis on
// recharge une fois pour repartir des fichiers embarqués.
if (isNativeApp && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(async (registrations) => {
    if (!registrations.length) return
    await Promise.all(registrations.map((registration) => registration.unregister()))
    if ('caches' in window) {
      const keys = await caches.keys()
      await Promise.all(keys.map((key) => caches.delete(key)))
    }
    window.location.reload()
  })
}

const container = document.getElementById('root')
if (!container) throw new Error('#root introuvable')

createRoot(container).render(
  <StrictMode>
    <AuthProvider>
      <AppProvider>
        <SyncProvider>
          <SpotifyProvider>
            <SyncGate>
              <App />
            </SyncGate>
          </SpotifyProvider>
        </SyncProvider>
      </AppProvider>
    </AuthProvider>
  </StrictMode>,
)
