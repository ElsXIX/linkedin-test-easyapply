# LinkedIn Easy Apply — QA Automation Exercise

> **Note:** This project is for QA automation practice only. LinkedIn has bot detection and does not allow automated applications. Use a test account and the script always ends with **Discard** (no real application is submitted).

## Project Structure

```
src/
  config.ts
  logger.ts
  simpleReporter.ts
  pages/
    jobsPage.ts
    easyApplyModal.ts
  tests/
    auth.setup.ts
    easyApply.spec.ts

storage/          # saved login sessions (gitignored)
```

## Setup

```bash
npm install
npx playwright install chromium webkit msedge
cp .env.example .env
```

Update `.env` with your LinkedIn test account.

## Running

```bash
npm test                  # default
npm run test:chrome
npm run test:edge
npm run test:mobile:iphone
npm run test:mobile:galaxy

npm run login             # refresh login session only
```

## Session Handling

- Login is handled automatically before tests.
- A saved session is reused when valid.
- If the session expires, it is recreated automatically.
- Session files are stored under `storage/`.

## Multi-user Support

Configure users in `.env` and choose one via `TEST_USER`.

```bash
npm run test:user1
npm run test:user2
```

Each user has its own session file.

## Test Coverage

The automation validates:

- Login
- Job search (Easy Apply)
- Easy Apply modal
- Required field validation
- Resume upload field
- Safe discard (no application submitted)

## Current Status

| Platform | Status |
|----------|--------|
| Chrome | ✅ |
| Edge | ✅ |
| Galaxy S9+ | ✅ |
| iPhone 13 | ⚠️ Blocked by LinkedIn security verification |

## Known Limitations

- LinkedIn UI changes frequently, so locators may require maintenance.
- The script never submits an application or uploads a real resume.
- Some runs may be blocked by LinkedIn security checks (captcha / verification).
- Debugging relies on Playwright Trace and HTML Report.

For implementation details, design decisions, measurements, and investigation results, see **REPORT.md**.