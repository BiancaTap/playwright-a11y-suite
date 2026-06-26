import type { AuditOutcome, KeyboardCheck, TargetPage } from '../core/types.js';

/**
 * Build the assertion failure message for a page that introduced new
 * violations — every line is actionable: impact, rule, selector, WCAG criteria,
 * and where to look next.
 */
export function describeNewViolations(target: TargetPage, outcome: AuditOutcome): string {
  if (outcome.newViolations.length === 0) return '';
  const lines = outcome.newViolations.map(
    (f) =>
      `  • [${(f.impact ?? 'minor').toUpperCase()}] ${f.id}  —  ${f.target}\n      ${f.wcag.join(', ')}`,
  );
  return [
    `${outcome.newViolations.length} NEW WCAG 2.2 AA violation instance(s) on "${target.title}" (${target.path}) not in the baseline:`,
    '',
    ...lines,
    '',
    'If these are expected/known issues, refresh the baseline:  npm run baseline:update',
    `Full detail: reports/a11y/pages/${target.name}.html`,
  ].join('\n');
}

/**
 * Build the assertion failure message for a failed keyboard check. Unlike axe
 * findings, these aren't baseline-gated — every line names the WCAG criterion,
 * the verdict, and the offending elements so the failure is self-explanatory.
 */
export function describeKeyboardFailure(target: TargetPage, check: KeyboardCheck): string {
  return [
    `Keyboard check failed on "${target.title}" (${target.path}): ${check.title}`,
    `${check.sc} — ${check.summary}`,
    ...check.details.map((d) => `  • ${d}`),
    '',
    `Full detail: reports/a11y/keyboard/pages/${target.name}.html`,
  ].join('\n');
}
