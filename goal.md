Phase 1: Resume Data Extraction & Autofill

# Epic Overview

Develop the core Chrome extension MVP to parse resume data and automatically fill SWE/SDE job application fields.

# User Stories

- As a user, I want the extension to extract valuable structured data (contact info, education, experience) from my resume.
- As a user, I want the extension to automatically map and fill the extracted data into standard SWE/SDE job application form fields on the active web page.
- As a user, I want the extension to explicitly skip and leave blank any application fields where the data cannot be found in my resume, allowing me to manually fill them without correcting erroneous data.

# Technical Implementation Notes

The core extension background scripts and content scripts will be developed in TypeScript. The initial focus should be on building a robust DOM element selector logic that can adapt to common Applicant Tracking Systems (ATS).