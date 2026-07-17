# LinkedIn Easy Apply — Technical Report

## 1. Objective

This project automates the LinkedIn Easy Apply flow for QA practice.

The goal is to validate:

- Login
- Job search
- Easy Apply modal
- Required field validation
- Resume upload field
- Safe exit (Discard)

The script never submits a real application.

---

## 2. Approach

The framework uses:

- Playwright + TypeScript
- Page Object Model
- Shared login session (`storageState`)
- Automatic session validation and refresh
- Separate sessions for multiple users

---

## 3. Results

| Scenario | Result |
|----------|--------|
| Chrome | ✅ |
| Edge | ✅ |
| Galaxy S9+ | ✅ |
| iPhone 13 | ⚠️ Blocked by LinkedIn security verification |

---

## 4. Findings

### LinkedIn UI

LinkedIn currently serves different UI generations.

- Login page uses modern React components.
- Job search and Easy Apply still use legacy components.

Because of this, locator strategies differ across pages.

---

### Session Persistence

Saved sessions improve execution speed but are unreliable on the live site.

During testing, LinkedIn frequently invalidated automated sessions and eventually required Security Verification.

The framework automatically recreates expired sessions.

---

### Mobile

Chrome, Edge and Android emulation completed successfully.

iPhone automation reached the expected workflow but the final verification run was blocked by LinkedIn security checks rather than a Playwright issue.

---

## 5. Design Decisions

Several implementation choices were made intentionally.

- Never submit a real application.
- Never upload a real resume.
- Reuse valid sessions whenever possible.
- Keep tests independent from manual login.

---

## 6. Limitations

- LinkedIn frequently changes its UI.
- Bot detection may interrupt automated runs.
- Live production is less stable than a controlled test environment.

---

## 7. Conclusion

The framework successfully validates the Easy Apply workflow while avoiding side effects on the LinkedIn account.

The main challenge is not Playwright itself but LinkedIn's anti-automation mechanisms.

For production systems, a dedicated test environment is recommended over automation against the live website.