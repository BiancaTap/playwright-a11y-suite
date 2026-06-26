import { escapeHtml, htmlDocument } from './render.js';
import { worstStatus } from '../core/keyboard.js';
import type {
  FocusStop,
  KbStatus,
  KeyboardAudit,
  KeyboardCheck,
  KeyboardSummary,
} from '../core/types.js';

const STATUS_COLOR: Record<KbStatus, string> = {
  pass: '#1e7d34',
  warn: '#b58a00',
  fail: '#b3261e',
};
const STATUS_LABEL: Record<KbStatus, string> = { pass: 'PASS', warn: 'WARN', fail: 'FAIL' };

const KBD_CSS = `
  .kchecks { display: grid; gap: 12px; margin: 16px 0; }
  .kcheck { background: #fff; border: 1px solid #e2e4e8; border-radius: 12px; padding: 14px 18px;
    border-left-width: 4px; }
  .kcheck header { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .kcheck h3 { margin: 0; font-size: 1rem; }
  .pill { display: inline-block; color: #fff; border-radius: 6px; padding: 1px 8px;
    font-size: 0.72rem; font-weight: 700; letter-spacing: 0.03em; }
  .kcheck .sc { margin-left: auto; font-size: 0.78rem; color: #5f6368; font-weight: 600; }
  .kcheck .sum { margin: 8px 0 0; color: #3c4043; font-size: 0.92rem; }
  .kcheck ul { margin: 8px 0 0; padding-left: 18px; }
  .kcheck li { font-size: 0.84rem; color: #5f6368; font-family: ui-monospace, monospace;
    word-break: break-word; margin: 3px 0; }
  td .yes { color: #1e7d34; font-weight: 700; }
  td .no { color: #b3261e; font-weight: 700; }
  td .kbd { font-family: ui-monospace, monospace; font-size: 0.82rem; color: #0b62d6; word-break: break-all; }
  .ind { font-family: ui-monospace, monospace; font-size: 0.76rem; color: #5f6368; }
`;

function statusPill(status: KbStatus): string {
  return `<span class="pill" style="background:${STATUS_COLOR[status]}">${STATUS_LABEL[status]}</span>`;
}

/** The "visible & unobscured" cell: obscured (a hard 2.4.11 fail) outranks off-screen. */
function visibilityCell(s: FocusStop): string {
  if (s.obscured) {
    return `<span class="no">✗ obscured</span><div class="ind">covered by ${escapeHtml(s.obscuredBy)}</div>`;
  }
  if (!s.inViewport) return '<span class="no">off-screen</span>';
  return '<span class="yes">✓</span>';
}

function renderCheck(check: KeyboardCheck): string {
  const details = check.details.length
    ? `<ul>${check.details.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>`
    : '';
  return `<div class="kcheck" style="border-left-color:${STATUS_COLOR[check.status]}">
  <header>${statusPill(check.status)}<h3>${escapeHtml(check.title)}</h3><span class="sc">${escapeHtml(check.sc)}</span></header>
  <p class="sum">${escapeHtml(check.summary)}</p>
  ${details}
</div>`;
}

