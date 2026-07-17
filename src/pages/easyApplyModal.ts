import { Page, Locator, expect } from '@playwright/test';
import { TIMEOUTS } from '../config';
import { logger } from '../logger';

/**
 * The Easy Apply modal — a wizard: Contact info -> Resume -> ... -> Review -> Submit.
 * It never clicks Submit: every test ends with discardSafely().
 */
export class EasyApplyModal {
  readonly page: Page;
  readonly easyApplyButton: Locator;
  readonly modal: Locator;
  readonly resumeUploadInput: Locator;
  readonly submitOrNextButton: Locator;
  readonly dismissButton: Locator;
  readonly discardButton: Locator;
  readonly requiredFields: Locator;
  readonly requiredTextInputs: Locator;
  readonly errorMessages: Locator;

  constructor(page: Page) {
    this.page = page;
    // The real aria-label is "Easy Apply to <job> at <company>" -> do not anchor with ^$.
    this.easyApplyButton = page.getByRole('button', { name: /easy apply/i }).first();
    this.modal = page.locator('div.jobs-easy-apply-modal, div[role="dialog"]').first();
    // Hidden input; its id embeds the job id as a URN, so type is the only stable anchor.
    this.resumeUploadInput = this.modal.locator('input[type="file"]').first();
    // The accessible name comes from aria-label ("Continue to next step"), not the visible text ("Next").
    this.submitOrNextButton = this.modal
      .getByRole('button', { name: /continue to next step|next|review|submit application/i })
      .last();
    this.dismissButton = page.getByRole('button', { name: /dismiss/i }).first();
    this.discardButton = page.getByRole('button', { name: /discard/i }).first();
    // [required], not [aria-required]: the form has 5 required fields but only the 2 <select>
    // elements carry aria-required (see REPORT.md 3.6).
    this.requiredFields = this.modal.locator('[required]');
    this.requiredTextInputs = this.modal.locator('input[required]');
    this.errorMessages = this.modal.locator('.artdeco-inline-feedback--error');
  }

  /** Click an element if it shows up. Only swallows "did not appear"; click errors still throw. */
  private async clickIfAppears(locator: Locator, timeout: number): Promise<boolean> {
    try {
      await locator.waitFor({ state: 'visible', timeout });
    } catch {
      return false;
    }
    await locator.click({ timeout: TIMEOUTS.action });
    return true;
  }

  async open() {
    await expect(this.easyApplyButton, 'This job has no Easy Apply button').toBeVisible({
      timeout: TIMEOUTS.action,
    });
    logger.info('Clicking the Easy Apply button');
    await this.easyApplyButton.click();

    await expect(this.modal, 'The Easy Apply modal did not open after the click').toBeVisible({
      timeout: TIMEOUTS.action,
    });
  }

  async countRequiredFields(): Promise<number> {
    const count = await this.requiredFields.count();
    logger.info(`Found ${count} required fields ([required]) in the form`);
    if (count === 0) {
      logger.warn('No [required] field found — either the form requires nothing, or the locator needs updating.');
    }
    return count;
  }

  /**
   * Check that the form refuses to move on while a required field is empty.
   *
   * LinkedIn pre-fills all of the Contact info from the profile, so we have to clear a required
   * field on purpose; simply opening the form and clicking Next proves nothing because the form
   * is already valid. The original value is restored once the check is done.
   */
  async assertRequiredFieldEnforcement() {
    const field = this.requiredTextInputs.first();
    const label = await field.evaluate((el: HTMLInputElement) => el.labels?.[0]?.innerText.trim() ?? '(no label)');
    const originalValue = await field.inputValue();

    logger.info(`Clearing required field "${label}", then trying to continue`);
    await field.fill('');

    // The exercise assumes the button is disabled until the form is complete. LinkedIn does not
    // do that: the button stays enabled and only validates on click. So we record the real state
    // in the log instead of asserting against a wrong assumption.
    const nextDisabled = await this.submitOrNextButton.isDisabled({ timeout: TIMEOUTS.short });
    logger.info(`Button state while a required field is empty: disabled=${nextDisabled}`);

    if (nextDisabled) {
      logger.info('The Next button is disabled — that is also valid enforcement');
    } else {
      await this.submitOrNextButton.click({ timeout: TIMEOUTS.action });
      await expect(
        this.errorMessages.first(),
        `The form showed no error even though required field "${label}" is empty — validation is missing`
      ).toBeVisible({ timeout: TIMEOUTS.short });
      logger.info(`The form reported the expected error: "${(await this.errorMessages.first().innerText()).trim()}"`);
    }

    await expect(this.modal, 'The modal closed even though a required field is empty').toBeVisible({
      timeout: TIMEOUTS.short,
    });

    await field.fill(originalValue); // restore the value LinkedIn pre-filled
  }

  /** Move to the Resume step — the upload field lives on step 2, not step 1. */
  async goToResumeStep() {
    logger.info('Moving to the Resume step');
    await this.submitOrNextButton.click({ timeout: TIMEOUTS.action });
    await expect(this.resumeUploadInput, 'Could not reach the Resume step (no upload field found)').toBeAttached({
      timeout: TIMEOUTS.action,
    });
  }

  /**
   * Read the resume upload field. It deliberately does not call setInputFiles: a real upload
   * leaves a junk file in the account's resume library for good (Discard does not remove it).
   */
  async getResumeUploadField(): Promise<{ present: boolean; accept: string | null }> {
    const present = (await this.resumeUploadInput.count()) > 0;
    const accept = present ? await this.resumeUploadInput.getAttribute('accept') : null;
    logger.info(`Resume upload field: present=${present} accept="${accept}"`);
    return { present, accept };
  }

  /** Close the modal without submitting. The confirm popup has Discard and Save — pick Discard. */
  async discardSafely() {
    logger.info('Closing the modal with Discard (never submitting for real)');

    if (!(await this.clickIfAppears(this.dismissButton, TIMEOUTS.short))) {
      logger.warn('No dismiss button found, pressing Escape to close the modal');
      await this.page.keyboard.press('Escape');
    }

    if (!(await this.clickIfAppears(this.discardButton, TIMEOUTS.short))) {
      logger.info('No discard confirmation popup — the modal probably closed straight away');
    }

    await expect(this.modal, 'The Easy Apply modal is still open after discarding').toBeHidden({
      timeout: TIMEOUTS.action,
    });
  }
}
