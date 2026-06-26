/**
 * The tag set that scopes axe to WCAG 2.2 Level AA (and the A/AA criteria it
 * inherits from 2.0 and 2.1). axe maps each rule to these tags; passing them to
 * `AxeBuilder.withTags()` runs exactly the rules in scope for a 2.2 AA audit.
 */
export const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] as const;

/** The conformance target, for display in reports. */
export const STANDARD_LABEL = 'WCAG 2.2 Level AA';

const TAG_LABELS: Record<string, string> = {
  wcag2a: 'WCAG 2.0 A',
  wcag2aa: 'WCAG 2.0 AA',
  wcag21a: 'WCAG 2.1 A',
  wcag21aa: 'WCAG 2.1 AA',
  wcag22aa: 'WCAG 2.2 AA',
};

/**
 * Turn axe's raw tag list for a rule into human WCAG labels. axe encodes the
 * individual success criteria as tags like `wcag143` → SC 1.4.3, alongside the
 * conformance-level tags above.
 */
export function wcagLabelsFromTags(tags: string[]): string[] {
  const labels = new Set<string>();
  for (const tag of tags) {
    const level = TAG_LABELS[tag];
    if (level) {
      labels.add(level);
      continue;
    }
    const sc = /^wcag(\d)(\d)(\d{1,2})$/.exec(tag);
    if (sc) {
      labels.add(`SC ${sc[1]}.${sc[2]}.${Number(sc[3])}`);
    }
  }
  return [...labels];
}
