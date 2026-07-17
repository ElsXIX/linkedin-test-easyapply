> **Executive log** — the full, unabridged technical record behind [REPORT.md](../REPORT.md).
> Every locator decision, measurement, and blocking incident is documented here with the
> numbers it was based on. REPORT.md is the summary; this is the evidence.

# Report: LinkedIn Easy Apply test automation

> Every number in this report was **measured directly against linkedin.com** on 16-17/07/2026 with
> a real logged-in session — none of it is guessed from documentation or memory.
> Anything that could not be measured is explicitly marked **NOT VERIFIED**.

---

## 1. Summary

| Item | Status |
|---|---|
| Task 1 — script navigates /jobs, searches Easy Apply, opens the form | PASS — actually run |
| Task 2 — validate required field / upload / button state | PASS — actually run |
| Task 3 — logging & error handling | PASS — actually run |
| Task 4 — CI/CD & maintenance | Done — sections 6-7 of this report |
| Req 1 — runs on Chrome **and** Edge | PASS — both |
| Req 2 — mobile emulation (iPhone 13, Galaxy S9+) | Galaxy S9+ PASSed once; iPhone 13 fix verified at probe level. Blocked before it could be confirmed — see 5.2 + 5.3 |
| Req 3 — multi-user session handling | Mechanism done; LinkedIn killed the session twice, then escalated to a security checkpoint — see 5.3 |

### 1.1. Requirement-by-requirement traceability

Legend: **PASS** actually run · **TODO** doable, not finished · **BLOCKED** not a code problem ·
**BY DESIGN** deliberately not done (with a reason)

| # | Requirement (verbatim) | Status | Notes |
|---|---|---|---|
| 1a | *navigates to linkedin.com/jobs* | PASS | |
| 1b | *Searches for a job with the "Easy Apply" option* | PASS (partly blocked) | The old search box **was removed by LinkedIn** and replaced with a free-text field. Same outcome achieved via `f_AL=true` (3.5) |
| 1c | *validates the presence of required fields (name, email, resume upload)* | PASS | name + email on step 1; **resume upload on step 2** (3.6) |
| 2a | *Required field enforcement* | PASS | Cleared "First name" → `"Please enter a valid first name"`, stayed on 0% |
| 2b | *File upload field behavior* | BY DESIGN (partial) | Validates the field + `accept`; **no real upload** — see section 4 |
| 2c | *Button state (disabled until form is complete)* | BLOCKED | **LinkedIn never disables the button** — the exercise's assumption is wrong, see below |
| 3a | *capture Missing elements* | PASS | |
| 3b | *capture Unexpected page behavior* | PASS | Detects the guest page — the real "unexpected" case (5.3) |
| 3c | *capture Timeout or navigation failures* | PASS | |
| 4 | *Describe CI/CD + maintain over time* | PASS | Sections 6-7 |
| R1 | *runnable on both Chrome and Edge* | PASS | Both pass |
| R2 | *mobile emulation (iPhone 13, Galaxy S9)* | Galaxy PASS; iPhone BLOCKED | Galaxy S9+ passed a full suite run once. iPhone: root cause found and fix verified on 3 engines, but LinkedIn escalated to a security checkpoint that blocks the exact `/feed` step mobile needs (5.2 + 5.3). Playwright only ships `Galaxy S9+` |
| R3a | *Logging in multiple users* | TODO + BLOCKED | The code supports N users; **only user1 could be verified** — see the one-account rule below |
| R3b | *Maintaining login sessions across tests* | PASS short-term; BLOCKED long-term | Reused across all 4 projects within a run; but LinkedIn killed the session (twice) and then **escalated to a security checkpoint** — the cost grows over time, see 5.3 |
| R3c | *Workaround strategies if login persistence is not feasible* | PASS | 5.3 + 6.2 — backed by **real measurements**, not speculation |

### 1.2. Three things that are genuinely blocked (no code can fix them)

**(a) "Button disabled until form is complete" — the exercise assumes something false.**
This is not a case of "we couldn't do it": **LinkedIn does not implement that pattern.** Measured:
`disabled=false` while a required field is empty. LinkedIn validates **on click** and then shows an
inline error. So the script asserts the *real* behaviour (blocked + error message) and **records**
the button state in the log, rather than asserting a false assumption — `toBeDisabled()` here would
be red forever without a single bug behind it.

