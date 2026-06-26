# Playwright Accessibility Suite — WCAG 2.2 AA

Automated **WCAG 2.2 Level AA** accessibility testing of [the-internet.herokuapp.com](https://the-internet.herokuapp.com), built with **Playwright**. It pairs two complementary engines:

1. **Static audit** — [axe-core](https://github.com/dequelabs/axe-core) scans the rendered DOM/ARIA tree, **gated on a committed baseline** so documented known-issues stay green while any _new_ regression breaks the build.
2. **Behavioural keyboard audit** — a hand-written Playwright walk that **drives the real `Tab` key** through every page and asserts focus order, focus visibility, reachability, and the absence of traps. These are dynamic properties of a _running_ page that axe — by design — cannot see.

> Anyone can run axe. The half of accessibility a static scanner misses is whether a real keyboard user can actually _reach, see, and operate_ the page. This suite tests both — and proves the keyboard checks have teeth with negative (contract) tests that feed the auditor deliberately-broken markup.

**Scope, stated honestly:** WCAG 2.2 has 55 testable Level A/AA success criteria, and no automated tool can verify all of them — automation reliably covers ~a third; the rest need human judgement. [**`docs/wcag-2.2-coverage.md`**](docs/wcag-2.2-coverage.md) maps every criterion to what this suite does (axe / keyboard / partial / manual-only), so the boundary between "automated" and "still needs a human" is explicit rather than implied.

## What it does

|                       |                                                                                                                                                                                                                                                                                              |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Static engine**     | [axe-core](https://github.com/dequelabs/axe-core) via [`@axe-core/playwright`](https://www.npmjs.com/package/@axe-core/playwright), scoped to the WCAG 2.2 AA tag set (`wcag2a` → `wcag22aa`) — catches contrast, missing `alt`, unlabelled inputs, misused ARIA, landmark/heading structure |
| **Keyboard engine**   | A custom `Tab`-key walk in a real browser, mapping each finding to a success criterion: **2.1.1** Keyboard · **2.1.2** No Keyboard Trap · **2.4.3** Focus Order · **2.4.7** Focus Visible · **2.4.11** Focus Not Obscured                                                                    |
| **Responsive engine** | A viewport-resize audit for the layout criteria axe can't judge: **1.4.4** Resize Text (zoom not disabled) · **1.4.10** Reflow (no horizontal scroll at 320 CSS px)                                                                                                                          |
| **Model**             | **Audit + baseline** for axe (new violations fail CI); **direct assertion** for keyboard/responsive (a trap, invisible focus ring, or disabled zoom is never an acceptable "known issue")                                                                                                    |
| **Reports**           | Self-contained HTML — two cross-page summary indexes, plus per-page reports. The axe report surfaces axe's **needs-review** items and a **scan-coverage** caption; the keyboard report renders the _exact realised Tab order_ with the focus indicator measured at each stop                 |
| **Proof**             | Contract tests ([keyboard](tests/keyboard.contract.spec.ts) · [responsive](tests/responsive.contract.spec.ts)) assert the auditors go **red** on a stripped focus ring, a keyboard trap, an obscuring overlay, disabled zoom, and 320px overflow — and **green** when clean                  |
| **CI**                | GitHub Actions: lint+typecheck gate → audit → uploads HTML reports as artifacts; nightly re-audit                                                                                                                                                                                            |

## Why these design choices

- **Baseline-gated, not pass/fail-on-any-violation.** Real sites have real issues; a suite that's permanently red is noise. Pinning known violations to a baseline means the signal you get is the one that matters: _"this change introduced a new barrier."_ Fixing a baselined issue is surfaced too, so the baseline can shrink over time.
- **Stable fingerprints.** Each violation is identified by `ruleId::cssSelector`, so the baseline diff is resilient to page content changing but precise about _which_ element regressed. Pages with non-deterministic DOM are deliberately excluded from the target list to keep fingerprints stable.
- **Single browser, on purpose.** Accessibility violations are computed from the DOM/accessibility tree, which is engine-agnostic — a cross-browser matrix would produce identical axe results at triple the cost. (Contrast with a functional e2e suite, where cross-browser _is_ the point.)
- **WCAG criteria surfaced, not just rule ids.** Reports map each axe rule to its success criteria (e.g. `image-alt` → **SC 1.1.1**), so findings speak the language of an accessibility audit, not just a linter.

## Project layout

```
src/
├── config/wcag.ts          # WCAG 2.2 AA tag set + axe-tag → SC label mapping
├── core/
│   ├── scanner.ts          # runs axe (WCAG 2.2 AA), flattens to fingerprinted violations + needs-review
│   ├── keyboard.ts         # drives the Tab key; checks order/visibility/traps/reachability/obscuring
│   ├── reflow.ts           # resizes the viewport; checks reflow@320 (1.4.10) + zoom-not-disabled (1.4.4)
│   ├── baseline.ts         # load / save / diff the committed baseline
│   └── types.ts            # domain types
├── reporting/
│   ├── render.ts           # HTML: axe per-page report + cross-page index + shared shell
│   ├── keyboard-render.ts  # HTML: keyboard per-page report (realised Tab order) + index
│   ├── format.ts           # actionable assertion-failure messages (axe + keyboard)
│   ├── clean.ts            # globalSetup — clears stale per-run artifacts
│   └── build-index.ts      # globalTeardown — stitches both summary indexes
├── fixtures/a11y.ts        # fixture: `a11y.audit()` (axe) and `a11y.keyboard()` (Tab walk)
└── targets.ts              # the curated list of pages to audit

tests/
├── accessibility.spec.ts       # axe: one test per page — "introduces no new violations"
├── keyboard.spec.ts            # keyboard: one test per page — "is operable by keyboard"
├── keyboard.contract.spec.ts   # negative tests proving the keyboard checks have teeth
├── responsive.spec.ts          # reflow/zoom: one test per page (1.4.4 / 1.4.10)
└── responsive.contract.spec.ts # negative tests for the reflow/zoom checks

a11y-baseline/              # committed axe known-issues, one JSON per page
reports/a11y/               # generated HTML (gitignored) — axe index + keyboard/ index
.github/workflows/ci.yml
```

## Getting started

```bash
npm install
npm run install:browsers     # one-time: Playwright Chromium

npm test                     # everything: axe (baseline-gated) + keyboard + contract
npm run test:axe             # just the axe static audit
npm run test:keyboard        # just the keyboard walk + contract tests
npm run test:responsive      # just the reflow/zoom audit + contract tests
npm run report:a11y          # paths to the HTML summaries
npm run report               # open the Playwright test report
```

Open **`reports/a11y/index.html`** for the axe summary and **`reports/a11y/keyboard/index.html`** for the keyboard summary; each row links to a detailed per-page report (the indexes cross-link).

## Working with the baseline

The baseline is the heart of the workflow:

```bash
# First-time setup, or after intentionally accepting/fixing issues:
npm run baseline:update      # re-scan and rewrite a11y-baseline/*.json
```

- **A new violation appears** → the page's test fails with an actionable message (impact, rule, selector, WCAG criterion, and a link to the full report). Either fix the issue or, if intentional, run `baseline:update` and commit the diff.
- **A baselined violation is fixed** → the report flags it as resolved and nudges you to refresh the baseline so it shrinks.

Because each baseline file is human-readable JSON, a pull request that changes accessibility shows up as a **reviewable baseline diff** — new barriers are added lines, fixes are removed lines.

## Example: assertion failure

When a scan finds a violation that isn't baselined, the test fails like this:

```
1 NEW WCAG 2.2 AA violation instance(s) on "Broken Images" (/broken_images) not in the baseline:

  • [CRITICAL] image-alt  —  img[src$="asdf.jpg"]
      WCAG 2.0 A, SC 1.1.1

If these are expected/known issues, refresh the baseline:  npm run baseline:update
Full detail: reports/a11y/pages/broken-images.html
```

## What axe catches

The static audit surfaces real WCAG 2.2 AA issues across the target pages, including:

- **`image-alt` (SC 1.1.1, critical)** — images with no text alternative
- **`color-contrast` (SC 1.4.3, serious)** — text below the 4.5:1 contrast ratio, flagged programmatically
- **`label` / `select-name` / `aria-*`** — form inputs and controls without a programmatic name; misused/missing ARIA
- **`region` / heading-order / landmark** rules — document structure and landmarks

## Keyboard-navigation audit (beyond axe)

axe reasons about static markup. It can't tell you whether a sighted keyboard user can actually _use_ a page — so [`keyboard.spec.ts`](tests/keyboard.spec.ts) navigates each page, presses the **real `Tab` key** from the top of the document, and records the **realised focus order** by reading `document.activeElement` at every step. Each WCAG success criterion is its own `test.step` with a soft assertion, so one run reports the status of every criterion:

| Check                  | WCAG      | What it asserts                                                                                                                                                                                                                                                                                                         |
| ---------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Reachable**          | SC 2.1.1  | every visible interactive control (excluding `tabindex="-1"`) receives focus via `Tab`                                                                                                                                                                                                                                  |
| **No trap**            | SC 2.1.2  | focus is never stuck — repeated `Tab` always moves on, and the walk exits the page cleanly (a `fail` notes the criterion permits an _escapable_ trap, so confirm no `Esc` mechanism exists before triaging)                                                                                                             |
| **Focus order**        | SC 2.4.3  | `Tab` order tracks document order; positive `tabindex` is flagged as an anti-pattern                                                                                                                                                                                                                                    |
| **Focus visible**      | SC 2.4.7  | each focused element renders a real outline or box-shadow — `getComputedStyle` is read _while the element holds focus_, so the classic `outline: none` regression collapses both to nothing and fails                                                                                                                   |
| **Focus not obscured** | SC 2.4.11 | the focused element isn't _entirely_ hidden behind author content — `document.elementFromPoint` hit-tests the focused element's visible area, so a control buried under a sticky header or cookie banner **fails** even though its box is on-screen (a separate, softer check warns when a stop is scrolled off-screen) |

`fail` breaks the build; `warn` (e.g. a positive `tabindex`, an off-screen stop) is surfaced for human review but tolerated. The per-page HTML report renders the **entire Tab sequence** with the focus indicator measured at each stop — e.g. for `/login`:

```
#  Focused element            tabindex  Focus indicator                          In viewport
1  a (GitHub ribbon)          —         outline: 1px dotted rgb(39,149,182)      ✓
2  input  Username            —         box-shadow: rgb(153,153,153) 0 0 5px     ✓
3  input  Password            —         box-shadow: rgb(153,153,153) 0 0 5px     ✓
4  button Login               —         outline: auto (UA focus ring)            ✓
5  a (Elemental Selenium)     —         outline: 1px dotted rgb(39,149,182)      ✓
```

### Proving the checks have teeth

A keyboard suite that only ever passes proves nothing. [`keyboard.contract.spec.ts`](tests/keyboard.contract.spec.ts) feeds the auditor deliberately-broken markup via `page.setContent` (no network, fully deterministic) and asserts it goes **red** on each fault:

- `:focus { outline: none }` with no replacement → **Focus Visible fails**
- a button buried under a `position:fixed` overlay → **Focus Not Obscured fails**, naming the covering element (axe can't see this; the hit-test can)
- an input that re-focuses itself on `focusout` → **No Keyboard Trap fails** _and_ the trapped-after control is reported **unreachable**
- `tabindex="5"` → **Focus Order warns**, naming the offending element
- a real `outline: 3px solid` ring / an unobscured control → **Focus Visible & Focus Not Obscured pass**

This is the difference between a suite that _claims_ to test keyboard access and one that demonstrably does.

## CI strategy

[`.github/workflows/ci.yml`](.github/workflows/ci.yml):

1. **Lint + typecheck gate** — fast fail before spending browser minutes.
2. **WCAG 2.2 AA audit** — runs the full suite on Chromium (axe baseline-gated + keyboard walk + contract tests); uploads the HTML reports (`reports/a11y`, including `keyboard/`) and the Playwright report as artifacts on every run.
3. **Nightly schedule** — re-audits the live target so upstream accessibility drift is caught even without a code change.

## Notes

`the-internet.herokuapp.com` is a public testing playground. The live-site suites absorb transient network blips via `retries: 2` in CI; the keyboard **contract** tests are network-free (`page.setContent`) and so are fully deterministic. axe-core is configured for WCAG 2.2 AA; `best-practice` rules are intentionally out of scope for the conformance gate but can be added via `AxeBuilder.withTags()` in [scanner.ts](src/core/scanner.ts). A single Chromium project is used on purpose — accessibility is computed from the DOM/accessibility tree and keyboard focus model, which are engine-agnostic, so a cross-browser matrix would produce identical results at triple the cost.

## License

Portfolio/demo code — use freely as a reference. The target site is not affiliated with this repository.
