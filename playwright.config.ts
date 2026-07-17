import { defineConfig, devices } from '@playwright/test';
import { ACTIVE_USER, getStoragePath, HEADLESS, TIMEOUTS } from './src/config';

// On failure Playwright writes test-results/<test>/error-context.md, a prompt for AI assistants
// that embeds an ARIA snapshot of the whole page — on LinkedIn that was 1147 lines of noise.
// This switch keeps the file down to the error itself (measured: 634 -> 28 lines).
process.env.PLAYWRIGHT_NO_COPY_PROMPT = '1';

// The setup project (tests/auth.setup.ts) logs in and writes this file before any test runs.
const storageState = getStoragePath(ACTIVE_USER);

// Every test project shares the ACTIVE_USER session and waits for setup to finish.
const testProject = (name: string, use: Record<string, unknown>) => ({
  name,
  testMatch: /easyApply\.spec\.ts/,
  use: { ...use, storageState },
  dependencies: ['setup'],
});

export default defineConfig({
  testDir: './src/tests',
  timeout: TIMEOUTS.test, // whole-test budget, must be larger than TIMEOUTS.navigation
  retries: process.env.CI ? 1 : 0,
  // Custom reporter: on failure it logs only the reason, no code frames or stack traces.
  // The HTML report keeps the full detail when you need to dig in.
  reporter: [['./src/simpleReporter.ts'], ['html', { open: 'never' }]],

  use: {
    headless: HEADLESS,
    actionTimeout: TIMEOUTS.action,
    navigationTimeout: TIMEOUTS.navigation,
    trace: 'retain-on-failure', // keep traces only for failures, no disk cost when passing
  },

  expect: { timeout: TIMEOUTS.action },

  projects: [
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
      // Always show a real browser: login may need a human to type an OTP/captcha.
      use: { headless: false },
      // Must exceed TIMEOUTS.login (120s), otherwise the test times out before login can report.
      timeout: TIMEOUTS.login + TIMEOUTS.navigation,
    },
    testProject('chromium-desktop', { ...devices['Desktop Chrome'] }),
    testProject('edge-desktop', { ...devices['Desktop Edge'], channel: 'msedge' }),
    testProject('mobile-iphone13', { ...devices['iPhone 13'] }),
    // Playwright has no 'Galaxy S9' preset, only 'Galaxy S9+'. A wrong name makes devices[...]
    // undefined, which spreads to {} and silently runs the test as desktop with no error.
    testProject('mobile-galaxy-s9', { ...devices['Galaxy S9+'] }),
  ],
});