**(b) Automated login in CI — permanently blocked.**
It needs a human for captcha/OTP. It cannot be automated, and it **should not** be worked around.
This is exactly why the architecture separates them: log in outside the pipeline, then feed the
`storageState` into CI via a secret (6.2).

**(c) Long-lived session persistence — actively blocked.**
Not a cookie expiry problem (`li_at` was valid until **2027-07-16**) but **the server refusing it**.
LinkedIn's bot defence silently downgrades the response to the guest page, **keeping HTTP 200 and
the same URL**. This can be mitigated (run rarely, `workers: 1`, refresh the session) but **not
solved**.

### 1.3. The multi-user requirement conflicts with LinkedIn's own terms

The exercise asks for *"Logging in multiple users"*. But **LinkedIn's User Agreement says each
person may create only one account.** So demonstrating multi-user legitimately means borrowing
**someone else's** account — creating a second account for yourself violates the terms, and a
brand-new account used for automation is the most likely to be restricted.

→ How this was handled: **the code supports N users** (a `USERS` map, one session file per user,
selected via `TEST_USER`), and the mechanism is proven with user1; but **no fake user2 was created**
just to demo it. That is a limitation of the exercise, not of the script.

Real run output (16/07/2026 17:22):

```
[INFO] Opening jobs page: https://www.linkedin.com/jobs
[INFO] Searching Easy Apply jobs: keyword="QA Engineer" location="Vietnam"
[INFO] Found 7 jobs in the results list
[INFO] Clicking the Easy Apply button
[INFO] Found 5 required fields ([required]) in the form
[INFO] Clearing required field "First name", then trying to continue
[INFO] Button state while a required field is empty: disabled=false
[INFO] The form reported the expected error: "Please enter a valid first name"
[INFO] Moving to the Resume step
[INFO] Resume upload field: present=true accept="application/msword,...,application/pdf"
[INFO] Closing the modal with Discard (never submitting for real)
  ok 1 [chromium-desktop] (13.9s)
  ok 1 [edge-desktop]
```

---

## 2. Method: measure, don't guess

The initial script had **never been run once** — its locators were written from memory of an older
LinkedIn. Running it for real exposed this:

| Assumed locator | Reality |
|---|---|
| `#username` | **0 elements** |
| `#password` | **0 elements** |
| `form button[type="submit"]` | **0 elements** |
| `getByRole('combobox', {name:/search by title/i})` | **0 elements** |
| `getByRole('button', {name:/^easy apply$/i})` | **0 elements** (the `^...$` anchor misses) |
| `[aria-required="true"]` | 2 — but there are actually **5** required fields |

**Methodological takeaway**: against a third-party site, locators written from memory are almost
always wrong. The process used here was: open the real DOM → count elements → only then write the
locator → run it again to confirm.

---

## 3. Analysis of LinkedIn's system

### 3.1. LinkedIn runs TWO UI generations side by side

This is the most important architectural finding — it dictates the whole locator strategy:

| Page | Generation | Characteristics |
|---|---|---|
| `/login` | **New** (React) | No `<form>`, ids generated by React `useId`, hashed classes |
| `/jobs` (home) | **New** | Has `[data-testid]`, free-text search box |
| `/jobs/search` | **Old** | `.scaffold-layout`, `.job-card-container`, `.artdeco-*`, **0 `data-testid`** |
| Easy Apply modal | **Old** | `.jobs-easy-apply-modal`, `.artdeco-modal` |

Consequence: **no single locator strategy works across the site.** The new pages allow
`data-testid`; the old ones force `artdeco`/`jobs-*` classes — which LinkedIn makes no promise
to keep.

### 3.2. The login page (new generation) — why the classic locators all died

Measured:

```
== total <input>: 6        (3 fields x 2 DOM copies)
   id="«Refvd3ksopa55j6»" type="email"     visible=false
   id="«Refvl3ksopa55j6»" type="email"     visible=true
== form: 0        <-- there is NO <form> at all
== button: 8      (all type="button"; no type="submit" anywhere)
   class="be08cf86 _7eb5685c fc50f657..."  <-- hashed classes
```

Four problems at once:

