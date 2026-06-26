import { test, expect } from '@playwright/test';
import { auditKeyboard } from '../src/core/keyboard.js';
import type { TargetPage } from '../src/core/types.js';

/**
 * Contract tests for the keyboard auditor itself.
 *
 * A green suite against a well-behaved site proves nothing unless the detector
 * also goes red when accessibility is genuinely broken. These cases feed the
 * auditor deliberately-broken markup via `page.setContent` (no network, fully
 * deterministic) and assert it flags exactly the right WCAG criterion — so we
 * know the checks in keyboard.spec.ts have teeth.
 */
const FIXTURE: TargetPage = { name: 'fixture', path: 'setContent', title: 'inline fixture' };

const checkById = (audit: Awaited<ReturnType<typeof auditKeyboard>>, id: string) => {
  const check = audit.checks.find((c) => c.id === id);
  if (!check) throw new Error(`missing check ${id}`);
  return check;
};

test.describe('keyboard auditor — contract', () => {
  test('flags an invisible focus indicator (SC 2.4.7)', async ({ page }) => {
    // The classic barrier: focus ring stripped with no replacement.
    await page.setContent(`<!doctype html><html><head><style>
      :focus { outline: none; }
      button { box-shadow: none; border: 1px solid #ccc; }
    </style></head><body>
      <button id="a">Alpha</button>
      <button id="b">Bravo</button>
    </body></html>`);

    const audit = await auditKeyboard(page, FIXTURE);
    const focusVisible = checkById(audit, 'focus-visible');

    expect(focusVisible.status).toBe('fail');
    expect(audit.failCount).toBeGreaterThan(0);
    expect(focusVisible.details.length).toBeGreaterThan(0);
  });

  test('passes a real focus ring (SC 2.4.7)', async ({ page }) => {
    await page.setContent(`<!doctype html><html><head><style>
      button:focus { outline: 3px solid #0b62d6; }
    </style></head><body>
      <button id="a">Alpha</button>
      <button id="b">Bravo</button>
    </body></html>`);

    const audit = await auditKeyboard(page, FIXTURE);
    expect(checkById(audit, 'focus-visible').status).toBe('pass');
    expect(audit.stops).toHaveLength(2);
  });

  test('warns on positive tabindex (SC 2.4.3)', async ({ page }) => {
    await page.setContent(`<body>
      <button>One</button>
      <input tabindex="5" aria-label="jump the queue">
      <a href="#">link</a>
    </body>`);

    const audit = await auditKeyboard(page, FIXTURE);
    const positive = checkById(audit, 'positive-tabindex');

    expect(positive.status).toBe('warn');
    expect(positive.details.join(' ')).toContain('tabindex="5"');
  });

  test('flags a focus target hidden behind a fixed overlay (SC 2.4.11)', async ({ page }) => {
    // A sticky banner painted on top of the button — the button is reachable
    // and has a focus ring, but it's entirely covered, so a keyboard user can't
    // see where focus is. axe cannot detect this; the hit-test can.
    await page.setContent(`<!doctype html><html><head><style>
      #overlay { position: fixed; inset: 0; background: #fff; z-index: 9999; }
      button:focus { outline: 3px solid #0b62d6; }
    </style></head><body>
      <button id="hidden">Buy now</button>
      <div id="overlay">cookie wall covering everything</div>
    </body></html>`);

    const audit = await auditKeyboard(page, FIXTURE);
    const obscured = checkById(audit, 'focus-not-obscured');

    expect(obscured.status).toBe('fail');
    expect(audit.stops[0]?.obscured).toBe(true);
    expect(obscured.details.join(' ')).toContain('Buy now');
  });

  test('passes an unobscured focus target (SC 2.4.11)', async ({ page }) => {
    await page.setContent(`<body><button>Plain button</button></body>`);
    const audit = await auditKeyboard(page, FIXTURE);
    expect(checkById(audit, 'focus-not-obscured').status).toBe('pass');
    expect(audit.stops[0]?.obscured).toBe(false);
  });

  test('detects a keyboard trap (SC 2.1.2) and unreachable controls (SC 2.1.1)', async ({
    page,
  }) => {
    // The middle input refocuses itself whenever focus tries to leave, so Tab
    // can never get past it — and the last button is never reached.
    await page.setContent(`<body>
      <button id="first">First</button>
      <input id="trap" aria-label="roach motel">
      <button id="last">Last</button>
      <script>
        const t = document.getElementById('trap');
        t.addEventListener('focusout', () => t.focus());
      </script>
    </body>`);

    const audit = await auditKeyboard(page, FIXTURE);

    expect(checkById(audit, 'no-trap').status).toBe('fail');
    const reachable = checkById(audit, 'reachable');
    expect(reachable.status).toBe('fail');
    expect(reachable.details.join(' ')).toContain('Last');
  });
});
