import type { Reporter, Suite, TestCase, TestResult, FullResult } from '@playwright/test/reporter';

// Playwright colours its error text; strip the escape codes so the log stays plain.
const stripColors = (text: string) => text.replace(/\x1B\[[0-9;]*m/g, '');

/**
 * Minimal console reporter: one line per test, and on failure only the reason.
 *
 * The built-in reporters (list/line/dot) also print a code snippet and a stack trace, which
 * buries the actual reason. `error.message` holds the reason on its own — the snippet and the
 * stack are separate fields, so simply not printing them keeps the log readable.
 * Full detail is still available in the HTML report and the trace.
 */
class SimpleReporter implements Reporter {
  private passed = 0;
  private failed = 0;
  private skipped = 0;
  private total = 0;
  private listOnly = false;

  onBegin(_config: unknown, suite: Suite) {
    this.total = suite.allTests().length;
    // In `--list` mode Playwright collects tests but runs none, so onTestEnd never fires.
    // Print the list ourselves, otherwise the output would just be "0 passed".
    this.listOnly = !!process.argv.includes('--list');
    if (this.listOnly) {
      for (const test of suite.allTests()) {
        const project = test.parent.project()?.name ?? '';
        console.log(`  [${project}] ${test.title}`);
      }
      console.log(`\n${this.total} tests`);
    }
  }

  // Tests and the login step run in worker processes; their console output (our logger lines,
  // e.g. "type the captcha/OTP in the browser window") only reaches the terminal if the reporter
  // forwards it. Without these two methods every logger line would be silently swallowed.
  onStdOut(chunk: string | Buffer) {
    process.stdout.write(chunk);
  }
  onStdErr(chunk: string | Buffer) {
    process.stderr.write(chunk);
  }

  onTestEnd(test: TestCase, result: TestResult) {
    const project = test.parent.project()?.name ?? '';
    const name = `[${project}] ${test.title}`;
    const seconds = Math.round(result.duration / 1000);

    if (result.status === 'passed') {
      this.passed++;
      console.log(`PASS  ${name} (${seconds}s)`);
      return;
    }

    if (result.status === 'skipped') {
      this.skipped++;
      console.log(`SKIP  ${name}`);
      return;
    }

    this.failed++;
    console.log(`FAIL  ${name} (${seconds}s)`);
    for (const error of result.errors) {
      const reason = stripColors(error.message ?? 'unknown error').trim();
      console.log(reason.split('\n').map((line) => `      ${line}`).join('\n'));
    }
  }

  onEnd(result: FullResult) {
    if (this.listOnly) return;

    // Tests whose dependency failed (e.g. login) never reach onTestEnd — count them explicitly,
    // otherwise "0 passed, 1 failed" would hide that most of the suite never ran.
    const didNotRun = this.total - this.passed - this.failed - this.skipped;

    let summary = `\n${this.passed} passed, ${this.failed} failed`;
    if (this.skipped > 0) summary += `, ${this.skipped} skipped`;
    if (didNotRun > 0) summary += `, ${didNotRun} did not run (a dependency failed — see the login step above)`;
    console.log(`${summary} — ${result.status}`);
  }
}

export default SimpleReporter;
