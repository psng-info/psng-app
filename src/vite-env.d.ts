/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** `sheets` (echte Google Sheets mit Login) oder `demo` (Fixtures ohne Login). */
  readonly VITE_DATA?: 'sheets' | 'demo';
  /** `on` zeigt „Mit Claude verarbeiten“, sonst ist alles dazu ausgeblendet. */
  readonly VITE_AI?: 'on' | 'off';
  /** Öffentliche OAuth Client ID aus der Google Cloud Console. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  /** Wird beim Build aus package.json gesetzt (Cache-Buster). */
  readonly VITE_APP_VERSION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