1. **No `<form>`** → any `form button[...]` selector is dead.
2. **Ids generated by React `useId`** (`«Refvd3ksopa55j6»`) → change on every render, unusable.
3. **Hashed classes** (`be08cf86`) → carry no meaning and change on every build.
4. **The DOM is rendered twice** (one hidden, one visible — probably per breakpoint) → a naive
   locator matches 2 elements → Playwright **strict mode violation**.

**Solution**: anchor on the one semantic attribute left (`input[type="email"]`) + filter `visible`:

```ts
await page.locator('input[type="email"]').filter({ visible: true }).fill(user.email);
const passwordInput = page.locator('input[type="password"]').filter({ visible: true });
await passwordInput.fill(user.password);
await passwordInput.press('Enter');   // submit with Enter
```

### 3.3. Localisation — matching by text is a trap

Measured: **the login page came back in Vietnamese** (`title: "Đăng nhập LinkedIn"`, button
`"Đăng nhập"`), while the **post-login UI was in English** (`aria-label="Easy Apply to ... at ..."`).

So the language depends on **login state + account settings** and is not even consistent within one
session. → **Never match locators by visible text.** That is why the login form is submitted with
`press('Enter')` instead of clicking the `"Đăng nhập"` button.

### 3.4. No redirect when logged out — the authwall is invisible

Measured: logged out, visiting `https://www.linkedin.com/jobs` → **the URL stays `/jobs`**, with no
redirect to `/login` or `/authwall` — it just returns the guest marketing page.

→ Any URL-based login check (`url.includes('/login')`) **never fires**. That was a real bug in the
initial script: the test failed to notice it was logged out and then died later with
*"combobox not found"* — making the reader think a locator was broken.

**Verified login signals** (on the `/jobs` home page):

| Signal | Logged out | Logged in |
|---|---|---|
| `[data-testid="primary-nav"]` | 0 | 1 |
| `a[href*="/login"]` | 1-2 | 0 |
| `#global-nav` (old LinkedIn) | 0 | **0 — it no longer exists** |

### 3.5. The search results page

- `f_AL=true` in the URL **is the Easy Apply filter** → `/jobs/search/?keywords=...&location=...&f_AL=true`
  gives deterministic results. Verified: title `(7) QA Engineer Jobs in Vietnam`.
- **Guests get the filter ignored**: the same URL while logged out → `416 QA Engineer jobs`
  (unfiltered). → The title is a quick way to tell logged-in from guest.
- **The virtual list is a counting trap**: `li[data-occludable-job-id]` = **25**, while
  `.job-card-container` = **7** (the real number of jobs). Those 25 are empty placeholders LinkedIn
  pre-renders for smooth scrolling. → With `li[data-occludable-job-id]`, `.first()` can hit an
  empty card.

### 3.6. The Easy Apply modal — a multi-step wizard

```
Contact info (0%) → Resume (25%) → ... → Review → Submit application
```

**Finding 1 — inconsistent accessibility markup**:

| Field | `required` | `aria-required` |
|---|---|---|
| First name (input) | yes | **no** |
| Last name (input) | yes | **no** |
| Phone country code (select) | yes | yes |
| Mobile phone number (input) | yes | **no** |
| Email address (select) | yes | yes |

→ Only the `<select>` elements carry `aria-required`. The locator `[aria-required="true"]`
**misses 3 of 5 fields**. The correct locator is `[required]`.

**Finding 2 — LinkedIn pre-fills the entire Contact info from the profile.**
→ A "required field enforcement" test that just opens the form and clicks Next **proves nothing**:
the form is already valid, so the wizard simply advances. To test it for real you must **actively
clear** a required field before clicking Next (and restore the value afterwards).

**Finding 3 — the exercise's button-state assumption is wrong.**
It says *"disabled until form complete"*. LinkedIn does **not** do that:

```
Button state while a required field is empty: disabled=false
Form error: "Please enter a valid first name"
```

The Next button is **always enabled**; validation runs **on click**, then shows an inline error
(`.artdeco-inline-feedback--error`, plus `[role="alert"]`) and **refuses to advance** (still 0%).
→ The script records the real behaviour in the log instead of asserting the exercise's false
assumption.

