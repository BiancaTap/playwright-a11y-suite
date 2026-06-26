import { test, expect } from '../src/fixtures/a11y.js';
import { TARGET_PAGES } from '../src/targets.js';
import { describeKeyboardFailure } from '../src/reporting/format.js';

/**
 * Behavioural keyboard-navigation audit — the half of accessibility axe can't
 * see. For each target page we navigate, then drive the real Tab key from the
 * top of the document and assert the WCAG success criteria that only hold for a
 * *running* page: reachability, no traps, focus order, a visible focus ring,
 * and the focused element staying on-screen.
 *
 * Each WCAG check is its own `test.step`, and assertions are soft, so a single
 * run reports the status of every criterion rather than stopping at the first
 * failure. `fail` breaks the build; `warn` is surfaced for review but tolerated.
 */
test.describe('Keyboard-navigation audit (WCAG 2.2 AA)', () => {
  for (const target of TARGET_PAGES) {
    test(`${target.title} (${target.path}) is operable by keyboard`, async ({ a11y }) => {
      const audit = await a11y.keyboard(target);

      expect(
        audit.stops.length,
        'at least one element should receive keyboard focus',
      ).toBeGreaterThan(0);

      for (const check of audit.checks) {
        await test.step(`${check.sc} · ${check.title} → ${check.status.toUpperCase()}`, () => {
          expect.soft(check.status, describeKeyboardFailure(target, check)).not.toBe('fail');
        });
      }
    });
  }
});
