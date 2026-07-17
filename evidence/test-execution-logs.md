# Test Execution Logs

Verbatim console output from real runs against linkedin.com (16-17 July 2026).
Kept as submission evidence — the HTML report and traces are gitignored build artifacts.

## Desktop — Chrome & Edge (PASS)

Run of 16/07/2026, 17:22 (+07):

```
[INFO] Mở trang jobs: https://www.linkedin.com/jobs
[INFO] Search job Easy Apply: keyword="QA Engineer" location="Vietnam"
[INFO] Tìm thấy 7 job trong trang kết quả
[INFO] Click nút Easy Apply
[INFO] Tìm thấy 5 field bắt buộc ([required]) trong form
[INFO] Xoá field bắt buộc "First name" rồi thử đi tiếp
[INFO] Button state khi form thiếu field bắt buộc: disabled=false
[INFO] Form báo lỗi đúng như kỳ vọng: "Please enter a valid first name"
[INFO] Sang bước Resume
[INFO] Field upload resume: present=true accept="application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf"
[INFO] Đóng modal bằng Discard (không submit thật)
  ok 1 [chromium-desktop] › src\tests\easyApply.spec.ts:8:7 › LinkedIn Easy Apply flow (user: user1) › search job va mo form Easy Apply (13.9s)

  1 passed (14.9s)
```

Edge passed in the same session (`ok [edge-desktop]`, 20-35s depending on the run).

Notes on what this log demonstrates:
- 7 jobs found with the Easy Apply filter (`f_AL=true`) applied.
- 5 required fields detected via `[required]` (name, email included).
- Required-field enforcement: clearing "First name" and clicking Next keeps the wizard on the
  same step and shows the inline error `"Please enter a valid first name"`.
- Button state: LinkedIn does **not** disable the Next button while the form is incomplete
  (`disabled=false`); it validates on click. The test asserts the real enforcement and records
  the button state.
- Resume upload field present on the Resume step, accepting doc/docx/pdf.
- The flow ends with Discard — no application was submitted.

## Mobile — Galaxy S9+ emulation (PASS)

Run of 17/07/2026, 03:04 (+07):

```
[2026-07-17T03:03:45.404Z] [INFO] Kích hoạt session qua /feed trước khi vào /jobs (bắt buộc với mobile UA)
[2026-07-17T03:03:55.050Z] [INFO] Session đã được kích hoạt (cookie fptctx2 đã set)
[2026-07-17T03:03:55.050Z] [INFO] Mở trang jobs: https://www.linkedin.com/jobs
[2026-07-17T03:04:02.385Z] [INFO] Search job Easy Apply: keyword="QA Engineer" location="Vietnam"
[2026-07-17T03:04:06.506Z] [INFO] Tìm thấy 7 job trong trang kết quả
[2026-07-17T03:04:06.507Z] [INFO] Mở job đầu tiên trong danh sách
[2026-07-17T03:04:09.121Z] [INFO] Click nút Easy Apply
[2026-07-17T03:04:09.663Z] [INFO] Tìm thấy 5 field bắt buộc ([required]) trong form
[2026-07-17T03:04:09.785Z] [INFO] Xoá field bắt buộc "First name" rồi thử đi tiếp
[2026-07-17T03:04:09.975Z] [INFO] Button state khi form thiếu field bắt buộc: disabled=false
[2026-07-17T03:04:10.201Z] [INFO] Form báo lỗi đúng như kỳ vọng: "Please enter a valid first name"
[2026-07-17T03:04:10.302Z] [INFO] Sang bước Resume
[2026-07-17T03:04:10.587Z] [INFO] Field upload resume: present=true accept="application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf"
[2026-07-17T03:04:10.591Z] [INFO] Đóng modal bằng Discard (không submit thật)
  ok 1 [mobile-galaxy-s9] › src\tests\easyApply.spec.ts:8:7 › LinkedIn Easy Apply flow (user: user1) › search job Easy Apply va validate form ung tuyen (25.9s)

  1 passed (27.1s)
```

The Easy Apply modal on mobile is identical to desktop — the same Page Objects pass unchanged.

## Mobile — iPhone 13 emulation (BLOCKED, not a code failure)

Run of 17/07/2026, ~13:00 (+07). By this point LinkedIn had escalated its bot defence to a
Security Verification checkpoint (`/checkpoint/challenge/`), which blocks the session-activation
step that mobile emulation requires:

```
[2026-07-17T05:56:15.440Z] [INFO] Mở trang jobs: https://www.linkedin.com/jobs
[2026-07-17T05:56:16.334Z] [INFO] Kích hoạt session qua /feed (bắt buộc với mobile UA)
[2026-07-17T05:56:47.325Z] [WARN] Không thấy cookie fptctx2 sau khi ghé /feed — có thể LinkedIn đã đổi cơ chế.
[2026-07-17T05:56:47.326Z] [INFO] Search job Easy Apply: keyword="QA Engineer" location="Vietnam"
[2026-07-17T05:56:58.281Z] [ERROR] LinkedIn đang trả về bản dành cho khách (URL: https://www.linkedin.com/jobs/search/?keywords=QA+Engineer&location=Vietnam&f_AL=true).
    Error: LinkedIn trả về bản dành cho khách cho user "user1" — session hết hạn hoặc bị chặn.
```

Desktop projects in the very same run still passed (they do not need the `/feed` step):

```
  ok 1 [chromium-desktop] (20.6s)
  ok 2 [edge-desktop] (20.4s)
```

This failure mode — LinkedIn silently serving the guest page with HTTP 200 and the same URL —
is exactly why the script performs an explicit logged-in check and fails with its own message
instead of a misleading "element not found".

## Error handling in action — expired session detected and reported

When a saved session is no longer accepted, the run fails early with the reason (no code frames,
no stack traces — the custom reporter prints only what matters):

```
[ERROR] LinkedIn is serving the guest page (URL: https://www.linkedin.com/jobs/search/...)
[ERROR] The session died mid-run. Run the tests again — the login step checks the saved
        session, deletes it if invalid, and signs in again.
FAIL  [chromium-desktop] search for an Easy Apply job and validate the application form
      Error: Not logged in: the session for "user1" is no longer valid. Re-run to log in again.
```

On the next run, the login step detects the dead session, deletes it, and signs in again
automatically — no manual cleanup.

> Note: some log lines above are in Vietnamese — they predate the English rewrite of the
> logging messages. They are kept verbatim because they are the original evidence.
