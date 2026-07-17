import { test, expect } from '@playwright/test';
import { JobsPage } from '../pages/jobsPage';
import { EasyApplyModal } from '../pages/easyApplyModal';
import { ACTIVE_USER, SEARCH_KEYWORD, SEARCH_LOCATION } from '../config';

/**
 * Test flow: open /jobs -> search for an Easy Apply job -> open the form -> validate the fields.
 * The session is prepared by tests/auth.setup.ts, which runs first via dependencies: ['setup'].
 *
 * This test NEVER clicks Submit — it always ends with Discard so no real application is sent.
 */
test.describe(`LinkedIn Easy Apply (user: ${ACTIVE_USER})`, () => {
  test('search for an Easy Apply job and validate the application form', async ({ page }) => {
    const jobsPage = new JobsPage(page);
    const modal = new EasyApplyModal(page);

    await test.step('Open the jobs page and search for Easy Apply jobs', async () => {
      await jobsPage.goto();
      await jobsPage.gotoSearch(SEARCH_KEYWORD, SEARCH_LOCATION);
      await jobsPage.assertLoggedIn();
      await jobsPage.waitForResults();
    });

    await test.step('Open the Easy Apply form of the first job', async () => {
      await jobsPage.openFirstJob();
      await modal.open();
    });

    await test.step('Check 1: the form has required fields', async () => {
      const count = await modal.countRequiredFields();
      expect(count, 'The Easy Apply form must have at least one required field').toBeGreaterThan(0);
    });

    await test.step('Check 2: an empty required field blocks the next step', async () => {
      await modal.assertRequiredFieldEnforcement();
    });

    await test.step('Check 3: the resume upload field accepts the right formats', async () => {
      await modal.goToResumeStep();
      const resume = await modal.getResumeUploadField();
      expect(resume.present, 'The Resume step must have a file upload field').toBe(true);
      expect(resume.accept, 'The upload field must declare that it accepts PDF').toContain('application/pdf');
    });

    await test.step('Close the form with Discard (never submit a real application)', async () => {
      await modal.discardSafely();
    });
  });
});
