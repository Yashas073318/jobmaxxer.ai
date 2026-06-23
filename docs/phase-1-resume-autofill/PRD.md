# PRD — Phase 1: Resume Data Extraction & Autofill

> **Product:** jobhunter — a TypeScript Manifest V3 Chrome extension
> **Phase:** 1 (MVP) · **Author:** builder bravo (Deep Research Agent) · **Date:** 2026-06-23
> **Status:** Draft for build · **Source of truth for scope:** [`goal.md`](../../goal.md)
> **Companion docs:** [ARCHITECTURE.md](./ARCHITECTURE.md) · [REFERENCES.md](./REFERENCES.md)

---

## 1. Summary

jobhunter is a browser extension that reads a user's resume **once**, extracts structured data
(contact, education, experience), and **autofills SWE/SDE job-application forms** on common Applicant
Tracking Systems (ATS) — Greenhouse, Lever, and (best-effort) Workday.

The defining product constraint is **leave blank, never fabricate**: when a value cannot be found in
the resume, or no field can be confidently matched, the field is left untouched. The extension trades
recall for trust — a half-filled form the user trusts beats a fully-filled form they must audit.

All resume PII is parsed and stored **locally** (`chrome.storage.local`); nothing leaves the device.

---

## 2. Problem & Background

Applying to engineering roles is high-volume, low-variance data entry. A candidate re-types the same
name, email, phone, links, school, and last few jobs into dozens of near-identical forms. Workday
applications alone are widely reported to take **15–20 minutes each**, mostly on fields that never change.

