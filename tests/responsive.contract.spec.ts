import { test, expect } from '@playwright/test';
import { auditReflow } from '../src/core/reflow.js';
import type { TargetPage } from '../src/core/types.js';

/**
 * Contract tests for the responsive auditor — proves it reacts to real layout
 * faults, using network-free `page.setContent`.
 */
const FIXTURE: TargetPage = { name: 'fixture', path: 'setContent', title: 'inline fixture' };

const checkById = (audit: Awaited<ReturnType<typeof auditReflow>>, id: string) => {
  const check = audit.checks.find((c) => c.id === id);
  if (!check) throw new Error(`missing check ${id}`);
  return check;
};

test.describe('responsive auditor — contract', () => {
  test('fails when zoom is disabled (SC 1.4.4)', async ({ page }) => {
    await page.setContent(`<!doctype html><html><head>
      <meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
    </head><body><p>can't zoom me</p></body></html>`);

    const audit = await auditReflow(page, FIXTURE);
    expect(checkById(audit, 'resize-zoom').status).toBe('fail');
    expect(audit.failCount).toBeGreaterThan(0);
  });

  test('fails when zoom is capped by maximum-scale (SC 1.4.4)', async ({ page }) => {
    await page.setContent(`<!doctype html><html><head>
      <meta name="viewport" content="width=device-width, maximum-scale=1.0">
    </head><body><p>capped</p></body></html>`);
    expect(checkById(await auditReflow(page, FIXTURE), 'resize-zoom').status).toBe('fail');
  });

  test('warns on horizontal overflow at 320px (SC 1.4.10)', async ({ page }) => {
    await page.setContent(`<body style="margin:0">
      <div style="width:2000px;height:40px;background:#ccc">far too wide</div>
    </body>`);

    const reflow = checkById(await auditReflow(page, FIXTURE), 'reflow');
    expect(reflow.status).toBe('warn');
    expect(reflow.details.join(' ')).toContain('overflowing');
  });

  test('passes a clean, zoomable, narrow-friendly page', async ({ page }) => {
    await page.setContent(`<!doctype html><html><head>
      <meta name="viewport" content="width=device-width, initial-scale=1">
    </head><body style="margin:0"><p style="max-width:100%">all good</p></body></html>`);

    const audit = await auditReflow(page, FIXTURE);
    expect(checkById(audit, 'resize-zoom').status).toBe('pass');
    expect(checkById(audit, 'reflow').status).toBe('pass');
    expect(audit.failCount).toBe(0);
  });
});
