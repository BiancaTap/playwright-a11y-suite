import type { Page } from '@playwright/test';
import type {
  FocusStop,
  InteractiveElement,
  KeyboardAudit,
  KeyboardCheck,
  KbStatus,
  TargetPage,
} from './types.js';

/**
 * Behavioural keyboard-navigation audit.
 *
 * axe-core reasons about the *static* DOM and ARIA tree. It will not tell you
 * whether a sighted keyboard user can actually Tab to a control, whether the
 * focus order makes sense, whether the focus ring is visible, or whether they
 * get stuck in a trap. Those are dynamic properties of a *running* page, so we
 * test them the only honest way: by pressing the real Tab key in a real browser
 * and inspecting `document.activeElement` at every step.
 *
 * Each check maps to a specific WCAG 2.2 success criterion:
 *   - SC 2.1.1  Keyboard            — every interactive control is reachable
 *   - SC 2.1.2  No Keyboard Trap    — focus can always move on
 *   - SC 2.4.3  Focus Order         — Tab order follows a meaningful sequence
 *   - SC 2.4.7  Focus Visible       — the focused control has a visible indicator
 *   - SC 2.4.11 Focus Not Obscured  — the focused control is within the viewport
 */

/** Elements that are part of the sequential keyboard-focus order by default. */
const INTERACTIVE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([type="hidden"]):not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  'audio[controls]',
  'video[controls]',
  'iframe',
  '[contenteditable="true"]',
  '[tabindex]',
].join(',');

/** Shape returned by the in-page descriptor of `document.activeElement`. */
interface FocusDescriptor {
  selector: string;
  tag: string;
  role: string | null;
  name: string;
  tabindex: number | null;
  domOrder: number;
  focusVisible: boolean;
  indicator: string;
  inViewport: boolean;
  obscured: boolean;
  obscuredBy: string;
  /** true when focus has left the page content (activeElement is body/html). */
  atBody: boolean;
}

interface KbdApi {
  collect(selector: string): InteractiveElement[];
  active(selector: string): FocusDescriptor;
}

declare global {
  interface Window {
    __kbd?: KbdApi;
  }
}

/**
 * Installed once per page (in the browser context). Defines `window.__kbd` with
 * the two primitives the Node-side walk needs: enumerate the interactive
 * elements in document order, and describe whatever currently holds focus. Kept
 * in a single injected payload so the selector/name/visibility logic has exactly
 * one definition.
 */
