import type { ResumeData } from '../parser/types';
import type { AtsPlatform } from '../shared/types';
import type { FieldKey } from './atsSelectors';

// A concrete value planned for a form field.
export interface PlannedFill {
  field: FieldKey;
  value: string;
}

// Map resume data to fillable fields. Fields with no source value are OMITTED
// (never fabricated) — the leave-blank invariant. See CLAUDE.md.
//
// Name composition is platform-dependent (the "name asymmetry" finding):
// Greenhouse splits the name into firstName/lastName inputs, while Lever and
// Workday use a single combined fullName input.
// TODO(goal.md): expand coverage (education/experience repeaters, etc.).
export function planFills(resume: ResumeData, platform: AtsPlatform): PlannedFill[] {
  const plans: PlannedFill[] = [];
  const c = resume.contact;

  if (platform === 'greenhouse') {
    const split = splitName(c.fullName);
    if (split !== null) {
      pushIfPresent(plans, 'firstName', split.firstName);
      pushIfPresent(plans, 'lastName', split.lastName);
    }
  } else {
    pushIfPresent(plans, 'fullName', c.fullName);
  }

  pushIfPresent(plans, 'email', c.email);
  pushIfPresent(plans, 'phone', c.phone);
  pushIfPresent(plans, 'location', c.location);
  pushIfPresent(plans, 'linkedinUrl', c.linkedinUrl);
  pushIfPresent(plans, 'githubUrl', c.githubUrl);
  pushIfPresent(plans, 'portfolioUrl', c.portfolioUrl);
  return plans;
}

// The single guard that enforces "skip when absent": null or blank -> no plan.
function pushIfPresent(plans: PlannedFill[], field: FieldKey, value: string | null): void {
  if (value !== null && value.trim() !== '') {
    plans.push({ field, value });
  }
}

// Splits a full name into first/last using the last whitespace-separated
// token as the last name. Returns null when the name is absent or has no
// whitespace — we never fabricate a split from ambiguous data.
function splitName(fullName: string | null): { firstName: string; lastName: string } | null {
  if (fullName === null) {
    return null;
  }
  const trimmed = fullName.trim();
  if (trimmed === '' || !/\s/.test(trimmed)) {
    return null;
  }
  const parts = trimmed.split(/\s+/);
  const lastName = parts[parts.length - 1] as string;
  const firstName = parts.slice(0, -1).join(' ');
  return { firstName, lastName };
}