**Finding 4 — the resume upload field**:
- It lives on **step 2**, not step 1 → step 1 has `input[type="file"]` = **0**.
- The input is **hidden** (`visible=false`) — normal for an upload widget.
- `accept="application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf"`
  → it takes **doc / docx / pdf**.
- Its `id` embeds the job id as a URN (`...easyApplyFormElement:(4432233275,33494930698,document)`)
  → **it changes per job and is unusable as a locator**. Only `input[type="file"]` scoped to the
  modal works.

**Finding 5 — Discard vs Save**: clicking Dismiss opens a popup with **two** buttons: `Discard` and
`Save`. You must pick **Discard**; picking Save leaves a draft application on the account.

---

## 4. Design decisions and why

| Decision | Reason |
|---|---|
| **Never click Submit application** | The exercise only asks for field + button-state validation, **not** for submitting. There is a real recruiter on the other end. Every test ends with `discardSafely()`. |
| **No real resume upload** (only validate the field + `accept`) | A real upload adds a junk file to the account's resume library **permanently**; Discard does **not** remove an uploaded file. |
| **Search via URL params instead of the search box** | The old search box is gone; the new free-text box ("Describe the job you want") gives non-deterministic results and may not apply the Easy Apply filter. `f_AL=true` is deterministic. |
| **Submit the login form with `Enter`** | The login UI came back localised; matching the button by text breaks when the language changes. There is no `<form>`, so there is no `button[type=submit]` to anchor on either. |
| **Log in once, reuse `storageState`** | Login may need a human for captcha/OTP. The setup project keeps a 120s window for that, then saves the session so later runs skip login entirely. |

---

## 5. Open issues

### 5.1. Locators that depend on unstable classes

`/jobs/search` and the modal have **no `data-testid`** → we are forced to use
`.job-card-container`, `.jobs-easy-apply-modal`, `.artdeco-inline-feedback--error`. These are
LinkedIn-internal classes with no stability promise. **This is the project's biggest breakage
risk.**

### 5.2. Mobile emulation — root cause and fix

**Final status: root cause found; the fix was verified at probe level on all 3 engines
(iPhone 13 / Galaxy S9+ / Desktop Chrome — each returned exactly 7 job cards).
It could not be confirmed by a full suite run: LinkedIn escalated to a Security Verification
checkpoint that blocks the exact `/feed` step mobile depends on (5.3). That is an environment
block, not a code defect — desktop still passes because it does not need the warm-up.**

Honest per-project record:

| Project | Best result achieved |
|---|---|
| chromium-desktop | PASS several times, including the final run |
| edge-desktop | PASS several times, including the final run |
| mobile-galaxy-s9 | PASSed a full suite run once (17/07 03:04, 25.9s) — with the **old** navigation order |
| mobile-iphone13 | Never passed a full suite run. Fix verified at probe level |

The **new** navigation order (the fix below) is only probe-verified; it never went through a full
suite run.

#### The first round's conclusion was wrong — and why

In the first round I concluded *"mobile is served the guest page even with a valid session"*.
**That conclusion was wrong.** It rested on measurements taken while the session was already dying,
so it was noise. With a fresh session, mobile works normally. The lesson: **measurements taken
while the environment is broken are worthless** — re-measure after recovery instead of building
conclusions on top of them.

#### The real cause

LinkedIn does **not** discriminate desktop vs mobile here. The problem is **navigation order**:

1. With a mobile UA, `/jobs*` is served as guest until the session is "activated" by one visit to a
   logged-in page (`/feed`).
   Measured: going straight to `/jobs/search` without the warm-up → **guest for 21s straight, never
   hydrating** (so this is not a timing problem).
2. **But the `/jobs` home page destroys that activation**: on iOS, `/jobs` redirects to
   `/jobs/?skipRedirect=true` — a **guest** page — which resets the session state, so every
   subsequent `/jobs*` comes back as guest.

Evidence (iPhone 13 / webkit, same session):

| Navigation order | Search page result |
|---|---|
| `/feed` → `/jobs` → `/jobs/search` | **guest**, 0 cards, 1 login link — unchanged for 20s |
| `/jobs` → `/feed` → `/jobs/search` | **7 cards**, 0 login links, title `(8) QA Engineer Jobs` |

Just the order. Not a single locator changed.

#### The fix — and why it is NOT in the code

