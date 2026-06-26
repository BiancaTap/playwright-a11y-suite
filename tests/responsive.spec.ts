import { test, expect } from '../src/fixtures/a11y.js';
import { TARGET_PAGES } from '../src/targets.js';

/**
 * Responsive / zoom audit — two WCAG 2.2 AA criteria that only hold for a page
 * being *resized*, so axe (static tree) can't judge them:
 *
 *   - SC 1.4.4  Resize Text — zoom must not be disabled (hard fail)
 *   - SC 1.4.10 Reflow      — no horizontal scroll at 320px (reported as a
 *                             warn, since the criterion exempts 2-D content
 *                             like data tables, which a tool can't disambiguate)
 *
 * The build breaks only on hard fails; reflow overflow is surfaced for review.
 */
test.describe('Responsive / zoom audit (WCAG 2.2 AA)', () => {
  for (const target of TARGET_PAGES) {
    test(`${target.title} (${target.path}) reflows and allows zoom`, async ({ a11y }) => {
      const audit = await a11y.reflow(target);

      for (const check of audit.checks) {
        await test.step(`${check.sc} · ${check.title} → ${check.status.toUpperCase()}`, () => {
          const message = [check.summary, ...check.details.map((d) => `  • ${d}`)].join('\n');
          expect.soft(check.status, message).not.toBe('fail');
        });
      }
    });
  }
});
