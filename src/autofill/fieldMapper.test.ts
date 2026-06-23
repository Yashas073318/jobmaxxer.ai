import { describe, expect, it } from 'vitest';
import { planFills } from './fieldMapper';
import type { ResumeData } from '../parser/types';

function buildResume(overrides: Partial<ResumeData['contact']> = {}): ResumeData {
  return {
    contact: {
      fullName: 'Jane Doe',
      email: 'jane.doe@example.com',
      phone: '(415) 555-0182',
      location: 'San Francisco, CA',
      linkedinUrl: 'https://linkedin.com/in/janedoe',
      githubUrl: 'https://github.com/janedoe',
      portfolioUrl: 'https://janedoe.dev',
      ...overrides,
    },
    education: [],
    experience: [],
  };
}

function emptyContactResume(overrides: Partial<ResumeData['contact']> = {}): ResumeData {
  return {
    contact: {
      fullName: null,
      email: null,
      phone: null,
      location: null,
      linkedinUrl: null,
      githubUrl: null,
      portfolioUrl: null,
      ...overrides,
    },
    education: [],
    experience: [],
  };
}

describe('planFills', () => {
  describe('non-greenhouse platforms (single fullName field)', () => {
    it('includes a fullName entry and omits firstName/lastName for lever', () => {
      const resume = buildResume();
      const plans = planFills(resume, 'lever');

      expect(plans).toContainEqual({ field: 'fullName', value: 'Jane Doe' });
      expect(plans.some((p) => p.field === 'firstName')).toBe(false);
      expect(plans.some((p) => p.field === 'lastName')).toBe(false);
    });
  });

  describe('greenhouse (split first/last name fields)', () => {
    it('splits fullName into firstName/lastName and omits fullName', () => {
      const resume = buildResume();
      const plans = planFills(resume, 'greenhouse');

      expect(plans).toContainEqual({ field: 'firstName', value: 'Jane' });
      expect(plans).toContainEqual({ field: 'lastName', value: 'Doe' });
      expect(plans.some((p) => p.field === 'fullName')).toBe(false);
    });

    it('produces no name-related entries when fullName is null', () => {
      const resume = emptyContactResume();
      const plans = planFills(resume, 'greenhouse');

      expect(plans.some((p) => p.field === 'firstName')).toBe(false);
      expect(plans.some((p) => p.field === 'lastName')).toBe(false);
      expect(plans.some((p) => p.field === 'fullName')).toBe(false);
    });

    it('does not attempt a split when fullName has no whitespace', () => {
      const resume = emptyContactResume({ fullName: 'OnlyOneWord' });
      const plans = planFills(resume, 'greenhouse');

      expect(plans.some((p) => p.field === 'firstName')).toBe(false);
      expect(plans.some((p) => p.field === 'lastName')).toBe(false);
      expect(plans.some((p) => p.field === 'fullName')).toBe(false);
    });
  });

  describe('blank/whitespace-only values are skipped, never blank-stringed', () => {
    it('omits entries for an empty-string email and a whitespace-only phone', () => {
      const resume = emptyContactResume({ email: '', phone: '   ' });
      const plans = planFills(resume, 'lever');

      expect(plans.some((p) => p.field === 'email')).toBe(false);
      expect(plans.some((p) => p.field === 'phone')).toBe(false);
      // The invariant under test: no entry should ever carry an empty value.
      expect(plans.every((p) => p.value.trim() !== '')).toBe(true);
    });
  });

  describe('sparse resume data', () => {
    it('produces exactly one entry when only email is populated', () => {
      const resume = emptyContactResume({ email: 'only@example.com' });
      const plans = planFills(resume, 'lever');

      expect(plans).toEqual([{ field: 'email', value: 'only@example.com' }]);
    });
  });
});