> **Scoping decision**: the final code is written assuming **LinkedIn has no bot defences** — like
> an ordinary automation suite. The `/feed` warm-up, the `fptctx2` cookie wait, and `workers: 1`
> **were removed**, because they exist only to work around bot detection.
> Kept here as analysis: run against the live LinkedIn today, mobile **would need** this again.

What the fix was (it was in the code, verified, then removed per the decision above):
`JobsPage.goto()` visits `/jobs` **first** (as the exercise requires), and only then warms up via
`/feed` — so the last page before the search is a logged-in one. Verified across all 3 engines in
one run:

```
NEW ORDER: /jobs -> /feed (warm-up) -> /jobs/search
iPHONE 13 (webkit)   | cards= 7 | login-link=0 | "(8) QA Engineer Jobs in Vietnam" => OK
GALAXY S9+           | cards= 7 | login-link=0 | "(8) QA Engineer Jobs in Vietnam" => OK
DESKTOP CHROME       | cards= 7 | login-link=0 | "(8) QA Engineer Jobs in Vietnam" => OK
```

#### Two side conclusions, both already fixed in the code

- **The auth check cannot use `[data-testid="primary-nav"]`**: the mobile `/jobs` home page does not
  have it even when logged in, and `primary-nav` **does not exist on the desktop search page**
  either. The signal that is consistent across all 4 projects: **`a[href*="/login"]` = 0 when logged
  in** (guest = 1-2), and it must be checked **on the search page**, not on `/jobs` home.
- **A borderline warm-up timeout caused flakiness**: measured chromium ~9.3s, webkit ~10.8s. Setting
  10s (`TIMEOUTS.action`) made Galaxy pass and iPhone fail purely by missing 0.8s. Changed to
  `TIMEOUTS.navigation` (30s).

#### "Delta 2" turned out not to exist

The first round recorded *"mobile has no detail pane → no Easy Apply button → needs its own code
branch"*. Run for real: tapping the card reveals the Easy Apply button, and **the Easy Apply modal
on mobile is identical to desktop** — 5 `[required]` fields, the same
`"Please enter a valid first name"` message, the same Resume step.

**Not a single mobile-specific line of code is needed.** The Page Objects are shared. Galaxy S9+ log:

```
[INFO] Found 7 jobs in the results list
[INFO] Found 5 required fields ([required]) in the form
[INFO] The form reported the expected error: "Please enter a valid first name"
[INFO] Resume upload field: present=true accept="...application/pdf"
  ok 1 [mobile-galaxy-s9] (25.9s)
```

### 5.3. LinkedIn killed the session — real bot-detection data

This is the data that answers the *"Workaround strategies if login persistence is not feasible"*
requirement directly.

**Reproduced 3 times with 3 different sessions — and LinkedIn's response ESCALATED each time:**

| # | Volume before being blocked | LinkedIn's response |
|---|---|---|
| 1 (16/07) | ~15 browser contexts / ~40 min | Session killed → `/feed` redirects to `/login` |
| 2 (17/07 morning) | ~30 browser contexts / ~1.5 h | Session killed (identical) |
| 3 (17/07 midday) | ~10 contexts after re-login | **Security Verification checkpoint** |

The third time was different in kind — no longer just an invalidated session:

```
/feed/  ->  https://www.linkedin.com/checkpoint/challenge/AQ...
            title: "Security Verification | LinkedIn"     (on desktop AND mobile)
```

And the third login produced cookies that were absent the first two times:
**`_px3`, `_pxvid`, `pxcts`** (PerimeterX — a commercial bot-defence product) and **`_GRECAPTCHA`**.

**This is the single most important conclusion in the report**: the cost is not fixed, it
**escalates**. The more you run, the tighter LinkedIn gets. The next threshold is **lower** than the
last, and the block is **harsher**. A suite running on a schedule will slide down this ladder rather
than settle at one level.

Ironically, this is itself the evidence for the recommendation in 7.4: **do not automate LinkedIn
production**. Not because it is hard — because the environment **actively degrades in proportion to
how much you use it**.

**Detail of round 1 — the session survived ~15 automated contexts over ~40 minutes, then died:**

