// Cross-context shared types (used by background, content, and popup).

export type AtsPlatform = 'greenhouse' | 'lever' | 'workday' | 'unknown';

// Result of an autofill pass. `skipped` counts fields intentionally left blank
// (no source data or no confident DOM match) — this is a normal outcome.
export interface AutofillReport {
  filled: number;
  skipped: number;
}