function installHelpers(): void {
  const esc = (s: string): string =>
    typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(s) : s.replace(/[^\w-]/g, '\\$&');

  function isVisible(el: Element): boolean {
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || style.opacity === '0') {
      return false;
    }
    if (el.closest('[aria-hidden="true"]') || el.closest('[hidden]')) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function cssPath(el: Element): string {
    if (el.id && document.querySelectorAll(`#${esc(el.id)}`).length === 1) {
      return `#${esc(el.id)}`;
    }
    const parts: string[] = [];
    let node: Element | null = el;
    while (node && node.nodeType === 1 && parts.length < 6) {
      if (node.id && document.querySelectorAll(`#${esc(node.id)}`).length === 1) {
        parts.unshift(`#${esc(node.id)}`);
        break;
      }
      let part = node.tagName.toLowerCase();
      const parent: Element | null = node.parentElement;
      if (parent) {
        const sameTag = Array.from(parent.children).filter((c) => c.tagName === node!.tagName);
        if (sameTag.length > 1) part += `:nth-of-type(${sameTag.indexOf(node) + 1})`;
      }
      parts.unshift(part);
      node = node.parentElement;
    }
    return parts.join(' > ');
  }

  function accessibleName(el: Element): string {
    const aria = el.getAttribute('aria-label');
    if (aria && aria.trim()) return aria.trim();

    const labelledby = el.getAttribute('aria-labelledby');
    if (labelledby) {
      const text = labelledby
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
        .filter(Boolean)
        .join(' ');
      if (text) return text;
    }

    const id = el.getAttribute('id');
    if (id) {
      const label = document.querySelector(`label[for="${esc(id)}"]`);
      if (label?.textContent?.trim()) return label.textContent.trim();
    }
    const wrapping = el.closest('label');
    if (wrapping?.textContent?.trim()) return wrapping.textContent.trim();

    const named = el as HTMLInputElement & { alt?: string; title?: string; placeholder?: string };
    const fallback =
      named.alt ||
      (named.type !== 'password' ? named.value : '') ||
      named.placeholder ||
      named.title ||
      el.textContent ||
      '';
    return fallback.trim().replace(/\s+/g, ' ').slice(0, 80);
  }

  const IMPLICIT_ROLE: Record<string, string> = {
    a: 'link',
    button: 'button',
    select: 'combobox',
    textarea: 'textbox',
    summary: 'button',
    iframe: 'document',
  };
  const INPUT_ROLE: Record<string, string> = {
    checkbox: 'checkbox',
    radio: 'radio',
    button: 'button',
    submit: 'button',
    reset: 'button',
    range: 'slider',
    search: 'searchbox',
    email: 'textbox',
    tel: 'textbox',
    url: 'textbox',
    number: 'spinbutton',
    text: 'textbox',
    password: 'textbox',
  };

  function roleOf(el: Element): string | null {
    const explicit = el.getAttribute('role');
    if (explicit) return explicit;
    const tag = el.tagName.toLowerCase();
    if (tag === 'input') {
      const type = (el as HTMLInputElement).type || 'text';
      return INPUT_ROLE[type] ?? 'textbox';
    }
    return IMPLICIT_ROLE[tag] ?? null;
  }

  function tabindexOf(el: Element): number | null {
    const raw = el.getAttribute('tabindex');
    if (raw === null) return null;
    const n = Number(raw);
    return Number.isNaN(n) ? null : n;
  }

  function interactiveList(selector: string): Element[] {
    return Array.from(document.querySelectorAll(selector)).filter(isVisible);
  }

  function toInteractive(el: Element, domOrder: number): InteractiveElement {
    return {
      selector: cssPath(el),
      tag: el.tagName.toLowerCase(),
      role: roleOf(el),
      name: accessibleName(el),
      tabindex: tabindexOf(el),
      domOrder,
    };
  }

  /**
   * Where the focused element sits relative to the viewport and to any author
   * content layered on top of it. SC 2.4.11 (Minimum, AA) fails only when the
   * element is *entirely* hidden, so we clip it to the viewport and hit-test the
   * visible area: if `elementFromPoint` never returns the element (or one of its
   * descendants) at any sampled point, something is sitting completely over it.
   */
  function viewportFit(el: Element): {
    inViewport: boolean;
    obscured: boolean;
    obscuredBy: string;
  } {
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const inViewport = rect.bottom > 0 && rect.right > 0 && rect.top < vh && rect.left < vw;

    const left = Math.max(rect.left, 0);
    const top = Math.max(rect.top, 0);
    const right = Math.min(rect.right, vw);
    const bottom = Math.min(rect.bottom, vh);
    if (right <= left || bottom <= top) {
      // No on-screen area at all — that's "off-screen", not "obscured by
      // author content"; the two are reported as different signals.
      return { inViewport, obscured: false, obscuredBy: '' };
    }

    const xs = [0.15, 0.5, 0.85].map((f) => left + (right - left) * f);
    const ys = [0.15, 0.5, 0.85].map((f) => top + (bottom - top) * f);
    let covering: Element | null = null;
    for (const x of xs) {
      for (const y of ys) {
        const hit = document.elementFromPoint(x, y);
        if (hit && (hit === el || el.contains(hit))) {
          return { inViewport, obscured: false, obscuredBy: '' };
        }
        if (hit && !covering) covering = hit;
      }
    }
    return {
      inViewport,
      obscured: true,
      obscuredBy: covering
        ? `<${covering.tagName.toLowerCase()}> ${cssPath(covering)}`
        : 'author content',
    };
  }

  window.__kbd = {
    collect(selector: string): InteractiveElement[] {
      return interactiveList(selector).map((el, i) => toInteractive(el, i));
    },

    active(selector: string): FocusDescriptor {
      const el = document.activeElement;
      const atBody = !el || el === document.body || el === document.documentElement;
      if (atBody || !el) {
        return {
          selector: '',
          tag: el ? el.tagName.toLowerCase() : 'none',
          role: null,
          name: '',
          tabindex: null,
          domOrder: -1,
          focusVisible: false,
          indicator: '',
          inViewport: false,
          obscured: false,
          obscuredBy: '',
          atBody: true,
        };
      }

      // Focus indicator: getComputedStyle on a *focused* element reflects the
      // :focus / :focus-visible rules that currently apply, so an outline or
      // box-shadow here is the real, rendered indicator. The classic failure —
      // `outline: none` with no replacement — collapses both to nothing.
      const style = getComputedStyle(el);
      const outlineStyle = style.outlineStyle;
      const outlineWidth = parseFloat(style.outlineWidth) || 0;
      const hasOutline = outlineStyle === 'auto' || (outlineStyle !== 'none' && outlineWidth > 0);
      const hasShadow = !!style.boxShadow && style.boxShadow !== 'none';
      const indicatorParts: string[] = [];
      if (hasOutline) {
        indicatorParts.push(
          outlineStyle === 'auto'
            ? 'outline: auto (UA focus ring)'
            : `outline: ${style.outlineWidth} ${outlineStyle} ${style.outlineColor}`,
        );
      }
      if (hasShadow) indicatorParts.push(`box-shadow: ${style.boxShadow}`);

      const fit = viewportFit(el);

      const list = interactiveList(selector);
      const domOrder = list.indexOf(el);

      return {
        selector: cssPath(el),
        tag: el.tagName.toLowerCase(),
        role: roleOf(el),
        name: accessibleName(el),
        tabindex: tabindexOf(el),
        domOrder,
        focusVisible: hasOutline || hasShadow,
        indicator: indicatorParts.join('; ') || 'no outline or box-shadow on :focus',
        inViewport: fit.inViewport,
        obscured: fit.obscured,
        obscuredBy: fit.obscuredBy,
        atBody: false,
      };
    },
  };
}

