export interface TargetPage {
  /** kebab id — used for report filenames and the baseline key. */
  name: string;
  /** path relative to BASE_URL. */
  path: string;
  /** human-readable label. */
  title: string;
}

export type Impact = 'critical' | 'serious' | 'moderate' | 'minor';

export const IMPACTS: Impact[] = ['critical', 'serious', 'moderate', 'minor'];

export interface ViolationNode {
  /** CSS selector for the offending element. */
  target: string;
  /** outerHTML snippet of the element. */
  html: string;
  /** axe's plain-text explanation of why this node failed. */
  failureSummary: string;
  /** `${ruleId}::${target}` — the stable identity used for baseline diffing. */
  fingerprint: string;
  /** true if this node is absent from the committed baseline. */
  isNew: boolean;
}

export interface RuleViolation {
  /** axe rule id, e.g. 'color-contrast'. */
  id: string;
  impact: Impact | null;
  description: string;
  help: string;
  helpUrl: string;
  /** human WCAG labels derived from axe tags, e.g. ['WCAG 2.0 AA', 'SC 1.4.3']. */
  wcag: string[];
  nodes: ViolationNode[];
}

export interface Fingerprint {
  fingerprint: string;
  id: string;
  impact: Impact | null;
  target: string;
  wcag: string[];
}

export interface BaselineFile {
  page: string;
  url: string;
  knownViolations: Fingerprint[];
}

/**
 * An axe rule that returned "incomplete" — it found something it could not
 * decide automatically and is explicitly asking for a human. Surfacing these is
 * how the report stays honest about the boundary of automation.
 */
export interface IncompleteRule {
  id: string;
  impact: Impact | null;
  help: string;
  helpUrl: string;
  wcag: string[];
  /** number of elements flagged for manual review. */
  nodeCount: number;
}

export interface PageScanResult {
  page: TargetPage;
  url: string;
  scannedAt: string;
  /** WCAG tag set the scan was run with. */
  tags: string[];
  violations: RuleViolation[];
  passes: number;
  incomplete: number;
  /** rules that need a human decision, with detail. */
  incompleteRules: IncompleteRule[];
  /** rules axe could not apply (no matching elements on the page). */
  inapplicable: number;
  /** violation *instances* (nodes) grouped by impact. */
  counts: Record<Impact, number>;
  totalInstances: number;
}

export interface AuditOutcome {
  scan: PageScanResult;
  newViolations: Fingerprint[];
  fixedViolations: Fingerprint[];
  knownCount: number;
  baselineUpdated: boolean;
}

// ---------------------------------------------------------------------------
// Keyboard-navigation audit
//
// axe inspects the static DOM/ARIA tree; it cannot tell you whether a real
// keyboard user can actually reach and operate the page. These types model a
// *behavioural* audit: drive the Tab key through the page in a real browser and
// assert focus order, focus visibility, reachability, and the absence of traps.
// ---------------------------------------------------------------------------

export type KbStatus = 'pass' | 'warn' | 'fail';

/** One element in the realised Tab sequence, captured while it held focus. */
export interface FocusStop {
  /** 1-based position in the realised Tab order. */
  order: number;
  /** unique CSS selector for the focused element. */
  selector: string;
  tag: string;
  /** ARIA role (explicit or implicit), if resolvable. */
  role: string | null;
  /** best-effort accessible name / visible label, for the report. */
  name: string;
  /** authored tabindex, or null if the attribute is absent. */
  tabindex: number | null;
  /** document (source) order index — used to detect focus-order anomalies. */
  domOrder: number;
  /** true if a focus indicator was visible while this element held focus. */
  focusVisible: boolean;
  /** human description of the indicator that was (or wasn't) found. */
  indicator: string;
  /** true if the focused element was at least partially within the viewport. */
  inViewport: boolean;
  /** true if the focused element was *entirely* covered by author content (SC 2.4.11). */
  obscured: boolean;
  /** description of the element sitting on top, when obscured. */
  obscuredBy: string;
}

/** An interactive element we *expected* to be keyboard-reachable. */
export interface InteractiveElement {
  selector: string;
  tag: string;
  role: string | null;
  name: string;
  tabindex: number | null;
  domOrder: number;
}

/** One WCAG success-criterion check applied to the realised Tab walk. */
export interface KeyboardCheck {
  /** stable id, e.g. 'reachable' | 'focus-visible' | 'no-trap'. */
  id: string;
  title: string;
  /** WCAG success criterion this check maps to, e.g. 'SC 2.1.1 Keyboard'. */
  sc: string;
  status: KbStatus;
  /** one-line verdict. */
  summary: string;
  /** offending elements / specifics, one per line. */
  details: string[];
}

export interface KeyboardAudit {
  page: TargetPage;
  url: string;
  scannedAt: string;
  /** the realised Tab sequence. */
  stops: FocusStop[];
  /** interactive elements we expected to be reachable. */
  expected: InteractiveElement[];
  checks: KeyboardCheck[];
  failCount: number;
  warnCount: number;
}

// ---------------------------------------------------------------------------
// Responsive / zoom audit (SC 1.4.4 Resize Text, SC 1.4.10 Reflow)
// ---------------------------------------------------------------------------

export interface ReflowCheck {
  id: string;
  title: string;
  sc: string;
  status: KbStatus;
  summary: string;
  details: string[];
}

export interface ReflowAudit {
  page: TargetPage;
  url: string;
  scannedAt: string;
  /** the narrow viewport the reflow probe used. */
  viewport: { width: number; height: number };
  checks: ReflowCheck[];
  failCount: number;
  warnCount: number;
}

/** Compact per-page keyboard record persisted for the index report. */
export interface KeyboardSummary {
  name: string;
  title: string;
  path: string;
  url: string;
  scannedAt: string;
  stopCount: number;
  expectedCount: number;
  failCount: number;
  warnCount: number;
  /** worst status across all checks. */
  status: KbStatus;
  reportFile: string;
}

/** Compact per-page record persisted for the index report. */
export interface PageSummary {
  name: string;
  title: string;
  path: string;
  url: string;
  scannedAt: string;
  counts: Record<Impact, number>;
  totalInstances: number;
  ruleCount: number;
  newCount: number;
  fixedCount: number;
  knownCount: number;
  reportFile: string;
}
