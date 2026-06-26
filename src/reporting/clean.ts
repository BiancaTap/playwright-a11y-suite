import { rmSync } from 'node:fs';
import { join } from 'node:path';

/**
 * globalSetup: clear the previous run's per-page artifacts so the index only
 * ever reflects the current run (stale pages, e.g. ones removed from the target
 * list, don't linger).
 */
export default async function clean(): Promise<void> {
  rmSync(join('reports', 'a11y', 'data'), { recursive: true, force: true });
  rmSync(join('reports', 'a11y', 'pages'), { recursive: true, force: true });
  rmSync(join('reports', 'a11y', 'keyboard'), { recursive: true, force: true });
}
