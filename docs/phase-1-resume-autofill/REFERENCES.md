# References — Phase 1: Resume Data Extraction & Autofill

> Compiled by builder bravo. Each entry: **what it is → why it matters here → the actual clip.**
> Excerpts are quoted verbatim from the cited source and trimmed for length; follow the link for full text.
> Retrieved 2026-06-23.

---

## 1. Index

| § | Topic | Primary source |
|---|-------|----------------|
| 2 | MV3 messaging & service-worker lifecycle | developer.chrome.com |
| 3 | PDF.js client-side text extraction | Mozilla PDF.js / Nutrient guide |
| 4 | Offscreen documents (MV3 DOM-less worker) | developer.chrome.com |
| 5 | `autocomplete` attribute = standardized field purpose | MDN |
| 6 | **Real ATS selectors** (Greenhouse + Lever) | `jeffistyping/workpls` (open source) |
| 7 | Writing to React-controlled inputs | Cory Rylan |
| 8 | Context isolation & security baseline | Chrome docs + project rules |
| 9 | Workday difficulty & prior art (secondary reading) | various open-source repos |

---

## 2. MV3 Messaging & Service-Worker Lifecycle

**Source:** *Message passing — Chrome for Developers*
<https://developer.chrome.com/docs/extensions/develop/concepts/messaging>

**Why it matters:** Defines the contract between popup ⇄ background ⇄ content (ARCHITECTURE §4–5). Two
points drive our design: (a) async responders **must `return true`** to keep the channel open, and (b)
**ports** (`chrome.runtime.connect`) are preferred for repeated/streamed messages.

**Clip — one-time message + async response:**
```javascript
// content/popup side
(async () => {
  const response = await chrome.runtime.sendMessage({greeting: "hello"});
  console.log(response);
})();

// receiver
function handleMessages(message, sender, sendResponse) {
  if (message !== 'get-status') return;
  fetch('https://example.com')
    .then((response) => sendResponse({statusCode: response.status}))
  return true; // keep the message channel open for the async sendResponse
}
chrome.runtime.onMessage.addListener(handleMessages);
```
> *"By default, the `sendResponse` callback must be called synchronously."* To respond asynchronously,
> *"return a literal `true` (not just a truthy value) from the event listener"* to keep the channel open.

**Clip — long-lived connection (port):**
```javascript
const port = chrome.runtime.connect({name: "knockknock"});
port.postMessage({joke: "Knock knock"});
// ...
chrome.runtime.onConnect.addListener(function(port) {
  if (port.name !== "knockknock") return;
  port.onMessage.addListener(function(msg) { /* ... */ });
});
```

**Lifecycle (from the MV3 service-worker migration guidance):** service workers terminate when idle, so
**store state in `chrome.storage`, not global variables**, register listeners at the **top level** of the
script (async registration inside promises is not guaranteed), and use Promises for modern APIs.
→ This is exactly why our content script re-fetches `ResumeData` via `GET_RESUME_DATA` every run instead
of caching it (ARCHITECTURE §5).
*Migration ref:* <https://developer.chrome.com/docs/extensions/develop/migrate/to-service-workers>

---

## 3. PDF.js — client-side text extraction

**Source:** *How to extract text from a PDF using JavaScript* (Nutrient guide, built on Mozilla PDF.js)
<https://www.nutrient.io/blog/how-to-extract-text-from-a-pdf-using-javascript/>
PDF.js project: <https://mozilla.github.io/pdf.js/>

**Why it matters:** This is our resume-text source (FR-1.2). It keeps PII on-device — *"it keeps user data
private (no data sent to servers), reduces latency … and eliminates server costs."* Run it in a
Worker/popup/offscreen context, never the page main thread (NFR-3.2).

**Clip — load + iterate pages + collect text:**
```javascript
function extractText(pdfUrl) {
  var pdf = pdfjsLib.getDocument(pdfUrl);
  return pdf.promise.then(function (pdf) {
    var totalPageCount = pdf.numPages;
    var countPromises = [];
    for (var currentPage = 1; currentPage <= totalPageCount; currentPage++) {
      var page = pdf.getPage(currentPage);
      countPromises.push(page.then(function (page) {
        var textContent = page.getTextContent();
        return textContent.then(function (text) {
          return text.items.map(function (s) { return s.str; }).join('');
        });
      }));
    }
    return Promise.all(countPromises).then(function (texts) { return texts.join(''); });
  });
}
```
**Mechanics:** `getDocument()` loads the file → `getPage()` per page → `getTextContent()` returns `items`,
each with a `.str` → join. (For scanned/image PDFs, Tesseract.js OCR is the documented fallback — out of
Phase-1 scope.)