| Time | Observation |
|---|---|
| 17:22 | Chrome + Edge **pass**; title `(7) QA Engineer Jobs in Vietnam` |
| ~17:35 | Mobile starts returning the guest page at `/jobs` |
| ~17:50 | **Desktop is guest too** — the title becomes `416 QA Engineer jobs` (the public page, `f_AL` ignored) |
| ~17:55 | `/feed/` → redirects to `/login/?session_redirect=...` → **`li_at` is no longer accepted** |

Worth noting: **the `li_at` cookie was still in storageState and valid until 2027-07-16** — yet the
server rejected it. → **Cookie expiry does NOT tell you whether a session is alive.** Any logic
along the lines of "the cookie hasn't expired, so the session is fine" is wrong.

**Cause**: the volume of probing needed to build the locators (~15 browser contexts in ~40 minutes,
repeatedly opening and discarding the Easy Apply modal) — exactly the shape of bot behaviour.

**How LinkedIn blocks — technically notable**: it does **not** return 403, show a captcha, or report
any error. It **silently downgrades** the response to the guest version, keeping HTTP 200 and the
same URL. → The test then fails with *"element not found"*, which makes the reader **think a locator
broke when in fact they are blocked**. This is exactly why the script needs an explicit login check
that fails with its own message — otherwise you lose hours debugging in the wrong direction.

---

## 6. CI/CD integration (Task 4)

### 6.1. Trigger

**Run on a schedule (nightly), NOT on every commit/PR.** The reason is not thrift, it is the
**data in 5.3**: a session only survives ~15 contexts / 40 minutes. Running on every PR would burn
the session within a morning, and the suite would go red because it is blocked, not because there
is a bug.

### 6.2. Handling login — keep it out of the pipeline

**Do not log in inside CI.** Login may need a human for captcha/OTP, and CI runners' datacenter IPs
get flagged by LinkedIn far faster than residential ones.

Proposed flow:

```
[local machine with UI]  npm run login          → storage/user1.json
        ↓ (uploaded manually, periodically)
[CI secret store]        LINKEDIN_STORAGE_USER1  (base64 of the json, encrypted secret)
        ↓ (first pipeline step decodes it into storage/)
[CI job]                 npx playwright test --project=...
```

- One secret per user → the multi-user requirement still holds.
- The session **will** die (5.3), so the pipeline must tell "blocked" apart from "buggy" — see 6.4.

### 6.3. Matrix

```yaml
strategy:
  fail-fast: false
  matrix:
    project: [chromium-desktop, edge-desktop, mobile-iphone13, mobile-galaxy-s9]
    user: [user1, user2]
```

**Warning drawn from the real data**: a 4x2 = 8-way matrix running in parallel from the same IP
range is **the fastest way to get flagged**. If you do run a matrix: cap `max-parallel` at 1-2, add
delays between jobs, and accept that the session will need refreshing more often.

### 6.4. Telling "blocked" apart from "buggy" — the most important part

Because LinkedIn blocks by **silently serving the guest page with HTTP 200** (5.3), CI **must**
distinguish these two kinds of red, or the team will stop trusting the suite entirely:

- The script already fails early with a dedicated message when it detects the guest page
  (`assertLoggedIn()`).
- CI should map that failure to its own state (e.g. **"blocked / session needs refreshing"**) rather
  than "test failed" → different label, different alert, and **excluded** from the suite's pass/fail
  rate.

### 6.5. Reporting

- Publish the HTML reporter output (`playwright-report/`) as a CI artifact.
- `trace: 'retain-on-failure'` → open it with `npx playwright show-trace` to inspect the exact DOM
  at failure time. Invaluable against a third-party site: when LinkedIn changes its DOM, the trace
  is the evidence of **what the DOM actually looked like** at that moment.

---

## 7. Maintaining it over time (Task 4)

### 7.1. Order of suspicion when the suite goes red

For a third-party site, the diagnostic order is the **reverse** of an in-house project:

1. **Are we blocked?** (guest page? title changed? `/feed` redirecting?) ← most likely
2. **Did LinkedIn change the DOM?** ← second most likely (check the trace)
3. **Is there a bug in our code?** ← least likely

The original script failed for reason #2 but its message pointed the reader at #3 — which wasted a
lot of time debugging in the wrong direction. That is why error messages deserve real investment.

