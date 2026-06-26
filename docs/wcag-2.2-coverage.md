# WCAG 2.2 Level AA — coverage map

> **The honest headline:** WCAG 2.2 has **55 testable Level A/AA success criteria**. No
> automated tool can verify all of them — automation reliably covers roughly a third; the
> rest require human judgement (Is this alt text _meaningful_? Is the error message
> _helpful_? Are the captions accurate?). This suite is explicit about both halves.

Legend:

| Mark           | Meaning                                                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 🟩 **axe**     | Machine-checkable; enforced by axe-core under the configured `wcag2a … wcag22aa` tags                                                          |
| 🟦 **kbd**     | Behaviourally tested by the keyboard walk ([`src/core/keyboard.ts`](../src/core/keyboard.ts)) — things axe can't see on a static tree          |
| 🟪 **resize**  | Behaviourally tested by the responsive/zoom audit ([`src/core/reflow.ts`](../src/core/reflow.ts)) — measured by actually resizing the viewport |
| 🟨 **partial** | Automation flags _some_ failures (often as axe "needs review"/`incomplete`), but conformance needs a human                                     |
| ⬜ **manual**  | Not reliably automatable — requires human evaluation or assistive-tech testing                                                                 |

axe's "needs review" (`incomplete`) results — rules where axe found candidates but couldn't decide —
are surfaced in each per-page report under **Needs manual review**, alongside a **Scan coverage**
caption stating how many rules applied. The report never lets automation's silence read as a pass.

A criterion marked 🟩/🟦 means _"the suite catches this class of defect if present"_ — **not** that any given page is conformant. axe rules only fire when matching elements exist.

---

## Perceivable

