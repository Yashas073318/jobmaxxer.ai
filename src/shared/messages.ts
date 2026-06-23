import type { ResumeData } from '../parser/types';

// Single typed message contract for all contexts. Discriminated union keyed on
// `type`. Treat every received message as untrusted: validate with isMessage
// before use (see rules/chrome-extension/patterns.md).

export type Message =
  | { type: 'AUTOFILL_ACTIVE_TAB' } // popup -> background
  | { type: 'GET_RESUME_DATA' } // content -> background
  | { type: 'RESUME_DATA'; data: ResumeData | null } // background -> content (response)
  | { type: 'AUTOFILL_RESULT'; filled: number; skipped: number }; // content -> popup

export function isMessage(value: unknown): value is Message {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const type = (value as { type?: unknown }).type;
  return (
    type === 'AUTOFILL_ACTIVE_TAB' ||
    type === 'GET_RESUME_DATA' ||
    type === 'RESUME_DATA' ||
    type === 'AUTOFILL_RESULT'
  );
}