### 7.2. Locator strategy (in priority order)

1. `data-testid` — but **only the new-generation pages have it** (3.1).
2. Semantic attributes that do not change with language: `input[type="email"]`, `[required]`, `role`.
3. `aria-label` — careful: **it changes with the account's language** (3.3).
4. `artdeco-*` / `jobs-*` classes — accepted only because there is no alternative; treat as
   **technical debt**.
5. **Never**: hashed classes (`be08cf86`), React ids (`«Refvd...»`), visible text.

### 7.3. Recurring work

- **Monthly**: review the locators even while CI is green — LinkedIn A/B tests per account, so the
  UI can change for one user before another.
- **When the session dies**: log in manually → update the secret. Measure and record the real
  session lifetime to pick a refresh cadence (current data: ~40 minutes under heavy probing; a
  nightly run is far lighter and should last longer — **needs further measurement**).
- **Rate limiting**: `workers: 1`, cap how many jobs each run opens, add delays between actions.

### 7.4. The honest recommendation

**If this were a real project, I would recommend NOT automating LinkedIn production.**

The reasons, drawn from the measurements above:
- LinkedIn **forbids scripted automation** in its User Agreement → risk of losing a real account.
- There are no stable test hooks on the pages that matter → maintenance cost is high and
  unpredictable.
- **The bot defence actively invalidates sessions** → the suite goes red because it is blocked, not
  because it found a bug. A suite that is red for reasons outside your control gets ignored fast —
  and at that point it is **worse than having no suite at all**.

The alternative: test against an environment you control (mock/staging), and use **light monitoring**
for the real site (check that the page loads; do not drive the whole application flow).

---

## 8. What is left

1. **Confirm iPhone 13 with one full suite run.** Everything is in place; it needs a session that is
   not under a security checkpoint. Wait a few days for the account to cool down first — logging in
   right after being flagged tends to attract more verification.
2. If the suite is ever pointed at the live site again, restore the `/feed` warm-up described in 5.2
   (it was removed under the "no bot defences" scoping decision).
3. Verify user2 — this needs a second, legitimately owned account (see 1.3).

---

## Appendix: bugs fixed in this project

| # | Bug | Impact |
|---|---|---|
| 1 | `devices['Galaxy S9']` does not exist (only `Galaxy S9+`); spreading `undefined` raises no error | The "mobile" project **silently ran as a 1280x720 desktop with a desktop UA** and still passed |
| 2 | `install:browsers` was missing `webkit` | The iPhone 13 project (WebKit) could not run on a fresh machine |
| 3 | The machine's browsers (`chromium-1097`) were far older than Playwright 1.61 requires (`1228`) | The project could not run at all until they were reinstalled |
| 4 | `timeout: TIMEOUTS.navigation` — the test timeout equalled the navigation timeout (30s) | One slow `goto` consumed the entire test budget |
| 5 | Login check based on the URL (`/login`, `/authwall`) | **Never fired** — LinkedIn does not redirect (3.4) |
| 6 | `#username` / `#password` / `form button[type=submit]` | **0 elements** — the login page changed completely (3.2) |
| 7 | `[aria-required="true"]` | Missed **3 of 5** required fields (3.6) |
| 8 | `fill('')` on a `<select>` | Throws — both `aria-required` fields are `<select>` |
| 9 | `/^easy apply$/i` anchored | 0 elements — the real aria-label is `"Easy Apply to <job> at <company>"` |
| 10 | `discardSafely()` logged "pressing Escape" but **never pressed Escape** | The modal could not be closed when the dismiss button was missing |
| 11 | `.catch()` swallowed every error (including strict-mode violations) and then logged a false message | False green / debugging in the wrong direction |
| 12 | `sample-resume.pdf` was 65 bytes with no xref/trailer → **not a valid PDF** | LinkedIn would reject it; the test would fail for a reason unrelated to the code |
| 13 | `.env.example` did not exist although the README said `cp .env.example .env` | A fresh clone had nothing to copy (`.env` is gitignored) |
| 14 | `tsconfig` lacked `DOM` in `lib` and did not include `playwright.config.ts` | Typecheck missed real errors |
| 15 | `li[data-occludable-job-id]` = 25 placeholders vs 7 real jobs | `.first()` could hit an empty card |
