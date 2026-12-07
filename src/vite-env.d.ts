/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Numéro de build de l'APK Android, injecté par la compilation GitHub Actions. */
  readonly VITE_APP_BUILD?: string
}
