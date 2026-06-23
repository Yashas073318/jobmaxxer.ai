// Structured resume data. Every field is nullable: `null` means "not found in
// the resume" so downstream autofill can SKIP it (leave blank, never fabricate).

export interface ContactInfo {
  fullName: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
}

export interface Education {
  institution: string | null;
  degree: string | null;
  field: string | null;
  startDate: string | null;
  endDate: string | null;
  gpa: string | null;
}

export interface Experience {
  company: string | null;
  title: string | null;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
}

export interface ResumeData {
  contact: ContactInfo;
  education: Education[];
  experience: Experience[];
}
