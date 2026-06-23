import type { ContactInfo, Education, Experience, ResumeData } from './types';

// Resume extraction. Pure regex/string heuristics — no network calls, no
// external NLP libraries. PII never leaves the device. Every field that
// cannot be confidently extracted is left `null` (leave blank, never
// fabricate) per the project's core invariant.

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

// Matches NA/international phone numbers, e.g. "(555) 123-4567",
// "+1 555-123-4567", "555.123.4567", "+44 20 7946 0958".
const PHONE_REGEX =
  /(\+\d{1,3}[ .-]?)?(\(\d{2,4}\)[ .-]?|\d{2,4}[ .-])?\d{3,4}[ .-]?\d{3,4}(?:[ .-]?\d{2,4})?/;

const URL_REGEX = /\bhttps?:\/\/[^\s,;]+|\b(?:www\.)?(?:linkedin|github)\.com\/[^\s,;]+/gi;
// Non-global twin of URL_REGEX for repeated .test() calls (e.g. once per
// candidate line). A global regex's .test() mutates lastIndex across calls
// on the same instance, which would silently skip matches on later calls —
// String.prototype.match() is unaffected since it resets lastIndex itself,
// but .test() is not, so this exists specifically for that call pattern.
const URL_TEST_REGEX = /\bhttps?:\/\/[^\s,;]+|\b(?:www\.)?(?:linkedin|github)\.com\/[^\s,;]+/i;

const DATE_RANGE_REGEX =
  /((?:[A-Za-z]{3,9}\.?\s+)?\d{4})\s*[-–—to]+\s*((?:[A-Za-z]{3,9}\.?\s+)?\d{4}|present|current)/i;

const GPA_REGEX = /GPA[:\s]*([0-4]\.\d{1,2})/i;

