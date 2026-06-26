import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderIndex } from './render.js';
import { renderKeyboardIndex } from './keyboard-render.js';
import type { KeyboardSummary, PageSummary } from '../core/types.js';

function readSummaries<T>(dataDir: string): T[] {
  if (!existsSync(dataDir)) return [];
  return readdirSync(dataDir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(join(dataDir, file), 'utf8')) as T);
}

/**
 * globalTeardown: stitch every page's machine summary into the cross-page index
 * reports — one for the axe audit, one for the keyboard audit. Runs after all
 * workers finish, so it sees the full set even under parallelism.
 */
export default async function buildIndex(): Promise<void> {
  const root = join('reports', 'a11y');

  const axe = readSummaries<PageSummary>(join(root, 'data'));
  if (axe.length > 0) {
    writeFileSync(join(root, 'index.html'), renderIndex(axe), 'utf8');
    process.stdout.write(
      `\n♿  Accessibility summary: reports/a11y/index.html (${axe.length} pages)\n`,
    );
  }

  const keyboard = readSummaries<KeyboardSummary>(join(root, 'keyboard', 'data'));
  if (keyboard.length > 0) {
    mkdirSync(join(root, 'keyboard'), { recursive: true });
    writeFileSync(join(root, 'keyboard', 'index.html'), renderKeyboardIndex(keyboard), 'utf8');
    process.stdout.write(
      `⌨   Keyboard summary:      reports/a11y/keyboard/index.html (${keyboard.length} pages)\n`,
    );
  }
  process.stdout.write('\n');
}
