import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Coquille Android : l'appli charge le site en ligne, si bien que chaque
 * déploiement web arrive dans l'APK sans le réinstaller. Le code natif ne sert
 * qu'à ce que le web ne sait pas faire (notification de fin de repos à l'heure).
 */
const config: CapacitorConfig = {
  appId: 'com.cavalcantilp.fufsgym',
  appName: 'FufsGym',
  webDir: 'dist',
  server: {
    url: 'https://fufsgym.cavalcantilp.com',
    androidScheme: 'https',
    // Connexions (compte, Google, Spotify) gardées dans l'appli plutôt que renvoyées vers Chrome,
    // sinon la session atterrirait dans le navigateur et non dans l'appli.
    allowNavigation: ['*.supabase.co', 'accounts.google.com', 'accounts.spotify.com', 'www.spotify.com', 'challenge.spotify.com'],
  },
  // Google refuse sa page de connexion aux WebView qui s'annoncent comme telles :
  // l'appli se présente donc comme Chrome pour Android.
  overrideUserAgent:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
  android: {
    backgroundColor: '#0b0d10',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_fufsgym',
      iconColor: '#ff4d4d',
    },
  },
}

export default config