Existing autofill tools fall into two failure modes:
1. **Hardcoded selectors** that break the moment an ATS renames a field (see the real
   `urls[Github]` / `urls[Github ]` / `urls[GitHub]` fallback chain in [REFERENCES.md §6](./REFERENCES.md#6-real-ats-selectors-greenhouse--lever)).
2. **Aggressive guessing** that fills wrong values, forcing the user to re-audit every field — which is
   slower than typing from scratch.

Phase 1 targets the intersection: **resilient field resolution** + a **strict skip-don't-guess policy**.

---

## 3. Goals & Non-Goals

### 3.1 Goals (Phase 1)
- **G1** — Extract structured `ResumeData` (contact, education, experience) from an uploaded resume.
- **G2** — Detect the ATS on the active page and map extracted data onto its application fields.
- **G3** — Apply values resiliently across plain-HTML *and* framework-controlled (React) inputs.
- **G4** — Explicitly skip any field that cannot be confidently matched or sourced; never fabricate.
- **G5** — Keep all PII local; request the minimum permissions; ship within the default MV3 CSP.

### 3.2 Non-Goals (explicitly out of Phase 1)
- **N1** — No remote/LLM resume parsing in the default path (reserved for an opt-in Phase 2 behind consent).
- **N2** — No multi-step Workday wizard automation (page-to-page navigation, "Save & Continue" loops).
- **N3** — No file-upload automation (attaching the resume PDF to the form's file input).
- **N4** — No account system, cloud sync, analytics, or job tracking/CRM.
- **N5** — No cover-letter generation or free-text answer generation.
- **N6** — No support for ATSs beyond Greenhouse, Lever, Workday (others are a "generic heuristic" fallback only).

---

## 4. Personas & User Stories

**Primary persona — "Sam, the active SWE applicant."** Mid-level software engineer applying to 5–15 roles
a week. Comfortable with Chrome extensions. Values speed but is *burned by tools that enter wrong data*.
Will abandon any tool that requires more correction than manual entry.

The three canonical stories from [`goal.md`](../../goal.md), expanded with acceptance criteria:

### US-1 — Extract structured data from resume
> *As a user, I want the extension to extract valuable structured data (contact info, education,
> experience) from my resume.*

**Acceptance criteria**
- **AC-1.1** User can upload a resume (`.pdf`, `.docx`, `.txt`) from the popup.
- **AC-1.2** Extraction produces a `ResumeData` object; **every field is optional** (absence is first-class).
- **AC-1.3** Contact extraction targets: full name → first/last, email, phone, location, and links
  (LinkedIn, GitHub, portfolio, personal site).
- **AC-1.4** Education and experience are extracted as ordered lists of entries (most recent first).
- **AC-1.5** Parsing runs locally; no network request is made with resume content.
- **AC-1.6** A field the parser cannot find is **omitted**, not guessed or defaulted to empty-string sentinels.

### US-2 — Map and fill application fields
> *As a user, I want the extension to automatically map and fill the extracted data into standard
> SWE/SDE job application form fields on the active web page.*

**Acceptance criteria**
- **AC-2.1** On a supported ATS page, clicking "Autofill" populates matched fields.
- **AC-2.2** Field resolution uses layered strategies (per-ATS map → `autocomplete` token → `name`/`id`/`type`
  heuristics → label-text association), not a single brittle CSS path.
- **AC-2.3** Values are applied so that **React-controlled inputs register the change** (native value
  setter + dispatched `input`/`change` events), not just on plain `<input>`s.
- **AC-2.4** Filled fields are visually indicated (e.g., subtle highlight) so the user can review at a glance.
- **AC-2.5** The popup reports a summary: *N filled, M skipped, of T detected fields*.

### US-3 — Skip rather than corrupt
> *As a user, I want the extension to explicitly skip and leave blank any application fields where the
> data cannot be found in my resume, allowing me to manually fill them without correcting erroneous data.*

**Acceptance criteria**
- **AC-3.1** A field with no confidently-matched source value is left **untouched** (not blanked, not zeroed).
- **AC-3.2** A DOM field that cannot be resolved above the confidence threshold is skipped and logged
  (count only — never the value).
- **AC-3.3** Skipping is treated as a normal outcome, not an error; the run still reports success.
- **AC-3.4** The user can distinguish *"we had the data but no field"* from *"there was a field but no data"*
  in the summary.

---

## 5. Scope

### 5.1 In scope (Phase 1 MVP)
| Area | Included |
|------|----------|
| Resume formats | `.pdf` (primary), `.docx`, `.txt` |
| Extraction | Heuristic/rule-based, fully client-side (regex + structural heuristics) |
| Data domains | Contact, links, education, experience |
| ATS targets | **Greenhouse** & **Lever** (confident), **Workday** (best-effort), generic heuristic fallback |
| Field application | Plain + React-controlled inputs, `<select>`, `<textarea>` |
| UI | Popup: upload resume, trigger autofill, show summary |
| Storage | `chrome.storage.local` only |

### 5.2 Out of scope
Everything in §3.2 (Non-Goals), plus: multi-resume profiles, per-company answer memory, demographic/EEO
auto-answers (the user fills those manually — they are skip-by-default), and i18n of resume parsing.

---

## 6. Functional Requirements

### FR-1 — Resume ingestion
- **FR-1.1** The popup accepts a file via `<input type="file">`; the file never leaves the device.
- **FR-1.2** PDF text is extracted with **PDF.js** (`getDocument` → per-page `getTextContent`), DOCX via a
  client-side parser (e.g., `mammoth`), TXT read directly. (See [REFERENCES.md §3](./REFERENCES.md#3-pdfjs-client-side-text-extraction).)
- **FR-1.3** Because pdf.js needs DOM/Worker APIs that the **service worker lacks**, parsing runs in a
  DOM-bearing context (popup for MVP; offscreen document as the resilient upgrade — see
  [ARCHITECTURE.md §3](./ARCHITECTURE.md#3-where-parsing-runs-and-why) and [REFERENCES.md §4](./REFERENCES.md#4-offscreen-documents-mv3)).
- **FR-1.4** On success, the resulting `ResumeData` (plain JSON) is persisted to `chrome.storage.local`.

### FR-2 — Structured extraction
- **FR-2.1** Contact heuristics:
  - **Email** — RFC-ish regex, first match near the top of the document.
  - **Phone** — international/NA phone regex, normalized.
  - **Links** — URL regex classified by host (`linkedin.com`, `github.com`, else portfolio/website).
  - **Name** — top-of-document line heuristic (non-link, non-email, title-case), split into first/last.
- **FR-2.2** Section segmentation by heading keywords (`experience|work history`, `education`, `skills`,
  `projects`) to bound education/experience parsing.
- **FR-2.3** Each `EducationEntry` / `ExperienceEntry` captures what is confidently parseable (institution/
  company, title/degree, dates, location) and **omits the rest**.
- **FR-2.4** Every extracted field carries an internal confidence; low-confidence fields are dropped per US-1/US-3.

### FR-3 — ATS detection
- **FR-3.1** Detect platform from hostname signatures **and** DOM signatures:
  - Greenhouse: `boards.greenhouse.io`, `job-boards.greenhouse.io`, `form#application_form`, `name="job_application[...]"`.
  - Lever: `jobs.lever.co`, `form` with `name`/`urls[...]` fields.
  - Workday: `*.myworkdayjobs.com`, elements bearing `data-automation-id`.
- **FR-3.2** Detection result selects the per-ATS selector map; unknown hosts use the generic heuristic resolver.

### FR-4 — Resilient field resolution (the "robust DOM selector logic" from goal.md)
For each **canonical field**, resolve the target element through ordered strategies, each yielding a
confidence score; pick the highest; **skip if below threshold**:
1. **Per-ATS known selector** (e.g. `name="job_application[first_name]"`).
2. **`autocomplete` attribute token** (e.g. `autocomplete="given-name"` — standardized field purpose,
   see [REFERENCES.md §5](./REFERENCES.md#5-the-autocomplete-attribute-standard-field-purpose)).
3. **Attribute heuristics** on `name` / `id` / `type` / `placeholder` (regex, normalized).
4. **Label-text association** — `label[for]`, wrapping `<label>`, `aria-labelledby`, `aria-label`, then
   nearest-preceding-text proximity, fuzzy-matched to the field's synonym set.
- **FR-4.1** Maintain a **canonical field → synonyms** dictionary (e.g. `firstName` ⇐ {first name, given
  name, forename, fname}).
- **FR-4.2** Confidence threshold is a single tunable constant; below it ⇒ skip (US-3).
- **FR-4.3** Resolution never throws on a missing field; absence returns "skip", not error.

### FR-5 — Value application
- **FR-5.1** Text/`textarea`: set value via the **native setter** then dispatch `input` **and** `change`
  events (bubbling) so React/Workday register the change. (See [REFERENCES.md §7](./REFERENCES.md#7-writing-to-react-controlled-inputs).)
- **FR-5.2** `<select>`: match option by value or visible text (case/whitespace-insensitive); dispatch `change`.
- **FR-5.3** Never write `innerHTML` from resume data; only `.value` / `textContent` via typed DOM APIs.
- **FR-5.4** Demographic/EEO and free-text "why do you want to work here" fields are **skip-by-default** in
  Phase 1.

### FR-6 — Dynamic-content resilience
- **FR-6.1** A `MutationObserver` re-scans for fields added after initial render (multi-step ATS forms,
  React hydration) so late-rendered fields can still be filled on a subsequent run.
- **FR-6.2** Repeated autofill runs are **idempotent** — re-running does not corrupt already-filled fields.

### FR-7 — Review & feedback UI
- **FR-7.1** Popup shows resume status (parsed/not), a one-click "Autofill this page" action, and the
  post-run summary (`filled / skipped / total`).
- **FR-7.2** Filled fields are visually highlighted in-page; the highlight clears on user edit (a clear
  "this came from your resume — verify me" affordance).

---

## 7. Canonical Field Set & ATS Mapping

The canonical fields the MVP targets, mapped to **real** ATS field names (verified from a working
open-source extension — [REFERENCES.md §6](./REFERENCES.md#6-real-ats-selectors-greenhouse--lever)):

| Canonical field | Greenhouse (`form#application_form`) | Lever (`forms[0]`) | Generic resolver hint |
|-----------------|--------------------------------------|--------------------|-----------------------|
| firstName | `job_application[first_name]` | *(part of `name`)* | `autocomplete=given-name` |
| lastName | `job_application[last_name]` | *(part of `name`)* | `autocomplete=family-name` |
| fullName | *(split into first/last)* | `name` | `autocomplete=name` |
| email | `email` | `email` | `autocomplete=email`, `type=email` |
| phone | `phone` | `phone` | `autocomplete=tel`, `type=tel` |
| currentCompany | `org` | `org` | `autocomplete=organization` |
| linkedin | `job_application[answers_attributes][N][text_value]`† | `urls[LinkedIn]` | label "LinkedIn" |
| github | `urls[Github]` / `urls[Github ]` / `urls[GitHub]`‡ | `urls[Github]` (same variants) | label "GitHub" |
| portfolio/website | `answers_attributes[...]`† | `urls[Portfolio]` | label "Portfolio"/"Website" |
| twitter | `urls[Twitter]` | `urls[Twitter]` | label "Twitter" |
| additionalInfo | `comments` | `comments` | label "Additional information" |

† Greenhouse custom questions are positional (`answers_attributes[0]`, `[1]`, …) — index is **not stable**
across postings, so these resolve via **label text**, not position.
‡ The trailing-space / capital-H variants are real and observed; they are the canonical justification for
the layered + fuzzy resolver in FR-4. **Do not hardcode a single path.**

> **Name asymmetry is the headline finding:** Greenhouse splits first/last; Lever uses one `name`. The
> field-mapping layer must therefore be **per-ATS**, with a composer that joins `first + " " + last` for
> single-field ATSs and a splitter for two-field ATSs.

---

## 8. Non-Functional Requirements

### NFR-1 — Security & Privacy (highest priority)
- **NFR-1.1** Resume data is sensitive PII: store in `chrome.storage.local`, **never** sync, **never** send
  to any external endpoint without explicit, documented, opt-in consent.
- **NFR-1.2** **Never log field values** (resume content or filled values). Logs may contain counts and
  field *names* only.
- **NFR-1.3** Treat the host page and the resume file as **untrusted input**; validate before reading into
  structured data. Treat all `chrome.runtime.onMessage` payloads as untrusted (type-guard them).
- **NFR-1.4** Keep the default MV3 CSP — no `unsafe-eval`, no remote code, no inline `<script>`; bundle all
  code locally.

### NFR-2 — Least-privilege permissions
- **NFR-2.1** Prefer `activeTab` + `scripting` over broad `host_permissions`; avoid `<all_urls>`.
- **NFR-2.2** Scope host permissions to the supported ATS domains, or inject on demand via `chrome.scripting`.
- **NFR-2.3** Every permission in `manifest.json` must be justified in a comment; unjustifiable ⇒ removed.

### NFR-3 — Performance
- **NFR-3.1** Resume parse completes in **< 2 s** for a typical 1–2 page resume on mid-range hardware.
- **NFR-3.2** Run pdf.js work in a Web Worker / offscreen / popup context — never block the page's main thread.
- **NFR-3.3** Autofill of a detected form completes in **< 500 ms** after data is available.
- **NFR-3.4** The `MutationObserver` is debounced and disconnected when the popup/run completes.

### NFR-4 — Resilience & correctness
- **NFR-4.1** A failure parsing one resume section must not abort the others (degrade gracefully).
- **NFR-4.2** The service worker is ephemeral — never assume in-memory state survives; re-read from storage.
- **NFR-4.3** Autofill is idempotent and side-effect-safe; it must never submit the form.

### NFR-5 — Maintainability
- **NFR-5.1** Per-ATS logic isolated in `src/autofill/atsSelectors.ts`, keyed by detected platform — adding
  an ATS is additive, not a rewrite.
- **NFR-5.2** TypeScript strict; one shared discriminated-union message schema in `src/shared/messages.ts`.

---

## 8a. Data Model (informative — see ARCHITECTURE.md §6 for the diagram)

```ts
// Every field optional → absence is first-class (US-1/US-3).
interface ResumeData {
  contact: {
    firstName?: string; lastName?: string; fullName?: string;
    email?: string; phone?: string;
    location?: { city?: string; state?: string; country?: string; postalCode?: string };
    links?: { linkedin?: string; github?: string; portfolio?: string; twitter?: string; website?: string };
  };
  education: EducationEntry[];   // most-recent-first; may be []
  experience: ExperienceEntry[]; // most-recent-first; may be []
  meta: { source: 'pdf' | 'docx' | 'txt'; parsedAt: number };
}

interface EducationEntry  { institution?: string; degree?: string; field?: string; start?: string; end?: string; location?: string }
interface ExperienceEntry { company?: string; title?: string; start?: string; end?: string; location?: string; summary?: string }
```

---

## 9. Success Metrics

| # | Metric | Target (MVP) |
|---|--------|--------------|
| KPI-1 | **Field precision** — filled fields that are correct | **≥ 98%** (correctness >> coverage; the trust metric) |
| KPI-2 | **Field recall** — fillable fields actually filled, on Greenhouse/Lever | ≥ 85% |
| KPI-3 | **Wrong-value rate** — fields filled with incorrect data | **≤ 1%** (the cardinal sin; near-zero) |
| KPI-4 | **Parse coverage** — resumes yielding usable contact block | ≥ 95% |
| KPI-5 | **Time-to-fill** — supported form, after data ready | < 500 ms |
| KPI-6 | **Zero** resume bytes leave the device | Hard invariant (verified by network audit) |

KPI-1 and KPI-3 are the product's reason for existing. A field we are unsure about is **skipped**, not
filled — recall is deliberately sacrificed to protect precision.

---

## 10. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| **Workday's React-controlled fields** resist plain `.value` writes | High | High | Native-setter + dispatched events (FR-5.1); scope Workday as best-effort (N2); `MutationObserver` for late fields (FR-6.1) |
| ATS renames/restructures fields | Med | Med | Layered + fuzzy resolver (FR-4); per-ATS map isolated (NFR-5.1); label-based resolution over positional |
| Resume parse misses/garbles a field | Med | Med | Skip-don't-guess (US-3) turns a miss into a blank, not a wrong value; degrade per section (NFR-4.1) |
| Binary file transfer across extension contexts (messages are JSON-serialized) | Med | Med | Parse in the popup so only JSON `ResumeData` crosses the boundary; offscreen path uses data-URL/string transfer (ARCHITECTURE §3) |
| Over-broad permissions trip Web Store review | Low | Med | `activeTab` + scripting; justify each permission (NFR-2) |
| Filling an EEO/demographic field with a wrong guess | Low | High | EEO is skip-by-default (FR-5.4) — user always fills these manually |
| Accidental form submission | Low | Critical | Autofill never clicks submit; idempotent, side-effect-free (NFR-4.3) |

---

## 11. Milestones / Build Sequence

1. **M0 — Contracts.** `ResumeData` + discriminated-union message schema in `src/shared/`. Type-guards. *(unblocks everything)*
2. **M1 — Ingestion + parse.** Popup upload → pdf.js/docx/txt text → heuristic `ResumeData` → `storage.local`.
3. **M2 — ATS detection + Greenhouse/Lever maps.** `detectAts()` + `atsSelectors.ts` with the §7 real names.
4. **M3 — Resolver + application.** Layered field resolver (FR-4) + native-setter event application (FR-5).
5. **M4 — Skip logic + review UI.** Confidence threshold, skip accounting, popup summary, in-page highlight.
6. **M5 — Workday best-effort + MutationObserver.** `data-automation-id` map, dynamic re-scan, idempotency.
7. **M6 — Hardening.** Permission audit, network audit (KPI-6), typecheck/lint green, manual ATS test pass.

Each milestone ends with `npm run typecheck` green and a manual test on a live (or fixture) ATS form.

---

## 12. Assumptions & Open Questions

**Assumptions (decided for MVP; documented so they can be revisited):**
- **A1** — Default parsing is **fully client-side heuristic** (no LLM). Chosen to honor the local-PII rule
  (NFR-1.1). An LLM path is a Phase-2 opt-in behind explicit consent.
- **A2** — Parsing runs in the **popup** for MVP (fast, file stays in popup memory, only JSON crosses the
  message boundary). Offscreen document is the documented upgrade if parse must survive popup closure.
- **A3** — Greenhouse/Lever are "confident" tier; Workday is "best-effort"; all other ATSs get the generic
  heuristic resolver with no per-site map.

**Open questions for y:**
- **Q1** — Should DOCX support ship in M1, or is **PDF-only acceptable for the first MVP** (DOCX in a fast-follow)?
- **Q2** — Is the offscreen-document parse path wanted **now** (more robust, more code), or is popup-based
  parse fine for v1 with offscreen deferred?
- **Q3** — Confirm Workday is **best-effort only** for Phase 1 (full Workday support is a notable effort sink).

---

## 13. Definition of Done (Phase 1)

- [ ] Upload a PDF resume → `ResumeData` persisted locally; **no** network egress of resume content (KPI-6).
- [ ] On a live Greenhouse form, name/email/phone/links autofill correctly; unmatched fields left blank.
- [ ] On a live Lever form, the single `name` field is composed from first+last; links fill.
- [ ] Best-effort: at least the contact block fills on a Workday form via native-setter events.
- [ ] Popup reports `filled / skipped / total`; filled fields are highlighted in-page.
- [ ] No fabricated values anywhere; skipping verified as a normal, reported outcome.
- [ ] `npm run typecheck` and lint pass; permissions audited and justified; CLAUDE.md rules satisfied.
