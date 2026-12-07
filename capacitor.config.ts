import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Appli Android : le code web est embarqué dans l'APK (pas de chargement à
 * distance), servi sous le même nom d'hôte que le site public. Les retours de
 * connexion (Supabase, Google, Spotify) visent donc la même adresse, que
 * l'appli intercepte et sert depuis ses fichiers, et le stockage local garde
 * la même origine.
 */
const config: CapacitorConfig = {
  appId: 'com.cavalcantilp.fufsgym',
  appName: 'FufsGym',
  webDir: 'dist',
  server: {
    hostname: 'fufsgym.cavalcantilp.com',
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