---

## 4. Offscreen documents (MV3)

**Source:** *chrome.offscreen — Chrome for Developers*
<https://developer.chrome.com/docs/extensions/reference/api/offscreen>

**Why it matters:** The architectural reason parsing can't live in the background. The docs state plainly:

> *"Service workers don't have DOM access, and many websites have content security policies that limit the
> functionality of content scripts."*

The Offscreen API runs DOM APIs in a hidden document. Relevant **reasons** for us: `DOM_PARSER`, `BLOBS`
(for `Blob` / `URL.createObjectURL()`), `WORKERS` (spawn worker threads — pdf.js).

**Clip — create an offscreen document:**
```javascript
chrome.offscreen.createDocument({
  url: 'off_screen.html',
  reasons: ['CLIPBOARD'],            // we would use ['WORKERS','BLOBS'] for pdf.js
  justification: 'reason for needing the document',
});
```

**Decision:** MVP parses in the **popup** (simpler; only JSON crosses the message boundary). Offscreen is
the documented upgrade for when parse must survive popup closure or do heavy OCR (ARCHITECTURE §3).

---

## 5. The `autocomplete` attribute — standardized field purpose

**Source:** *HTML attribute: autocomplete — MDN*
<https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete>

**Why it matters:** The single most reliable *cross-ATS* signal for field purpose (FR-4 strategy 2). When a
form sets it, it's machine-readable intent we can trust above name/label heuristics.

**Relevant tokens for a job application:**
| Token | Meaning |
|-------|---------|
| `name` | full name |
| `given-name` | first name |
| `family-name` | last name |
| `email` | email address |
| `tel` | telephone number |
| `street-address` | street address |
| `address-level2` | city/town |
| `address-level1` | state/province |
| `postal-code` | postal code |
| `country` | country/territory code |
| `organization` | company/organization name |
| `url` | a URL (portfolio/personal site) |

**Clip — why the token is authoritative:**
> *"Providing valid autocomplete tokens also satisfies WCAG 2.2 Success Criterion 1.3.5: Identify Input
> Purpose (Level AA), which requires that the purpose of input fields collecting user information can be
> programmatically determined."*

---

## 6. Real ATS selectors — Greenhouse & Lever

**Source:** `jeffistyping/workpls` — an open-source job-application autofill extension
<https://github.com/jeffistyping/workpls> (files `providers/greenhouse.js`, `providers/lever.js`)

**Why it matters:** Ground truth for the §7 mapping table in the PRD. Confirms three things: (1) per-ATS
field naming, (2) the name first/last-vs-single asymmetry, (3) real-world selector brittleness.

**Clip — Greenhouse splits the name; Lever uses one field:**
```javascript
// Greenhouse  (document.forms['application_form'].elements)
appFields['job_application[first_name]'].value = items.fname;
appFields['job_application[last_name]'].value  = items.lname;
appFields['email'].value = items.email;
appFields['phone'].value = items.phone;
appFields['org'].value   = items.ccompany;

// Lever  (document.forms[0].elements)
appFields['name'].value  = items.fname + " " + items.lname;   // single field!
appFields['email'].value = items.email;
appFields['urls[LinkedIn]'].value  = items.linkedin;
appFields['urls[Portfolio]'].value = items.portfolio;
```

**Clip — brittleness is real (the canonical case for fuzzy resolution):**
```javascript
// GitHub URL field name varies by posting — trailing space and capital-H variants:
if (appFields['urls[Github]'])       { /* ... */ }
else if (appFields['urls[Github ]']) { /* note the trailing space */ }
else if (appFields['urls[GitHub]'])  { /* note the capital H */ }
```
> Author's own comment: *"there's sometimes some whitespace/capitalization differences … common enough in
> enough engineering applications that I felt like it was necessary to include."*

**Two lessons baked into our design:**
1. This reference code sets `.value` **without dispatching an event** — fine for Greenhouse/Lever (plain
   HTML), but it **silently fails on React-controlled inputs** (Workday). Hence §7 below.
2. Greenhouse custom questions are **positional** (`job_application[answers_attributes][0][text_value]`,
   `[1]`, …); index isn't stable across postings, so we resolve those by **label text**, not index.

---

## 7. Writing to React-controlled inputs

