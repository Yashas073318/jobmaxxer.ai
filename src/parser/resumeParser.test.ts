import { describe, expect, it } from 'vitest';
import { emptyResumeData, parseResume } from './resumeParser';

describe('parseResume', () => {
  describe('a realistic multi-section resume', () => {
    const resumeText = `Jane Doe
San Francisco, CA
jane.doe@example.com
(415) 555-0182
https://linkedin.com/in/janedoe
https://github.com/janedoe

EDUCATION
University of Springfield, Bachelor of Science in Computer Science, 2017 - 2021, GPA: 3.85

EXPERIENCE
Software Engineer at Acme Corp, 2021 - Present
Built and maintained backend services for the payments team.

Software Engineering Intern at Initech, 2020 - 2020
Wrote internal tooling for the data platform team.`;

    const result = parseResume(resumeText);

    it('extracts exact contact fields', () => {
      expect(result.contact.fullName).toBe('Jane Doe');
      expect(result.contact.email).toBe('jane.doe@example.com');
      expect(result.contact.phone).toBe('(415) 555-0182');
      expect(result.contact.location).toBe('San Francisco, CA');
      expect(result.contact.linkedinUrl).toBe('https://linkedin.com/in/janedoe');
      expect(result.contact.githubUrl).toBe('https://github.com/janedoe');
      expect(result.contact.portfolioUrl).toBeNull();
    });

    it('extracts exactly one education entry with expected fields', () => {
      expect(result.education).toHaveLength(1);
      const education = result.education[0];
      expect(education).toBeDefined();
      expect(education?.institution).toBe(
        'University of Springfield, Bachelor of Science in Computer Science, 2017 - 2021, GPA: 3.85',
      );
      expect(education?.degree).toBe('Bachelor of Science');
      expect(education?.field).toBe('Computer Science');
      expect(education?.startDate).toBe('2017');
      expect(education?.endDate).toBe('2021');
      expect(education?.gpa).toBe('3.85');
    });

    it('extracts exactly two experience entries with expected fields', () => {
      expect(result.experience).toHaveLength(2);

      const first = result.experience[0];
      expect(first).toBeDefined();
      expect(first?.title).toBe('Software Engineer at Acme Corp, 2021 - Present');
      expect(first?.company).toBe(
        'Built and maintained backend services for the payments team.',
      );
      expect(first?.startDate).toBe('2021');
      expect(first?.endDate).toBe('Present');
      expect(first?.description).toBeNull();

      const second = result.experience[1];
      expect(second).toBeDefined();
      expect(second?.title).toBe('Software Engineering Intern at Initech, 2020 - 2020');
      expect(second?.company).toBe('Wrote internal tooling for the data platform team.');
      expect(second?.startDate).toBe('2020');
      expect(second?.endDate).toBe('2020');
      expect(second?.description).toBeNull();
    });
  });

  describe('a resume with no education and no experience sections', () => {
    const resumeText = `John Smith
Austin, TX
john.smith@example.com
+1 512-555-0143`;

    const result = parseResume(resumeText);

    it('returns empty arrays for education and experience', () => {
      expect(result.education).toEqual([]);
      expect(result.experience).toEqual([]);
    });

    it('still extracts the present contact fields correctly', () => {
      expect(result.contact.fullName).toBe('John Smith');
      expect(result.contact.email).toBe('john.smith@example.com');
      expect(result.contact.phone).toBe('+15125550143');
      expect(result.contact.location).toBe('Austin, TX');
    });
  });

  describe('a resume with no parseable contact info', () => {
    const resumeText = `the quick brown fox jumps over the lazy dog
nothing here looks like a name email or phone number
just plain prose with no structure at all
more rambling text without any contact-shaped tokens`;

    const result = parseResume(resumeText);

    it('leaves every contact field null rather than fabricating a value', () => {
      expect(result.contact.fullName).toBeNull();
      expect(result.contact.email).toBeNull();
      expect(result.contact.phone).toBeNull();
      expect(result.contact.location).toBeNull();
      expect(result.contact.linkedinUrl).toBeNull();
      expect(result.contact.githubUrl).toBeNull();
      expect(result.contact.portfolioUrl).toBeNull();
    });

    it('leaves education and experience empty', () => {
      expect(result.education).toEqual([]);
      expect(result.experience).toEqual([]);
    });
  });

  describe('per-field absence isolation', () => {
    it('extracts phone but leaves email null when no email is present', () => {
      const resumeText = `Contact me at (555) 123-4567 for more information.`;
      const result = parseResume(resumeText);
      expect(result.contact.phone).toBe('(555) 123-4567');
      expect(result.contact.email).toBeNull();
    });

    it('extracts email but leaves phone null when no phone is present', () => {
      const resumeText = `Reach out via contact@example.com for details.`;
      const result = parseResume(resumeText);
      expect(result.contact.email).toBe('contact@example.com');
      expect(result.contact.phone).toBeNull();
    });

    it('leaves linkedinUrl and githubUrl null when no URLs are present', () => {
      const resumeText = `Alice Johnson\nalice.johnson@example.com`;
      const result = parseResume(resumeText);
      expect(result.contact.linkedinUrl).toBeNull();
      expect(result.contact.githubUrl).toBeNull();
      expect(result.contact.portfolioUrl).toBeNull();
    });

    it('leaves location null when no city/state-shaped line is present', () => {
      const resumeText = `Bob Lee\nbob.lee@example.com`;
      const result = parseResume(resumeText);
      expect(result.contact.location).toBeNull();
    });
  });
});

describe('emptyResumeData', () => {
  it('returns all-null contact fields and empty arrays', () => {
    const empty = emptyResumeData();

    expect(empty.contact).toEqual({
      fullName: null,
      email: null,
      phone: null,
      location: null,
      linkedinUrl: null,
      githubUrl: null,
      portfolioUrl: null,
    });
    expect(empty.education).toEqual([]);
    expect(empty.experience).toEqual([]);
  });
});
