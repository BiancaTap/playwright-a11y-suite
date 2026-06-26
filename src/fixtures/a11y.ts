import { test as base, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { diffAgainstBaseline, fingerprintsOf, saveBaseline } from '../core/baseline.js';
import { scanPage } from '../core/scanner.js';
import { auditKeyboard, worstStatus } from '../core/keyboard.js';
import { auditReflow } from '../core/reflow.js';
import { renderPageReport } from '../reporting/render.js';
import { renderKeyboardReport } from '../reporting/keyboard-render.js';
import type {
  AuditOutcome,
  KeyboardAudit,
  KeyboardSummary,
  PageSummary,
  ReflowAudit,
  TargetPage,
} from '../core/types.js';

const REPORT_ROOT = join('reports', 'a11y');
const UPDATE = process.env.UPDATE_BASELINE === '1';

/**
 * Navigates to a target page, runs a WCAG 2.2 AA axe scan, writes the per-page
 * HTML report + machine summary, and returns the diff against the committed
 * baseline. In `UPDATE_BASELINE` mode it rewrites the baseline instead of
 * diffing, so the audit always passes while the new known-issues set is saved.
 */
class A11yAuditor {
  constructor(private readonly page: Page) {}

  async audit(target: TargetPage): Promise<AuditOutcome> {
    await this.page.goto(target.path, { waitUntil: 'domcontentloaded' });
    const scan = await scanPage(this.page, target);
    const outcome = diffAgainstBaseline(scan);

    if (UPDATE) {
      saveBaseline(scan);
      outcome.newViolations = [];
      outcome.fixedViolations = [];
      outcome.knownCount = fingerprintsOf(scan).length;
      outcome.baselineUpdated = true;
      for (const violation of scan.violations) {
        for (const node of violation.nodes) node.isNew = false;
      }
    }

    writePageArtifacts(outcome);
    return outcome;
  }

  /**
   * Navigates to a target page and drives the Tab key through it, then writes
   * the per-page keyboard HTML report + machine summary. Returns the structured
   * audit so the spec can assert on individual WCAG checks. Unlike the axe
   * audit, keyboard findings are asserted directly (not baseline-gated) — a
   * keyboard trap or invisible focus ring is never an acceptable "known issue".
   */
  async keyboard(target: TargetPage): Promise<KeyboardAudit> {
    await this.page.goto(target.path, { waitUntil: 'domcontentloaded' });
    const audit = await auditKeyboard(this.page, target);
    writeKeyboardArtifacts(audit);
    return audit;
  }

  /**
   * Navigates to a page and runs the responsive/zoom audit (SC 1.4.4 + 1.4.10),
   * which resizes the viewport to 320px to test reflow. Returns the structured
   * result; findings surface in the Playwright report via the spec's steps.
   */
  async reflow(target: TargetPage): Promise<ReflowAudit> {
    await this.page.goto(target.path, { waitUntil: 'domcontentloaded' });
    return auditReflow(this.page, target);
  }
}

function writePageArtifacts(outcome: AuditOutcome): void {
  const { scan } = outcome;
  const pagesDir = join(REPORT_ROOT, 'pages');
  const dataDir = join(REPORT_ROOT, 'data');
  mkdirSync(pagesDir, { recursive: true });
  mkdirSync(dataDir, { recursive: true });

  writeFileSync(join(pagesDir, `${scan.page.name}.html`), renderPageReport(outcome), 'utf8');

  const summary: PageSummary = {
    name: scan.page.name,
    title: scan.page.title,
    path: scan.page.path,
    url: scan.url,
    scannedAt: scan.scannedAt,
    counts: scan.counts,
    totalInstances: scan.totalInstances,
    ruleCount: scan.violations.length,
    newCount: outcome.newViolations.length,
    fixedCount: outcome.fixedViolations.length,
    knownCount: outcome.knownCount,
    reportFile: `pages/${scan.page.name}.html`,
  };
  writeFileSync(
    join(dataDir, `${scan.page.name}.json`),
    `${JSON.stringify(summary, null, 2)}\n`,
    'utf8',
  );
}

function writeKeyboardArtifacts(audit: KeyboardAudit): void {
  const pagesDir = join(REPORT_ROOT, 'keyboard', 'pages');
  const dataDir = join(REPORT_ROOT, 'keyboard', 'data');
  mkdirSync(pagesDir, { recursive: true });
  mkdirSync(dataDir, { recursive: true });

  writeFileSync(join(pagesDir, `${audit.page.name}.html`), renderKeyboardReport(audit), 'utf8');

  const summary: KeyboardSummary = {
    name: audit.page.name,
    title: audit.page.title,
    path: audit.page.path,
    url: audit.url,
    scannedAt: audit.scannedAt,
    stopCount: audit.stops.length,
    expectedCount: audit.expected.length,
    failCount: audit.failCount,
    warnCount: audit.warnCount,
    status: worstStatus(audit.checks),
    reportFile: `pages/${audit.page.name}.html`,
  };
  writeFileSync(
    join(dataDir, `${audit.page.name}.json`),
    `${JSON.stringify(summary, null, 2)}\n`,
    'utf8',
  );
}

export const test = base.extend<{ a11y: A11yAuditor }>({
  a11y: async ({ page }, use) => {
    await use(new A11yAuditor(page));
  },
});

export { expect } from '@playwright/test';
