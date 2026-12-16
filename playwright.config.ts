import { defineConfig, devices } from '@playwright/test';

// Anderer Port, falls 4173 belegt ist: `E2E_PORT=4180 npm run e2e`.
const PORT = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    // „Kurz erklärt“ ist für alle Tests ausgeblendet. e2e/einstellungen.spec.ts startet ohne diese Vorgabe.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: `http://localhost:${PORT}`,
          localStorage: [{ name: 'psng-intro', value: 'hidden' }],
        },
      ],
    },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run dev:demo -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    // „Mit Claude verarbeiten“ ist in den Tests an (e2e/ki.spec.ts), ausgeliefert ist es aus.
    env: { VITE_AI: 'on' },
    // Nie einen fremden Server auf dem Port mitbenutzen (z. B. aus einem anderen Checkout):
    // sonst testet Playwright still anderen Code. Der eigene Start dauert nur ein paar Sekunden.
    reuseExistingServer: false,
  },
});
