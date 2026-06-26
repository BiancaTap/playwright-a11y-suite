import { test, expect } from '../src/fixtures/a11y.js';
import { TARGET_PAGES } from '../src/targets.js';
import { describeNewViolations } from '../src/reporting/format.js';

/**
 * One test per target page. Each scans the live page with axe-core (WCAG 2.2
 * AA), emits an HTML report, and fails only if it introduces a violation that
 * isn't in the committed baseline — i.e. an accessibility regression.
 */
test.describe('WCAG 2.2 AA accessibility audit', () => {
  for (const target of TARGET_PAGES) {
    test(`${target.title} (${target.path}) introduces no new WCAG 2.2 AA violations`, async ({
      a11y,
    }) => {
      const outcome = await a11y.audit(target);
      expect(outcome.newViolations, describeNewViolations(target, outcome)).toHaveLength(0);
    });
  }
});
