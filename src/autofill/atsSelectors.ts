import type { AtsPlatform } from '../shared/types';

// Logical fields the autofiller knows how to fill.
export type FieldKey =
  | 'fullName'
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'phone'
  | 'location'
  | 'linkedinUrl'
  | 'githubUrl'
  | 'portfolioUrl';

// Ordered candidate selectors per field; first match wins.
export type SelectorMap = Partial<Record<FieldKey, string[]>>;

// Per-ATS selector maps. Built from verified field names (PRD §7).
// Strategy (see rules/chrome-extension/patterns.md): stable attributes
// (name/autocomplete/aria-label/type) first, then label-text association,
// then heuristic fallback. The label-text fallback itself lives in
// autofiller.ts and applies when a field has no entry here (or no match).
export const SELECTORS: Record<AtsPlatform, SelectorMap> = {
  // Greenhouse splits the name into first/last fields — no single fullName
  // input exists, so we intentionally omit 'fullName' here.
  greenhouse: {
    firstName: ['[name="job_application[first_name]"]'],
    lastName: ['[name="job_application[last_name]"]'],
    email: ['[name="email"]', 'input[autocomplete="email"]', 'input[type="email"]'],
    phone: ['[name="phone"]', 'input[autocomplete="tel"]', 'input[type="tel"]'],
    // linkedinUrl/portfolioUrl are Greenhouse "custom questions" — their
    // field names are positional/unstable per job posting, so there is no
    // reliable name-attribute selector. Left empty intentionally; resolved
    // via the label-text fallback in autofiller.ts (see findField).
    linkedinUrl: [],
    githubUrl: [
      '[name="urls[Github]"]',
      '[name="urls[Github ]"]',
      '[name="urls[GitHub]"]',
    ],
    portfolioUrl: [],
  },
  // Lever uses a single combined name field — no first/last split.
  lever: {
    fullName: ['[name="name"]'],
    email: ['[name="email"]', 'input[autocomplete="email"]', 'input[type="email"]'],
    phone: ['[name="phone"]', 'input[autocomplete="tel"]', 'input[type="tel"]'],
    linkedinUrl: ['[name="urls[LinkedIn]"]'],
    githubUrl: [
      '[name="urls[Github]"]',
      '[name="urls[Github ]"]',
      '[name="urls[GitHub]"]',
    ],
    portfolioUrl: ['[name="urls[Portfolio]"]'],
  },
  // Workday's data-automation-id values vary per tenant and aren't
  // documented per-field in our research, so we rely on standardized
  // autocomplete tokens (MDN-documented, cross-site stable) rather than
  // guessing tenant-specific attributes. Best-effort contact block only —
  // no multi-step wizard automation (D3 decision).
  workday: {
    fullName: ['input[autocomplete="name"]'],
    email: ['input[autocomplete="email"]', 'input[type="email"]'],
    phone: ['input[autocomplete="tel"]', 'input[type="tel"]'],
    location: ['input[autocomplete="street-address"]'],
  },
  // No per-platform selectors for 'unknown' — generic fallback is the
  // label-text/autocomplete resolution handled in autofiller.ts.
  unknown: {},
};

// Detect which ATS the current page is, by hostname first (cheap, reliable),
// falling back to a DOM signature as corroboration when hostname is
// ambiguous (e.g. a self-hosted or proxied ATS embed).
export function detectAts(): AtsPlatform {
  const hostname = window.location.hostname;

  if (hostname.includes('greenhouse.io')) {
    return 'greenhouse';
  }
  if (hostname.includes('lever.co')) {
    return 'lever';
  }
  if (hostname.includes('myworkdayjobs.com')) {
    return 'workday';
  }

  if (document.querySelector('form#application_form') !== null) {
    return 'greenhouse';
  }
  if (document.querySelector('[name^="urls["]') !== null) {
    return 'lever';
  }
  if (document.querySelector('[data-automation-id]') !== null) {
    return 'workday';
  }

  return 'unknown';
}