/** Standalone HTML report for one page's keyboard-navigation audit. */
export function renderKeyboardReport(audit: KeyboardAudit): string {
  const status = worstStatus(audit.checks);
  const banner =
    status === 'fail'
      ? `<div class="banner bad">⚠ ${audit.failCount} keyboard-navigation check(s) failed — this fails CI.</div>`
      : status === 'warn'
        ? `<div class="banner" style="background:#fff8e1;color:#5f4b00;border:1px solid #f0d98a">● ${audit.warnCount} check(s) need a human's eyes; no hard failures.</div>`
        : `<div class="banner ok">✓ All keyboard-navigation checks passed.</div>`;

  const card = (n: number | string, l: string) =>
    `<div class="card"><div class="n">${n}</div><div class="l">${l}</div></div>`;

  const rows = audit.stops
    .map(
      (s) => `<tr>
  <td>${s.order}</td>
  <td><span class="kbd">${escapeHtml(s.selector)}</span><div class="muted">&lt;${escapeHtml(s.tag)}&gt;${s.role ? ` · ${escapeHtml(s.role)}` : ''}${s.name ? ` · ${escapeHtml(s.name)}` : ''}</div></td>
  <td>${s.tabindex === null ? '—' : s.tabindex}</td>
  <td>${s.focusVisible ? '<span class="yes">✓ visible</span>' : '<span class="no">✗ none</span>'}<div class="ind">${escapeHtml(s.indicator)}</div></td>
  <td>${visibilityCell(s)}</td>
</tr>`,
    )
    .join('');

  const orderTable = audit.stops.length
    ? `<table>
  <thead><tr><th>#</th><th>Focused element</th><th>tabindex</th><th>Focus indicator</th><th>Visible &amp; unobscured</th></tr></thead>
  <tbody>${rows}</tbody>
</table>`
    : '<p class="muted">No elements received keyboard focus on this page.</p>';

  const body = `
<h1>⌨ Keyboard audit — ${escapeHtml(audit.page.title)}</h1>
<div class="muted"><a href="${escapeHtml(audit.url)}" target="_blank" rel="noopener">${escapeHtml(audit.url)}</a> · walked ${escapeHtml(audit.scannedAt)}</div>
${banner}
<div class="cards">
  ${card(audit.stops.length, 'focus stops')}
  ${card(audit.expected.length, 'interactive els')}
  ${card(audit.failCount, 'fails')}
  ${card(audit.warnCount, 'warnings')}
</div>
<h2>WCAG checks</h2>
<div class="kchecks">${audit.checks.map(renderCheck).join('')}</div>
<h2>Realised Tab order</h2>
<p class="muted">The exact sequence focus moved through when pressing Tab from the top of the page.</p>
${orderTable}
<p class="muted" style="margin-top:24px"><a href="../index.html">← Back to keyboard summary</a> · <a href="../../index.html">axe (WCAG 2.2 AA) summary</a></p>`;

  return htmlDocument(`keyboard — ${audit.page.title}`, body, {
    extraCss: KBD_CSS,
    footer: 'Generated by playwright-a11y-suite · keyboard-navigation audit · WCAG 2.2 AA',
  });
}

/** Cross-page keyboard summary index. */
export function renderKeyboardIndex(summaries: KeyboardSummary[]): string {
  const sorted = [...summaries].sort(
    (a, b) => b.failCount - a.failCount || b.warnCount - a.warnCount,
  );
  const totals = sorted.reduce(
    (acc, s) => {
      acc.fails += s.failCount;
      acc.warns += s.warnCount;
      acc.stops += s.stopCount;
      return acc;
    },
    { fails: 0, warns: 0, stops: 0 },
  );

  const card = (n: number | string, l: string, color?: string) =>
    `<div class="card"><div class="n"${color ? ` style="color:${color}"` : ''}>${n}</div><div class="l">${l}</div></div>`;

  const rows = sorted
    .map(
      (s) => `<tr>
  <td><a href="${escapeHtml(s.reportFile)}">${escapeHtml(s.title)}</a><div class="muted">${escapeHtml(s.path)}</div></td>
  <td>${statusPill(s.status)}</td>
  <td>${s.stopCount}</td>
  <td>${s.expectedCount}</td>
  <td style="color:${s.failCount ? STATUS_COLOR.fail : '#9aa0a6'};font-weight:${s.failCount ? 700 : 400}">${s.failCount}</td>
  <td style="color:${s.warnCount ? STATUS_COLOR.warn : '#9aa0a6'};font-weight:${s.warnCount ? 700 : 400}">${s.warnCount}</td>
</tr>`,
    )
    .join('');

  const body = `
<h1>⌨ Keyboard-navigation audit</h1>
<div class="muted">${sorted.length} pages walked with the Tab key · ${escapeHtml(sorted[0]?.scannedAt ?? '')}</div>
<div class="cards">
  ${card(sorted.length, 'pages')}
  ${card(totals.stops, 'focus stops')}
  ${card(totals.fails, 'fails', totals.fails ? STATUS_COLOR.fail : undefined)}
  ${card(totals.warns, 'warnings', totals.warns ? STATUS_COLOR.warn : undefined)}
</div>
<table>
  <thead><tr><th>Page</th><th>Status</th><th>Focus stops</th><th>Interactive</th><th>Fails</th><th>Warnings</th></tr></thead>
  <tbody>${rows}</tbody>
</table>
<p class="muted" style="margin-top:24px"><a href="index.html">← axe (WCAG 2.2 AA) summary</a></p>`;

  return htmlDocument('Keyboard-navigation audit summary', body, {
    extraCss: KBD_CSS,
    footer: 'Generated by playwright-a11y-suite · keyboard-navigation audit · WCAG 2.2 AA',
  });
}