| SC     | Name                                  | Level |  Coverage  | Notes                                                                                                                                                                     |
| ------ | ------------------------------------- | :---: | :--------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1.1  | Non-text Content                      |   A   |   🟩 axe   | `image-alt`, `input-image-alt`, `area-alt`. _Presence_ is automated; whether alt is meaningful vs. decorative is ⬜                                                       |
| 1.2.1  | Audio-only / Video-only (Prerecorded) |   A   | ⬜ manual  | Media alternatives                                                                                                                                                        |
| 1.2.2  | Captions (Prerecorded)                |   A   | ⬜ manual  |                                                                                                                                                                           |
| 1.2.3  | Audio Description / Media Alt         |   A   | ⬜ manual  |                                                                                                                                                                           |
| 1.2.4  | Captions (Live)                       |  AA   | ⬜ manual  |                                                                                                                                                                           |
| 1.2.5  | Audio Description (Prerecorded)       |  AA   | ⬜ manual  |                                                                                                                                                                           |
| 1.3.1  | Info and Relationships                |   A   |   🟩 axe   | `label`, `list`, `listitem`, `definition-list`, `td-headers-attr`, `aria-hidden-body`. Semantic _correctness_ partly ⬜                                                   |
| 1.3.2  | Meaningful Sequence                   |   A   | 🟨 partial | DOM order is inspectable; visual-vs-DOM intent is ⬜                                                                                                                      |
| 1.3.3  | Sensory Characteristics               |   A   | ⬜ manual  | "click the round button on the right"                                                                                                                                     |
| 1.3.4  | Orientation                           |  AA   | ⬜ manual  | Locked orientation                                                                                                                                                        |
| 1.3.5  | Identify Input Purpose                |  AA   |   🟩 axe   | `autocomplete-valid`                                                                                                                                                      |
| 1.4.1  | Use of Color                          |   A   | 🟨 partial | `link-in-text-block` catches colour-only links; general use-of-colour is ⬜                                                                                               |
| 1.4.2  | Audio Control                         |   A   | ⬜ manual  |                                                                                                                                                                           |
| 1.4.3  | Contrast (Minimum)                    |  AA   |   🟩 axe   | `color-contrast` — the single biggest source of real findings here                                                                                                        |
| 1.4.4  | Resize Text                           |  AA   | 🟪 resize  | `reflow.ts` hard-fails a viewport that disables zoom (`user-scalable=no` / `maximum-scale` lock)                                                                          |
| 1.4.5  | Images of Text                        |  AA   | ⬜ manual  |                                                                                                                                                                           |
| 1.4.10 | Reflow                                |  AA   | 🟪 resize  | `reflow.ts` resizes to 320 CSS px and warns on horizontal overflow (warn, not fail — the criterion exempts 2-D content like data tables, which a tool can't disambiguate) |
| 1.4.11 | Non-text Contrast                     |  AA   | ⬜ manual  | UI-component/graphic contrast — axe doesn't enforce                                                                                                                       |
| 1.4.12 | Text Spacing                          |  AA   |   🟩 axe   | `avoid-inline-spacing` (catches `!important` inline overrides)                                                                                                            |
| 1.4.13 | Content on Hover or Focus             |  AA   | ⬜ manual  | Dismissable/hoverable/persistent — behavioural                                                                                                                            |

## Operable

| SC     | Name                             | Level |  Coverage  | Notes                                                                                                                                                        |
| ------ | -------------------------------- | :---: | :--------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2.1.1  | Keyboard                         |   A   | 🟦 **kbd** | Reachability check — every interactive control receives focus via Tab                                                                                        |
| 2.1.2  | No Keyboard Trap                 |   A   | 🟦 **kbd** | Trap detection. ⚠️ 2.1.2 permits an _escapable_ trap (e.g. modal + Esc); the Tab-only walk can't confirm an exit, so a flagged trap needs human confirmation |
| 2.1.4  | Character Key Shortcuts          |   A   | ⬜ manual  |                                                                                                                                                              |
| 2.2.1  | Timing Adjustable                |   A   | ⬜ manual  |                                                                                                                                                              |
| 2.2.2  | Pause, Stop, Hide                |   A   | ⬜ manual  |                                                                                                                                                              |
| 2.3.1  | Three Flashes or Below Threshold |   A   | ⬜ manual  |                                                                                                                                                              |
| 2.4.1  | Bypass Blocks                    |   A   |   🟩 axe   | `bypass` (skip link / landmark)                                                                                                                              |
| 2.4.2  | Page Titled                      |   A   |   🟩 axe   | `document-title`                                                                                                                                             |
| 2.4.3  | Focus Order                      |   A   | 🟦 **kbd** | Realised Tab order vs. document order; positive `tabindex` flagged                                                                                           |
| 2.4.4  | Link Purpose (In Context)        |   A   |   🟩 axe   | `link-name` — presence of an accessible name; "in context" sufficiency is ⬜                                                                                 |
| 2.4.5  | Multiple Ways                    |  AA   | ⬜ manual  |                                                                                                                                                              |
| 2.4.6  | Headings and Labels              |  AA   | 🟨 partial | `empty-heading`/`empty-table-header`; _descriptiveness_ is ⬜                                                                                                |
| 2.4.7  | Focus Visible                    |  AA   | 🟦 **kbd** | `getComputedStyle` read while focused — catches `outline:none` with no replacement                                                                           |
| 2.4.11 | Focus Not Obscured (Minimum)     |  AA   | 🟦 **kbd** | **New in 2.2.** `elementFromPoint` hit-test — fails when a control is entirely covered by author content                                                     |
| 2.5.1  | Pointer Gestures                 |   A   | ⬜ manual  |                                                                                                                                                              |
| 2.5.2  | Pointer Cancellation             |   A   | ⬜ manual  |                                                                                                                                                              |
| 2.5.3  | Label in Name                    |   A   | 🟨 partial | `label-content-name-mismatch` (axe "needs review")                                                                                                           |
| 2.5.4  | Motion Actuation                 |   A   | ⬜ manual  |                                                                                                                                                              |
| 2.5.7  | Dragging Movements               |  AA   | ⬜ manual  | **New in 2.2.** Drag alternatives — behavioural                                                                                                              |
| 2.5.8  | Target Size (Minimum)            |  AA   |   🟩 axe   | **New in 2.2.** `target-size` — geometry of 24×24 CSS px is fully automatable and is in scope                                                                |

## Understandable

| SC    | Name                                      | Level |  Coverage  | Notes                                                                          |
| ----- | ----------------------------------------- | :---: | :--------: | ------------------------------------------------------------------------------ |
| 3.1.1 | Language of Page                          |   A   |   🟩 axe   | `html-has-lang`, `html-lang-valid`                                             |
| 3.1.2 | Language of Parts                         |  AA   | 🟨 partial | `valid-lang` (axe "needs review")                                              |
| 3.2.1 | On Focus                                  |   A   | ⬜ manual  | No context change on focus — behavioural                                       |
| 3.2.2 | On Input                                  |   A   | ⬜ manual  |                                                                                |
| 3.2.3 | Consistent Navigation                     |  AA   | ⬜ manual  | Cross-page consistency                                                         |
| 3.2.4 | Consistent Identification                 |  AA   | ⬜ manual  |                                                                                |
| 3.2.6 | Consistent Help                           |   A   | ⬜ manual  | **New in 2.2**                                                                 |
| 3.3.1 | Error Identification                      |   A   | 🟨 partial | Presence of error text is testable; correctness is ⬜                          |
| 3.3.2 | Labels or Instructions                    |   A   |   🟩 axe   | `label`, `select-name`, `form-field-multiple-labels`                           |
| 3.3.3 | Error Suggestion                          |  AA   | ⬜ manual  |                                                                                |
| 3.3.4 | Error Prevention (Legal, Financial, Data) |  AA   | ⬜ manual  |                                                                                |
| 3.3.7 | Redundant Entry                           |   A   | ⬜ manual  | **New in 2.2**                                                                 |
| 3.3.8 | Accessible Authentication (Minimum)       |  AA   | ⬜ manual  | **New in 2.2.** No cognitive-function test (e.g. CAPTCHA) — needs human review |

## Robust

| SC    | Name              | Level |  Coverage  | Notes                                                                                 |
| ----- | ----------------- | :---: | :--------: | ------------------------------------------------------------------------------------- |
| 4.1.1 | Parsing           |   —   |    n/a     | **Removed/obsolete in WCAG 2.2** — always satisfied; not a conformance requirement    |
| 4.1.2 | Name, Role, Value |   A   |   🟩 axe   | `button-name`, `select-name`, `aria-*`, `nested-interactive`, `aria-required-attr`, … |
| 4.1.3 | Status Messages   |  AA   | 🟨 partial | `aria-live` regions are inspectable; correct triggering is ⬜                         |

---

## Tally (Level A + AA, 55 criteria)

| Coverage                    | Count | Criteria                                                                                                       |
| --------------------------- | ----: | -------------------------------------------------------------------------------------------------------------- |
| 🟩 **axe** (machine)        |   ~13 | 1.1.1, 1.3.1, 1.3.5, 1.4.3, 1.4.12, 2.4.1, 2.4.2, 2.4.4, 2.5.8, 3.1.1, 3.3.2, 4.1.2 (+ aspects of 1.1.1/1.3.1) |
| 🟦 **kbd** (behavioural)    |     5 | 2.1.1, 2.1.2, 2.4.3, 2.4.7, 2.4.11                                                                             |
| 🟪 **resize** (behavioural) |     2 | 1.4.4, 1.4.10                                                                                                  |
| 🟨 **partial**              |    ~8 | 1.3.2, 1.4.1, 2.4.6, 2.5.3, 3.1.2, 3.3.1, 4.1.3                                                                |
| ⬜ **manual only**          |   ~27 | media, timing, gestures, cognitive, consistency, content-on-hover, …                                           |

**≈ 20 of 55 criteria** get meaningful automated coverage here; **≈ 8 more** get partial flags. The
remaining **~27 are manual by nature** — this is the automation ceiling for _any_ tool, not a gap
specific to this suite. The value of automation is catching the high-frequency, machine-decidable
defects (contrast, names, labels, focus behaviour, target size, reflow, zoom) cheaply and on every
commit, so human testers spend their time on the criteria that actually need judgement.

## What a full WCAG 2.2 AA audit also requires (out of scope for automation)

- **Manual keyboard & screen-reader testing** (NVDA / JAWS / VoiceOver) for the behavioural criteria
- **Cognitive walkthroughs** of error handling, authentication, and help consistency
- **Media review** for captions, transcripts, and audio description
- **Zoom / reflow** testing at 200% and 320 CSS px
- **Testing with real users** who rely on assistive technology
