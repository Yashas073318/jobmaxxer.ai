import type { AtsPlatform, AutofillReport } from '../shared/types';
import { SELECTORS, type FieldKey, type SelectorMap } from './atsSelectors';
import type { PlannedFill } from './fieldMapper';

// Synonym sets used to resolve a field via its associated <label> text, for
// cases where no stable attribute selector exists (e.g. Greenhouse custom
// questions) or the platform is unknown. Matching is case-insensitive on the
// trimmed label text.
const LABEL_SYNONYMS: Partial<Record<FieldKey, readonly string[]>> = {
  linkedinUrl: ['linkedin'],
  githubUrl: ['github'],
  portfolioUrl: ['portfolio', 'website', 'personal site'],
  fullName: ['full name', 'name'],
  firstName: ['first name'],
  lastName: ['last name'],
  email: ['email'],
  phone: ['phone', 'phone number'],
  location: ['location', 'city'],
};

// Apply planned fills to the page DOM. Any field whose element can't be
// confidently located is SKIPPED (skip, don't guess), counted in the report.
export function applyFills(plans: PlannedFill[], platform: AtsPlatform): AutofillReport {
  const selectors: SelectorMap = SELECTORS[platform];
  let filled = 0;
  let skipped = 0;
  for (const plan of plans) {
    const el = findField(selectors, plan.field);
    if (el === null) {
      skipped += 1;
      continue;
    }
    setFieldValue(el, plan.value);
    filled += 1;
  }
  return { filled, skipped };
}

// Resolve a field's input element: per-ATS selectors first, falling back to
// label-text association when no selector matches (or none are defined).
function findField(selectors: SelectorMap, field: FieldKey): HTMLInputElement | null {
  const candidates = selectors[field] ?? [];
  for (const selector of candidates) {
    const el = document.querySelector<HTMLInputElement>(selector);
    if (el !== null) {
      return el;
    }
  }
  return resolveByLabel(field);
}

// Finds an input via a <label> whose text matches one of the field's
// synonyms, resolving the association through `for`/id first, then by
// looking for an input nested inside the label.
function resolveByLabel(field: FieldKey): HTMLInputElement | null {
  const synonyms = LABEL_SYNONYMS[field];
  if (synonyms === undefined) {
    return null;
  }

  const labels = document.querySelectorAll('label');
  for (const label of labels) {
    const text = (label.textContent ?? '').trim().toLowerCase();
    if (text === '') {
      continue;
    }
    const matches = synonyms.some((synonym) => text.includes(synonym));
    if (!matches) {
      continue;
    }

    const forId = label.htmlFor;
    if (forId !== '') {
      const byId = document.getElementById(forId);
      if (byId instanceof HTMLInputElement) {
        return byId;
      }
    }

    const nested = label.querySelector('input');
    if (nested instanceof HTMLInputElement) {
      return nested;
    }
  }

  return null;
}

// Sets the value via the native property setter (bypassing any React-style
// value-tracker that shadows the instance property) so framework-controlled
// inputs (e.g. Workday) register the change, then dispatches input/change
// events for listeners. Falls back to a plain assignment if the native
// setter is ever unavailable, so the value is always actually written before
// the caller counts the field as filled.
function setFieldValue(el: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (setter !== undefined) {
    setter.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
