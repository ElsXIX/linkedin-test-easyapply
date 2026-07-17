import { test as setup, Browser } from '@playwright/test';
import * as fs from 'fs';
import { ACTIVE_USER, FEED_URL, getStoragePath, getUser, LOGIN_URL, STORAGE_DIR, TIMEOUTS } from '../config';
import { logger } from '../logger';

/**
 * Log in with the real account and save the session to storage/<user>.json.
 *
 * Runs before every test (each test project declares dependencies: ['setup']).
 * - Session file exists and is still valid -> reuse it, skip the login.
 * - Session file exists but LinkedIn no longer accepts it -> delete it and log in again.
 * - No session file -> fill in the email/password from .env and wait up to TIMEOUTS.login (120s)
 *   to reach /feed. That window is long enough to type an OTP/captcha in the browser window if
 *   LinkedIn asks for one. If 120s pass without success -> report the error and stop.
 */
setup('log in and save the session', async ({ page, browser }) => {
  const storagePath = getStoragePath(ACTIVE_USER);

  if (fs.existsSync(storagePath)) {
    if (await isSessionStillValid(browser, storagePath)) {
      logger.info(`Session for "${ACTIVE_USER}" is still valid — skipping login.`);
      return;
    }
    // Important: a session can die even though its cookie has not expired (LinkedIn just stops
    // accepting it). Deleting the stale file here means the user never has to clean up by hand.
    logger.warn(`Session for "${ACTIVE_USER}" is no longer accepted by LinkedIn — deleting it and logging in again.`);
    fs.unlinkSync(storagePath);
  }

  const user = getUser(ACTIVE_USER);
  logger.info(`Logging in as "${user.id}" (${user.email})`);

  await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.navigation });

  // The login page is a React app: no #username/#password (the ids are generated), no <form>,
  // no button[type=submit], and the DOM is rendered twice -> anchor on the input type and filter
  // for the visible one. We submit with Enter because the UI is localised per account, so
  // matching the button by text would break. Details: REPORT.md 3.2.
  await page.locator('input[type="email"]').filter({ visible: true }).fill(user.email);
  const passwordInput = page.locator('input[type="password"]').filter({ visible: true });
  await passwordInput.fill(user.password);
  await passwordInput.press('Enter');

  logger.info(`Login form submitted. If LinkedIn asks for a captcha/OTP, type it in the browser window (up to ${TIMEOUTS.login / 1000}s).`);

  // Reaching /feed means the login worked.
  try {
    await page.waitForURL('**/feed/**', { timeout: TIMEOUTS.login });
  } catch {
    logger.error(`Login did not finish within ${TIMEOUTS.login / 1000}s for user "${user.id}".`);
    throw new Error('Login failed: wrong email/password, or the captcha/OTP was not entered in time.');
  }

  fs.mkdirSync(STORAGE_DIR, { recursive: true });
  await page.context().storageState({ path: storagePath });
  logger.info(`Login successful. Session saved to ${storagePath}`);
});

/**
 * Open /feed with the saved session. A valid session stays on /feed; a dead one gets
 * redirected to /login (measured — that is exactly how expired sessions failed before).
 */
async function isSessionStillValid(browser: Browser, storagePath: string): Promise<boolean> {
  logger.info('Checking whether the saved session is still valid...');
  const context = await browser.newContext({ storageState: storagePath });
  const checkPage = await context.newPage();
  try {
    await checkPage.goto(FEED_URL, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.navigation });
    await checkPage.waitForURL('**/feed/**', { timeout: TIMEOUTS.action });
    return true;
  } catch {
    return false;
  } finally {
    await context.close();
  }
}