/**
 * Drive the Tab key across the page and assert the keyboard-navigation
 * properties WCAG cares about. Assumes the page has already been navigated to.
 */
export async function auditKeyboard(page: Page, target: TargetPage): Promise<KeyboardAudit> {
  await page.evaluate(installHelpers);

  const expected = await page.evaluate((sel) => window.__kbd!.collect(sel), INTERACTIVE_SELECTOR);

  // Normalise the starting point: blur anything the page autofocused so the
  // first Tab lands on the first tabbable element rather than the second.
  await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (el && el !== document.body) el.blur();
  });

  const stops: FocusStop[] = [];
  const seen = new Set<string>();
  const maxSteps = Math.max(expected.length * 3, 40);
  let trapSelector: string | null = null;
  let exhausted = false;
  let lastSelector = '';
  let repeats = 0;

  for (let i = 0; i < maxSteps; i++) {
    await page.keyboard.press('Tab');
    const d = await page.evaluate((sel) => window.__kbd!.active(sel), INTERACTIVE_SELECTOR);

    if (d.atBody) {
      // Focus walked off the end of the page into the browser chrome.
      exhausted = true;
      break;
    }
    if (d.selector === lastSelector) {
      // Tab didn't move focus — a strong trap signal once it persists.
      if (++repeats >= 4) {
        trapSelector = d.selector;
        break;
      }
      continue;
    }
    repeats = 0;
    lastSelector = d.selector;

    if (seen.has(d.selector)) {
      // Focus wrapped back to an already-visited element — the cycle is closed.
      exhausted = true;
      break;
    }
    seen.add(d.selector);
    stops.push({
      order: stops.length + 1,
      selector: d.selector,
      tag: d.tag,
      role: d.role,
      name: d.name,
      tabindex: d.tabindex,
      domOrder: d.domOrder,
      focusVisible: d.focusVisible,
      indicator: d.indicator,
      inViewport: d.inViewport,
      obscured: d.obscured,
      obscuredBy: d.obscuredBy,
    });
  }

  const checks = buildChecks(expected, stops, { trapSelector, exhausted });
  return {
    page: target,
    url: page.url(),
    scannedAt: new Date().toISOString(),
    stops,
    expected,
    checks,
    failCount: checks.filter((c) => c.status === 'fail').length,
    warnCount: checks.filter((c) => c.status === 'warn').length,
  };
}

