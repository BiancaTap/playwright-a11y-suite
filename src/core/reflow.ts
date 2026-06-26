import type { Page } from '@playwright/test';
import type { ReflowAudit, ReflowCheck, TargetPage } from './types.js';

/**
 * Responsive / zoom audit — two WCAG 2.2 AA criteria that depend on layout
 * behaviour, not the static tree, so they're tested by actually resizing the
 * viewport rather than by inspecting markup:
 *
 *   - SC 1.4.4  Resize Text  — the page must not block the user from zooming
 *   - SC 1.4.10 Reflow       — at 320 CSS px, content must not require
 *                              two-dimensional (horizontal) scrolling
 *
 * 1.4.4 is a hard `fail` when zoom is disabled — there's no legitimate reason to
 * do it. 1.4.10 is reported as a `warn`, not a `fail`, because the criterion
 * explicitly exempts content that needs a two-dimensional layout (data tables,
 * maps, diagrams) — automation can detect the overflow but can't judge the
 * exception, so a human confirms.
 */

/** 320 CSS px is the reference width in SC 1.4.10 (≈ 1280px at 400% zoom). */
const NARROW = { width: 320, height: 850 } as const;

export async function auditReflow(page: Page, target: TargetPage): Promise<ReflowAudit> {
  // SC 1.4.4 — the viewport meta tag must not prevent the user from zooming in.
  const viewportMeta = await page.evaluate(
    () => document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '',
  );
  const zoomDisabled =
    /user-scalable\s*=\s*(no|0)/i.test(viewportMeta) ||
    /maximum-scale\s*=\s*(1(\.0+)?|0?\.\d+)\b/i.test(viewportMeta);

  const resize: ReflowCheck = {
    id: 'resize-zoom',
    title: 'The page does not disable zoom',
    sc: 'SC 1.4.4 Resize Text',
    status: zoomDisabled ? 'fail' : 'pass',
    summary: zoomDisabled
      ? 'The viewport meta tag blocks the user from zooming in.'
      : 'The viewport permits the user to zoom (no user-scalable=no / maximum-scale lock).',
    details: zoomDisabled ? [`<meta name="viewport" content="${viewportMeta}">`] : [],
  };

  // SC 1.4.10 — reflow at 320px: measure required horizontal scrolling.
  await page.setViewportSize({ width: NARROW.width, height: NARROW.height });
  // Let layout settle after the resize before measuring.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));

  const reflow = await page.evaluate((w) => {
    const doc = document.documentElement;
    const overflowX = Math.max(0, doc.scrollWidth - w);
    const culprits: string[] = [];
    if (overflowX > 1) {
      for (const el of Array.from(document.body.querySelectorAll('*'))) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.right > w + 1) {
          const id = el.id ? `#${el.id}` : '';
          culprits.push(
            `${el.tagName.toLowerCase()}${id} (extends to ${Math.round(rect.right)}px)`,
          );
          if (culprits.length >= 5) break;
        }
      }
    }
    return { overflowX, culprits };
  }, NARROW.width);

  const overflows = reflow.overflowX > 1;
  const reflowCheck: ReflowCheck = {
    id: 'reflow',
    title: 'Content reflows at 320px without horizontal scrolling',
    sc: 'SC 1.4.10 Reflow',
    status: overflows ? 'warn' : 'pass',
    summary: overflows
      ? `Page needs ${reflow.overflowX}px of horizontal scroll at 320px wide — confirm it isn't exempt content (data table / map / diagram).`
      : 'No two-dimensional scrolling required at 320px.',
    details: reflow.culprits.map((c) => `overflowing: ${c}`),
  };

  const checks = [resize, reflowCheck];
  return {
    page: target,
    url: page.url(),
    scannedAt: new Date().toISOString(),
    viewport: { width: NARROW.width, height: NARROW.height },
    checks,
    failCount: checks.filter((c) => c.status === 'fail').length,
    warnCount: checks.filter((c) => c.status === 'warn').length,
  };
}
