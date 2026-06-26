import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { WCAG_22_AA_TAGS, wcagLabelsFromTags } from '../config/wcag.js';
import type { Impact, IncompleteRule, PageScanResult, RuleViolation, TargetPage } from './types.js';

/**
 * Run an axe-core scan of the current page, scoped to WCAG 2.2 AA, and flatten
 * the result into our own shape (with stable per-node fingerprints for baseline
 * diffing). Engine-agnostic: axe walks the rendered DOM/accessibility tree.
 */
export async function scanPage(page: Page, target: TargetPage): Promise<PageScanResult> {
  const results = await new AxeBuilder({ page }).withTags([...WCAG_22_AA_TAGS]).analyze();

  const counts: Record<Impact, number> = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  let totalInstances = 0;

  const violations: RuleViolation[] = results.violations.map((v) => {
    const impact = (v.impact as Impact | null) ?? null;
    const wcag = wcagLabelsFromTags(v.tags);
    const nodes = v.nodes.map((n) => {
      const selector = formatTarget(n.target);
      return {
        target: selector,
        html: n.html,
        failureSummary: n.failureSummary ?? '',
        fingerprint: `${v.id}::${selector}`,
        isNew: false,
      };
    });
    counts[impact ?? 'minor'] += nodes.length;
    totalInstances += nodes.length;
    return {
      id: v.id,
      impact,
      description: v.description,
      help: v.help,
      helpUrl: v.helpUrl,
      wcag,
      nodes,
    };
  });

  const incompleteRules: IncompleteRule[] = results.incomplete.map((r) => ({
    id: r.id,
    impact: (r.impact as Impact | null) ?? null,
    help: r.help,
    helpUrl: r.helpUrl,
    wcag: wcagLabelsFromTags(r.tags),
    nodeCount: r.nodes.length,
  }));

  return {
    page: target,
    url: results.url || page.url(),
    scannedAt: new Date().toISOString(),
    tags: [...WCAG_22_AA_TAGS],
    violations,
    passes: results.passes.length,
    incomplete: results.incomplete.length,
    incompleteRules,
    inapplicable: results.inapplicable.length,
    counts,
    totalInstances,
  };
}

/** axe targets are usually `string[]`, but nested-frame selectors are arrays. */
function formatTarget(target: unknown): string {
  if (Array.isArray(target)) {
    return target.map((t) => (Array.isArray(t) ? t.join(' >> ') : String(t))).join(' ');
  }
  return String(target);
}
