/// <reference types="vite/client" />

// Defines the environment variables available to the client.
interface ImportMetaEnv {
  readonly VITE_TURNSTILE_SITE_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
