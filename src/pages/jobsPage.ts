import { Page, Locator, expect } from '@playwright/test';
import { ACTIVE_USER, buildEasyApplySearchUrl, JOBS_URL, TIMEOUTS } from '../config';
import { logger } from '../logger';

/**
 * The /jobs page (search + results list).
 *
 * LinkedIn runs two UI generations side by side: the /jobs home page uses [data-testid], while
 * /jobs/search is still the old build (.scaffold-layout / .job-card-container). Locators from
 * one page do not work on the other.
 */
export class JobsPage {
  readonly page: Page;
  readonly signInLinks: Locator;
  readonly jobCards: Locator;
  readonly firstJobCard: Locator;

  constructor(page: Page) {
    this.page = page;
    // Marker for "not logged in". We do not use [data-testid="primary-nav"]: on mobile the
    // /jobs home page has no such element even when logged in (see REPORT.md 5.2).
    this.signInLinks = page.locator('a[href*="/login"]');
    // Not li[data-occludable-job-id]: the virtual list renders 25 empty <li> placeholders while
    // there are only 7 real jobs, so .first() can land on an empty card.
    this.jobCards = page.locator('div.job-card-container');
    this.firstJobCard = this.jobCards.first();
  }

  async goto() {
    logger.info(`Opening jobs page: ${JOBS_URL}`);
    await this.page.goto(JOBS_URL, {
      waitUntil: 'domcontentloaded',
      timeout: TIMEOUTS.navigation,
    });
  }

  /** Go to the results page with the Easy Apply filter applied (see config.buildEasyApplySearchUrl). */
  async gotoSearch(keyword: string, location: string) {
    const url = buildEasyApplySearchUrl(keyword, location);
    logger.info(`Searching Easy Apply jobs: keyword="${keyword}" location="${location}"`);
    await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.navigation });

    // The filter must actually be applied, otherwise we would open a job without Easy Apply.
    await expect(this.page, 'LinkedIn dropped the Easy Apply filter (f_AL=true) from the URL').toHaveURL(
      /[?&]f_AL=true/,
      { timeout: TIMEOUTS.action }
    );
  }

  /**
   * Check that the session is still valid. Call this on the search results page.
   *
   * When you are not logged in LinkedIn does NOT redirect to /login — it serves the guest page
   * with HTTP 200 and keeps the same URL (REPORT.md 3.4). So we have to check the DOM: any
   * remaining /login link means we are looking at the guest version. Failing here keeps the
   * error honest instead of it surfacing later as a confusing "locator not found".
   */
  async assertLoggedIn() {
    try {
      await expect(this.signInLinks).toHaveCount(0, { timeout: TIMEOUTS.action });
    } catch {
      logger.error(`LinkedIn is serving the guest page (URL: ${this.page.url()})`);
      logger.error('The session died mid-run. Run the tests again — the login step checks the saved session, deletes it if invalid, and signs in again.');
      throw new Error(`Not logged in: the session for "${ACTIVE_USER}" is no longer valid. Re-run to log in again.`);
    }
  }

  async waitForResults() {
    await expect(this.firstJobCard, 'No Easy Apply jobs found in the search results').toBeVisible({
      timeout: TIMEOUTS.action,
    });
    logger.info(`Found ${await this.jobCards.count()} jobs in the results list`);
  }

  async openFirstJob() {
    logger.info('Opening the first job in the list');
    await this.firstJobCard.click({ timeout: TIMEOUTS.action });
  }
}