const DEGREE_KEYWORDS_REGEX =
  /\b(Bachelor(?:'s)?(?: of [A-Za-z]+)?|Master(?:'s)?(?: of [A-Za-z]+)?|Associate(?:'s)?(?: of [A-Za-z]+)?|Ph\.?D\.?|B\.?S\.?|B\.?A\.?|M\.?S\.?|M\.?A\.?|M\.?B\.?A\.?|MBA)\b/i;

const FIELD_AFTER_DEGREE_REGEX = /\b(?:in|of)\s+([A-Za-z][A-Za-z &,/-]{2,60})/i;

const TITLE_KEYWORDS_REGEX =
  /\b(Engineer|Developer|Intern|Manager|Analyst|Designer|Scientist|Consultant|Architect|Director|Lead|Specialist|Coordinator)\b/i;

const INSTITUTION_KEYWORDS_REGEX = /\b(University|College|Institute|School|Academy)\b/i;

const EXPERIENCE_HEADING_REGEX = /^\s*(experience|work history|employment)\s*:?\s*$/i;
const EDUCATION_HEADING_REGEX = /^\s*(education)\s*:?\s*$/i;
// Generic section heading guard: short, title-like line, no trailing punctuation
// other than a colon, used to detect where a section ends.
const GENERIC_HEADING_REGEX = /^\s*[A-Za-z][A-Za-z &/]{1,40}:?\s*$/;

interface Section {
  readonly heading: string;
  readonly body: string;
}

export function parseResume(rawText: string): ResumeData {
  const contact = extractContact(rawText);
  const sections = splitIntoSections(rawText);

  const educationSection = sections.find((section) =>
    EDUCATION_HEADING_REGEX.test(section.heading),
  );
  const experienceSection = sections.find((section) =>
    EXPERIENCE_HEADING_REGEX.test(section.heading),
  );

  return {
    contact,
    education: educationSection ? parseEducationEntries(educationSection.body) : [],
    experience: experienceSection ? parseExperienceEntries(experienceSection.body) : [],
  };
}

export function emptyResumeData(): ResumeData {
  return {
    contact: {
      fullName: null,
      email: null,
      phone: null,
      location: null,
      linkedinUrl: null,
      githubUrl: null,
      portfolioUrl: null,
    },
    education: [],
    experience: [],
  };
}

// ---------------------------------------------------------------------------
// Contact extraction
// ---------------------------------------------------------------------------

function extractContact(rawText: string): ContactInfo {
  const email = extractEmail(rawText);
  const phone = extractPhone(rawText);
  const links = extractLinks(rawText);
  const fullName = extractName(rawText, email, phone);
  const location = extractLocation(rawText);

  return {
    fullName,
    email,
    phone,
    location,
    linkedinUrl: links.linkedinUrl,
    githubUrl: links.githubUrl,
    portfolioUrl: links.portfolioUrl,
  };
}

function extractEmail(rawText: string): string | null {
  const match = rawText.match(EMAIL_REGEX);
  return match ? match[0] : null;
}

function extractPhone(rawText: string): string | null {
  const match = rawText.match(PHONE_REGEX);
  if (!match) {
    return null;
  }
  const digits = match[0].replace(/\D/g, '');
  // Require a plausible phone-length digit count to avoid matching stray
  // numbers (e.g. years, GPAs) that happen to fit the loose pattern.
  if (digits.length < 7 || digits.length > 15) {
    return null;
  }
  return normalizePhone(match[0]);
}

function normalizePhone(raw: string): string {
  const hasLeadingPlus = raw.trim().startsWith('+');
  const digits = raw.replace(/\D/g, '');
  if (hasLeadingPlus) {
    return `+${digits}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return digits;
}

interface ExtractedLinks {
  readonly linkedinUrl: string | null;
  readonly githubUrl: string | null;
  readonly portfolioUrl: string | null;
}

function extractLinks(rawText: string): ExtractedLinks {
  const matches = rawText.match(URL_REGEX) ?? [];

  let linkedinUrl: string | null = null;
  let githubUrl: string | null = null;
  let portfolioUrl: string | null = null;

  for (const rawMatch of matches) {
    const url = rawMatch.trim().replace(/[.,;)]+$/, '');
    const host = extractHost(url);
    if (host === null) {
      continue;
    }
    if (host.includes('linkedin.com')) {
      if (linkedinUrl === null) {
        linkedinUrl = url;
      }
    } else if (host.includes('github.com')) {
      if (githubUrl === null) {
        githubUrl = url;
      }
    } else if (portfolioUrl === null) {
      portfolioUrl = url;
    }
  }

  return { linkedinUrl, githubUrl, portfolioUrl };
}

function extractHost(url: string): string | null {
  const withProtocol = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  try {
    return new URL(withProtocol).host.toLowerCase();
  } catch {
    return null;
  }
}

function extractName(
  rawText: string,
  email: string | null,
  phone: string | null,
): string | null {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  // Only consider the first handful of lines — the name lives at the top.
  const candidateLines = lines.slice(0, 6);

  for (const line of candidateLines) {
    if (isLikelyName(line, email, phone)) {
      return line;
    }
  }
  return null;
}

function isLikelyName(line: string, email: string | null, phone: string | null): boolean {
  if (URL_TEST_REGEX.test(line)) {
    return false;
  }
  if (EMAIL_REGEX.test(line)) {
    return false;
  }
  if (email !== null && line.includes(email)) {
    return false;
  }
  if (phone !== null && line.replace(/\D/g, '').includes(phone.replace(/\D/g, '').slice(0, 7))) {
    return false;
  }
  if (/\d/.test(line)) {
    return false;
  }

  const words = line.split(/\s+/).filter((word) => word.length > 0);
  if (words.length < 2 || words.length > 4) {
    return false;
  }

  return words.every((word) => isTitleCaseWord(word));
}

function isTitleCaseWord(word: string): boolean {
  // Allow hyphenated/apostrophe'd name parts (e.g. "O'Brien", "Smith-Jones").
  return /^[A-Z][a-zA-Z'-]*\.?$/.test(word);
}

function extractLocation(rawText: string): string | null {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const candidateLines = lines.slice(0, 8);
  const locationRegex = /\b([A-Z][a-zA-Z.]+(?:\s[A-Z][a-zA-Z.]+)*),\s*([A-Z]{2}|[A-Z][a-zA-Z]+)\b/;

  for (const line of candidateLines) {
    const match = line.match(locationRegex);
    if (match) {
      return `${match[1]}, ${match[2]}`;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Section segmentation
// ---------------------------------------------------------------------------

function splitIntoSections(rawText: string): Section[] {
  const lines = rawText.split(/\r?\n/);
  const headingIndices: Array<{ index: number; heading: string }> = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (isSectionHeading(line)) {
      headingIndices.push({ index: i, heading: line.trim() });
    }
  }

  const sections: Section[] = [];
  for (let i = 0; i < headingIndices.length; i++) {
    const current = headingIndices[i];
    if (current === undefined) {
      continue;
    }
    const next = headingIndices[i + 1];
    const start = current.index + 1;
    const end = next !== undefined ? next.index : lines.length;
    const body = lines.slice(start, end).join('\n').trim();
    sections.push({ heading: current.heading, body });
  }

  return sections;
}

function isSectionHeading(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length === 0) {
    return false;
  }
  if (EXPERIENCE_HEADING_REGEX.test(trimmed) || EDUCATION_HEADING_REGEX.test(trimmed)) {
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Education parsing
// ---------------------------------------------------------------------------

function parseEducationEntries(sectionBody: string): Education[] {
  if (sectionBody.length === 0) {
    return [];
  }

  const blocks = splitIntoEntryBlocks(sectionBody);
  return blocks.map(parseEducationBlock).filter((entry): entry is Education => entry !== null);
}

function parseEducationBlock(block: string): Education | null {
  const lines = block
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) {
    return null;
  }

  const institution = findInstitutionLine(lines);
  const degree = findDegree(block);
  const field = findField(block);
  const { startDate, endDate } = findDateRange(block);
  const gpa = findGpa(block);

  return { institution, degree, field, startDate, endDate, gpa };
}

function findInstitutionLine(lines: readonly string[]): string | null {
  const withKeyword = lines.find((line) => INSTITUTION_KEYWORDS_REGEX.test(line));
  if (withKeyword !== undefined) {
    return withKeyword;
  }
  return lines[0] ?? null;
}

function findDegree(block: string): string | null {
  const match = block.match(DEGREE_KEYWORDS_REGEX);
  return match ? match[0] : null;
}

function findField(block: string): string | null {
  const degreeMatch = block.match(DEGREE_KEYWORDS_REGEX);
  if (degreeMatch === null || degreeMatch.index === undefined) {
    return null;
  }
  const remainder = block.slice(degreeMatch.index + degreeMatch[0].length);
  const fieldMatch = remainder.match(FIELD_AFTER_DEGREE_REGEX);
  if (fieldMatch === null) {
    return null;
  }
  return fieldMatch[1].trim().replace(/[.,;]+$/, '');
}

function findGpa(block: string): string | null {
  const match = block.match(GPA_REGEX);
  return match ? match[1] : null;
}

// Open-ended ranges ("2021 - Present") map endDate to "Present" rather than
// null: "Present" is itself a confidently-extracted value, not an absence of
// data, and downstream autofill/UI can choose to render it as "current".
function findDateRange(block: string): { startDate: string | null; endDate: string | null } {
  const match = block.match(DATE_RANGE_REGEX);
  if (match === null) {
    return { startDate: null, endDate: null };
  }
  const start = match[1].trim();
  const endRaw = match[2].trim();
  const end = /present|current/i.test(endRaw) ? 'Present' : endRaw;
  return { startDate: start, endDate: end };
}

// ---------------------------------------------------------------------------
// Experience parsing
// ---------------------------------------------------------------------------

function parseExperienceEntries(sectionBody: string): Experience[] {
  if (sectionBody.length === 0) {
    return [];
  }

  const blocks = splitIntoEntryBlocks(sectionBody);
  return blocks.map(parseExperienceBlock).filter((entry): entry is Experience => entry !== null);
}

function parseExperienceBlock(block: string): Experience | null {
  const lines = block
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) {
    return null;
  }

  const { startDate, endDate } = findDateRange(block);
  const titleLine = lines.find((line) => TITLE_KEYWORDS_REGEX.test(line)) ?? null;
  const companyLine = findCompanyLine(lines, titleLine);
  const description = findDescription(lines, titleLine, companyLine);

  return {
    company: companyLine,
    title: titleLine,
    startDate,
    endDate,
    description,
  };
}

function findCompanyLine(lines: readonly string[], titleLine: string | null): string | null {
  const candidate = lines.find((line) => line !== titleLine && !DATE_RANGE_REGEX.test(line));
  return candidate ?? null;
}

function findDescription(
  lines: readonly string[],
  titleLine: string | null,
  companyLine: string | null,
): string | null {
  const remaining = lines.filter(
    (line) => line !== titleLine && line !== companyLine && !isDateOnlyLine(line),
  );
  if (remaining.length === 0) {
    return null;
  }
  return remaining.join('\n').trim() || null;
}

function isDateOnlyLine(line: string): boolean {
  const match = line.match(DATE_RANGE_REGEX);
  return match !== null && match[0].length >= line.length * 0.6;
}

// Splits a section body into entry blocks. Entries are commonly separated by
// blank lines; if there are none, fall back to splitting on lines that look
// like a new heading (a short title-like line preceding a date range), which
// approximates one-entry-per-line resumes.
function splitIntoEntryBlocks(sectionBody: string): string[] {
  const blankSeparated = sectionBody
    .split(/\r?\n\s*\r?\n/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  if (blankSeparated.length > 1) {
    return blankSeparated;
  }

  // No blank-line separation found — try splitting before lines that look
  // like a new entry start (institution/company line containing a date
  // range or a generic heading-like line that isn't a bullet).
  const lines = sectionBody.split(/\r?\n/);
  const blocks: string[] = [];
  let current: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const looksLikeNewEntry =
      current.length > 0 &&
      !trimmed.startsWith('-') &&
      !trimmed.startsWith('•') &&
      GENERIC_HEADING_REGEX.test(trimmed) === false &&
      DATE_RANGE_REGEX.test(trimmed) &&
      !DATE_RANGE_REGEX.test(current[current.length - 1] ?? '');

    if (looksLikeNewEntry) {
      blocks.push(current.join('\n').trim());
      current = [line];
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) {
    const joined = current.join('\n').trim();
    if (joined.length > 0) {
      blocks.push(joined);
    }
  }

  return blocks.length > 0 ? blocks : [sectionBody];
}