interface WalkMeta {
  trapSelector: string | null;
  exhausted: boolean;
}

function buildChecks(
  expected: InteractiveElement[],
  stops: FocusStop[],
  meta: WalkMeta,
): KeyboardCheck[] {
  const reached = new Set(stops.map((s) => s.selector));

  // Elements with tabindex="-1" are deliberately out of the Tab order; they are
  // not expected to be reachable by Tab, so they don't count against SC 2.1.1.
  const tabbable = expected.filter((e) => e.tabindex === null || e.tabindex >= 0);
  const unreached = tabbable.filter((e) => !reached.has(e.selector));

  const reachable: KeyboardCheck = {
    id: 'reachable',
    title: 'All interactive elements are keyboard-reachable',
    sc: 'SC 2.1.1 Keyboard',
    status: unreached.length ? 'fail' : 'pass',
    summary: unreached.length
      ? `${unreached.length} of ${tabbable.length} interactive element(s) could not be reached by Tab.`
      : `All ${tabbable.length} interactive element(s) received focus via Tab.`,
    details: unreached.map((e) => `${describeElement(e)} — never received focus`),
  };

  const noFocus = stops.filter((s) => !s.focusVisible);
  const focusVisible: KeyboardCheck = {
    id: 'focus-visible',
    title: 'Focused elements show a visible focus indicator',
    sc: 'SC 2.4.7 Focus Visible',
    status: noFocus.length ? 'fail' : 'pass',
    summary: noFocus.length
      ? `${noFocus.length} focused element(s) render no outline or box-shadow.`
      : `Every one of the ${stops.length} focus stop(s) had a visible indicator.`,
    details: noFocus.map((s) => `${describeStop(s)} — ${s.indicator}`),
  };

  const trap: KeyboardCheck = meta.trapSelector
    ? {
        id: 'no-trap',
        title: 'Focus is never trapped',
        sc: 'SC 2.1.2 No Keyboard Trap',
        status: 'fail',
        summary: 'Focus could not be moved past an element with the Tab key.',
        details: [
          `Focus stuck on ${meta.trapSelector} across repeated Tab presses.`,
          'SC 2.1.2 permits a trap only if a documented keyboard mechanism (e.g. Esc) ' +
            'exits it; this Tab-only walk cannot verify one, so confirm manually before triaging.',
        ],
      }
    : {
        id: 'no-trap',
        title: 'Focus is never trapped',
        sc: 'SC 2.1.2 No Keyboard Trap',
        status: meta.exhausted ? 'pass' : 'warn',
        summary: meta.exhausted
          ? 'Tab traversal completed and focus left the page content cleanly.'
          : 'Tab traversal hit the step cap without exiting — review for a possible trap.',
        details: meta.exhausted
          ? []
          : ['The walk did not reach the end of the page within the step cap.'],
      };

  // Positive tabindex is a focus-order anti-pattern: it yanks elements to the
  // front of the Tab order regardless of where they sit in the document.
  const positive = expected.filter((e) => e.tabindex !== null && e.tabindex > 0);
  const positiveTabindex: KeyboardCheck = {
    id: 'positive-tabindex',
    title: 'No positive tabindex values',
    sc: 'SC 2.4.3 Focus Order',
    status: positive.length ? 'warn' : 'pass',
    summary: positive.length
      ? `${positive.length} element(s) use a positive tabindex, overriding natural order.`
      : 'No positive tabindex values — Tab order follows the document.',
    details: positive.map((e) => `${describeElement(e)} — tabindex="${e.tabindex}"`),
  };

  // Among elements left in natural order (tabindex null or 0), the realised Tab
  // order should track document order. An inversion means the visual/DOM order
  // and the focus order disagree — worth a human's eyes (SC 2.4.3).
  const natural = stops.filter((s) => (s.tabindex === null || s.tabindex === 0) && s.domOrder >= 0);
  const inversions: string[] = [];
  for (let i = 1; i < natural.length; i++) {
    if (natural[i].domOrder < natural[i - 1].domOrder) {
      inversions.push(
        `${describeStop(natural[i])} (doc #${natural[i].domOrder + 1}) follows ` +
          `${describeStop(natural[i - 1])} (doc #${natural[i - 1].domOrder + 1}) in the Tab order`,
      );
    }
  }
  const focusOrder: KeyboardCheck = {
    id: 'focus-order',
    title: 'Tab order matches document order',
    sc: 'SC 2.4.3 Focus Order',
    status: inversions.length ? 'warn' : 'pass',
    summary: inversions.length
      ? `${inversions.length} place(s) where Tab order diverges from document order.`
      : 'Tab order follows document order for all naturally-ordered elements.',
    details: inversions,
  };

  // SC 2.4.11 (Minimum): a focused element fails only when it is *entirely*
  // hidden by author content — a sticky header, cookie banner, or overlay
  // sitting on top of it. Detected by hit-testing, not by viewport bounds.
  const obscured = stops.filter((s) => s.obscured);
  const notObscured: KeyboardCheck = {
    id: 'focus-not-obscured',
    title: 'Focused elements are not hidden behind other content',
    sc: 'SC 2.4.11 Focus Not Obscured (Minimum)',
    status: obscured.length ? 'fail' : 'pass',
    summary: obscured.length
      ? `${obscured.length} focused element(s) were entirely covered by author content.`
      : 'No focused element was hidden behind overlapping content.',
    details: obscured.map((s) => `${describeStop(s)} — entirely covered by ${s.obscuredBy}`),
  };

  // Off-screen is a separate, softer signal: the browser usually scrolls the
  // focused element into view, so a stop landing outside the viewport is worth
  // a human's eyes but isn't itself a 2.4.11 failure.
  const offscreen = stops.filter((s) => !s.inViewport);
  const onScreen: KeyboardCheck = {
    id: 'focus-on-screen',
    title: 'Focused elements are scrolled into the viewport',
    sc: 'SC 2.4.11 Focus Not Obscured (supporting)',
    status: offscreen.length ? 'warn' : 'pass',
    summary: offscreen.length
      ? `${offscreen.length} focused element(s) sat outside the viewport.`
      : 'Every focused element was within the viewport.',
    details: offscreen.map((s) => `${describeStop(s)} — focused while off-screen`),
  };

  return [reachable, focusVisible, trap, positiveTabindex, focusOrder, notObscured, onScreen];
}

function describeElement(e: InteractiveElement): string {
  const name = e.name ? ` "${e.name}"` : '';
  return `<${e.tag}${e.role ? ` role=${e.role}` : ''}>${name} (${e.selector})`;
}

function describeStop(s: FocusStop): string {
  const name = s.name ? ` "${s.name}"` : '';
  return `#${s.order} <${s.tag}>${name} (${s.selector})`;
}

/** Worst status across a set of checks, for the summary/index. */
export function worstStatus(checks: KeyboardCheck[]): KbStatus {
  if (checks.some((c) => c.status === 'fail')) return 'fail';
  if (checks.some((c) => c.status === 'warn')) return 'warn';
  return 'pass';
}