**Source:** *Trigger Input Updates with React Controlled Inputs* — Cory Rylan
<https://coryrylan.com/blog/trigger-input-updates-with-react-controlled-inputs>
(corroborated by React's own `<input>` reference: <https://react.dev/reference/react-dom/components/input>)

**Why it matters:** The technique that makes Workday (and any React form) fillable (FR-5.1). React overrides
the input's value setter to track state; a plain `el.value = x` is invisible to it. We must call the
**native** setter, then dispatch a bubbling event.

**Clip — text input:**
```javascript
Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')
  .set.call(input, newValue);

input.dispatchEvent(new Event('input',  { bubbles: true }));
input.dispatchEvent(new Event('change', { bubbles: true }));
```
> *"React will overload the input value setter to know when the input state has been set and changed. When
> overriding the native setter, this can break the input if that input is managed by something outside of
> React."* The fix bypasses React's setter with the native one, then fires the event so React detects the
> diff and re-renders.

**Clip — checkbox/radio variant:**
```javascript
Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'checked')
  .set.call(checkbox, !checkbox.checked);
checkbox.dispatchEvent(new Event('click', { bubbles: true }));
```
> *"Checkboxes and Radio inputs did not respond to the `change` event like native text inputs."*

> **Implementation note:** `<textarea>` and `<select>` have their **own** prototype value descriptors —
> use `HTMLTextAreaElement.prototype` / `HTMLSelectElement.prototype` respectively, not the input one.

---

## 8. Context isolation & security baseline

**Sources:** Chrome content-scripts docs <https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts>
· project rules `.claude/rules/chrome-extension/security.md`

**Why it matters:** Encodes NFR-1/NFR-2. The content script lives in an **isolated world**: it shares the
page's DOM but **not** its JavaScript globals — so page-defined `window` values are untrusted. Combined
with the project rules:

- **Least privilege:** prefer `activeTab` + `scripting` over broad `host_permissions`; avoid `<all_urls>`.
- **CSP:** keep the default MV3 CSP — no `unsafe-eval`, no remote code, no inline `<script>`; bundle locally.
- **DOM safety:** write `.value` / `textContent`, **never** `innerHTML` from resume data; dispatch input/
  change events but never execute page-supplied handlers.
- **PII:** store resume data in `chrome.storage.local`, never sync, never send remote without explicit
  consent, **never log field values**.

---

## 9. Workday difficulty & prior art (secondary reading)

Not deep-clipped, but informative for the Workday best-effort tier (PRD §10 risk row) and the
`MutationObserver` requirement (FR-6.1):

- **`berellevy/job_app_filler`** — attaches a small React app per fillable field; subclasses override an
  **XPATH** and `autoDiscover` to register matches; a **`MutationObserver` watches for added/removed
  elements** and registers late-rendered fields. <https://github.com/berellevy/job_app_filler>
- **`ubangura/Workday-Application-Automator`** — focuses on the repetitive constant fields (contact,
  education, demographics) across Workday portals. <https://github.com/ubangura/Workday-Application-Automator>
- **Background on the problem:** *"Workday is a React site with controlled form fields,"* which is why
  plain-`.value` autofill fails there and why §7's native-setter technique is mandatory.

**Tertiary (orientation only):** Chrome MV3 overview <https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3>
· "Building Chrome Extensions in 2026" (DEV) <https://dev.to/ryu0705/building-chrome-extensions-in-2026-a-practical-guide-with-manifest-v3-12h2>.

---

### Sources (full list)
- Chrome — Message passing: <https://developer.chrome.com/docs/extensions/develop/concepts/messaging>
- Chrome — Migrate to a service worker: <https://developer.chrome.com/docs/extensions/develop/migrate/to-service-workers>
- Chrome — Offscreen API: <https://developer.chrome.com/docs/extensions/reference/api/offscreen>
- Chrome — Content scripts / isolated worlds: <https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts>
- Nutrient — Extract text with PDF.js: <https://www.nutrient.io/blog/how-to-extract-text-from-a-pdf-using-javascript/>
- Mozilla PDF.js: <https://mozilla.github.io/pdf.js/>
- MDN — autocomplete attribute: <https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete>
- workpls (Greenhouse/Lever providers): <https://github.com/jeffistyping/workpls>
- Cory Rylan — React controlled input updates: <https://coryrylan.com/blog/trigger-input-updates-with-react-controlled-inputs>
- React — `<input>` reference: <https://react.dev/reference/react-dom/components/input>
- job_app_filler (Workday prior art): <https://github.com/berellevy/job_app_filler>
- Workday-Application-Automator: <https://github.com/ubangura/Workday-Application-Automator>
