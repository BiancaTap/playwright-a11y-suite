import type { TargetPage } from './core/types.js';

/**
 * A curated spread of the-internet.herokuapp.com pages. Chosen for stable DOM
 * selectors (so fingerprints don't churn between runs) and for exercising a
 * range of axe rules: forms/labels, data tables, color contrast, image alt
 * text, headings, landmarks, and link naming.
 *
 * Pages with randomized DOM (e.g. /challenging_dom's canvas id) are excluded on
 * purpose — non-deterministic selectors would make the baseline flaky.
 */
export const TARGET_PAGES: TargetPage[] = [
  { name: 'home', path: '/', title: 'Home — example index' },
  { name: 'login', path: '/login', title: 'Form Authentication' },
  { name: 'tables', path: '/tables', title: 'Data Tables' },
  { name: 'checkboxes', path: '/checkboxes', title: 'Checkboxes' },
  { name: 'dropdown', path: '/dropdown', title: 'Dropdown List' },
  { name: 'inputs', path: '/inputs', title: 'Inputs' },
  { name: 'broken-images', path: '/broken_images', title: 'Broken Images' },
  { name: 'add-remove-elements', path: '/add_remove_elements/', title: 'Add/Remove Elements' },
  { name: 'forgot-password', path: '/forgot_password', title: 'Forgot Password' },
  { name: 'horizontal-slider', path: '/horizontal_slider', title: 'Horizontal Slider' },
  { name: 'floating-menu', path: '/floating_menu', title: 'Floating Menu' },
  { name: 'hovers', path: '/hovers', title: 'Hovers' },
];
