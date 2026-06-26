import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { AuditOutcome, BaselineFile, Fingerprint, PageScanResult } from './types.js';

export const BASELINE_DIR = 'a11y-baseline';

/** Flatten a scan to its sorted, deduped node fingerprints. */
export function fingerprintsOf(scan: PageScanResult): Fingerprint[] {
  const seen = new Map<string, Fingerprint>();
  for (const v of scan.violations) {
    for (const n of v.nodes) {
      if (!seen.has(n.fingerprint)) {
        seen.set(n.fingerprint, {
          fingerprint: n.fingerprint,
          id: v.id,
          impact: v.impact,
          target: n.target,
          wcag: v.wcag,
        });
      }
    }
  }
  return [...seen.values()].sort((a, b) => a.fingerprint.localeCompare(b.fingerprint));
}

function baselinePath(pageName: string): string {
  return join(BASELINE_DIR, `${pageName}.json`);
}

export function loadBaseline(pageName: string): BaselineFile | null {
  const file = baselinePath(pageName);
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8')) as BaselineFile;
}

export function saveBaseline(scan: PageScanResult): void {
  const file: BaselineFile = {
    page: scan.page.name,
    url: scan.url,
    knownViolations: fingerprintsOf(scan),
  };
  const path = baselinePath(scan.page.name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`, 'utf8');
}

/**
 * Compare a fresh scan against the committed baseline. Mutates each node's
 * `isNew` flag (so the HTML report can highlight regressions) and returns the
 * sets of newly-introduced and newly-fixed violations.
 */
export function diffAgainstBaseline(scan: PageScanResult): AuditOutcome {
  const baseline = loadBaseline(scan.page.name);
  const knownSet = new Set((baseline?.knownViolations ?? []).map((f) => f.fingerprint));

  const current = fingerprintsOf(scan);
  const currentSet = new Set(current.map((f) => f.fingerprint));

  for (const v of scan.violations) {
    for (const n of v.nodes) {
      n.isNew = !knownSet.has(n.fingerprint);
    }
  }

  return {
    scan,
    newViolations: current.filter((f) => !knownSet.has(f.fingerprint)),
    fixedViolations: (baseline?.knownViolations ?? []).filter(
      (f) => !currentSet.has(f.fingerprint),
    ),
    knownCount: knownSet.size,
    baselineUpdated: false,
  };
}
