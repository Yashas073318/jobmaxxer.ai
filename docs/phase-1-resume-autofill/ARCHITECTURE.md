# Architecture — Phase 1: Resume Data Extraction & Autofill

> Companion to [PRD.md](./PRD.md) and [REFERENCES.md](./REFERENCES.md).
> All diagrams are Mermaid; they render on GitHub and in most Markdown viewers.

---

## 1. System Context

Four extension contexts plus the host page and local storage. The arrows show **trust boundaries**: the
content script touches an *untrusted* page DOM; the resume file is *untrusted* input; storage is the only
durable state.

```mermaid
flowchart TB
    user(["User (applicant 'Sam')"])

    subgraph EXT["jobhunter extension (MV3)"]
        popup["Popup<br/>src/popup<br/>upload resume · trigger autofill · show summary"]
        sw["Background service worker<br/>src/background<br/>message router · coordinator · storage owner"]
        offscreen["Offscreen document (optional)<br/>DOM-bearing parse host"]
        content["Content script<br/>src/content<br/>ATS detect · resolve fields · apply values"]
        store[("chrome.storage.local<br/>ResumeData (PII)")]
    end

    page["Host page DOM<br/>(Greenhouse / Lever / Workday)"]
    resume[["Resume file<br/>.pdf / .docx / .txt"]]

    user -->|uploads| popup
    user -->|clicks Autofill| popup
    resume -.untrusted.-> popup
    popup -->|messages| sw
    sw <-->|persist / read| store
    sw -->|createDocument| offscreen
    offscreen -->|ResumeData| sw
    sw -->|relay command| content
    content -->|GET_RESUME_DATA| sw
    content -.untrusted DOM.-> page
    content -->|filled / skipped counts| sw

    classDef pii fill:#ffe6e6,stroke:#c00;
    classDef untrusted fill:#fff4d6,stroke:#b8860b;
    class store pii;
    class page,resume untrusted;
```

**Key boundaries**
- The **service worker owns storage** and is the only message router; it is *ephemeral* — it may be torn
  down between events, so it holds no long-lived in-memory state ([REFERENCES.md §2](./REFERENCES.md#2-mv3-messaging--service-worker-lifecycle)).
- The **content script shares the page's DOM but not its JS world** — it never trusts page globals
  ([REFERENCES.md §8](./REFERENCES.md#8-context-isolation--security-baseline)).
- **PII (`ResumeData`) never crosses the extension boundary** — no arrow leaves `EXT` toward the network.

---

## 2. Component View (per context)

```mermaid
flowchart LR
    subgraph shared["src/shared (one source of truth)"]
        msg["messages.ts<br/>discriminated-union schema + type guards"]
        types["types.ts<br/>ResumeData, EducationEntry, ExperienceEntry"]
    end

    subgraph popupC["src/popup"]
        ui["popup UI"]
        upload["file intake + FileReader"]
    end

    subgraph parserC["src/parser (runs in popup/offscreen)"]
        textx["text extraction<br/>pdf.js · mammoth · txt"]
        heur["heuristic extractors<br/>email · phone · links · name · sections"]
    end

    subgraph bgC["src/background"]
        router["message router"]
        coord["offscreen + storage coordinator"]
    end

    subgraph contentC["src/content"]
        detect["detectAts()"]
        resolver["field resolver (layered)"]
        applier["value applier (native setter + events)"]
        observer["MutationObserver re-scan"]
    end

    subgraph autofillC["src/autofill"]
        atsmap["atsSelectors.ts<br/>per-ATS maps (Greenhouse/Lever/Workday)"]
        canon["canonical field ↔ synonyms dictionary"]
        mapper["field mapper (split/compose name, etc.)"]
    end

    upload --> textx --> heur --> types
    detect --> atsmap
    resolver --> atsmap
    resolver --> canon
    applier --> mapper
    msg -.imported by.- popupC
    msg -.imported by.- bgC
    msg -.imported by.- contentC
    types -.imported by.- parserC
    types -.imported by.- contentC
```

The dotted edges show that `src/shared` is imported by every context — it is the **contract layer** that
makes cross-context messages and the `ResumeData` shape type-safe everywhere.

---

## 3. Where parsing runs (and why)

pdf.js needs DOM, `canvas`, and Worker APIs. **MV3 service workers have none of these** — "Service workers
don't have DOM access" ([REFERENCES.md §4](./REFERENCES.md#4-offscreen-documents-mv3)). So parsing cannot
live in the background. Two valid hosts:

```mermaid
flowchart TB
    start{"Where to run pdf.js?"}
    start -->|"MVP (recommended)"| popup["Popup context<br/>+ has DOM/Worker<br/>+ only JSON ResumeData crosses message boundary<br/>− aborts if user closes popup mid-parse"]
    start -->|"Upgrade"| offscreen["Offscreen document<br/>+ survives popup closure<br/>+ created/owned by service worker<br/>− binary must transfer as data-URL/string<br/>− more lifecycle code"]
    popup --> decision["Resume parse is fast (<2s) → popup is sufficient for v1"]
    offscreen --> decision2["Choose when parse is heavy (OCR) or must run headless"]
```

**Decision (A2 in the PRD):** parse in the **popup** for MVP. Rationale: a 1–2 page resume parses in
well under 2 s, the file stays in the popup's own memory, and **only the plain-JSON `ResumeData` crosses
the message boundary** — which sidesteps the fact that `chrome.runtime.sendMessage` JSON-serializes
payloads (ArrayBuffers/Blobs do not survive cleanly). Offscreen is documented as the resilient upgrade.

---

## 4. Sequence — Resume parse & store

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant P as Popup
    participant PA as Parser (in popup)
    participant SW as Service Worker
    participant ST as chrome.storage.local

    U->>P: select resume file (.pdf)
    P->>PA: FileReader → ArrayBuffer
    PA->>PA: pdf.js getDocument → per-page getTextContent → full text
    PA->>PA: heuristics: email · phone · links · name · sections
    Note over PA: every field optional;<br/>low-confidence fields dropped (skip-don't-guess)
    PA-->>P: ResumeData (plain JSON)
    P->>SW: {type:"RESUME_PARSED", data}
    SW->>ST: storage.local.set({resumeData})
    ST-->>SW: ok
    SW-->>P: {type:"ACK"}
    P-->>U: "Resume ready ✓"
    Note over P,SW: No network call with resume content (KPI-6)
```

---

## 5. Sequence — Autofill the active page

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant P as Popup
    participant SW as Service Worker
    participant ST as chrome.storage.local
    participant C as Content Script
    participant D as Page DOM

    U->>P: click "Autofill this page"
    P->>SW: {type:"AUTOFILL_REQUEST", tabId}
    SW->>C: relay AUTOFILL_REQUEST (chrome.tabs.sendMessage)
    C->>SW: {type:"GET_RESUME_DATA"}
    SW->>ST: storage.local.get("resumeData")
    ST-->>SW: ResumeData | null
    SW-->>C: ResumeData | null
    alt no resume stored
        C-->>P: {type:"AUTOFILL_RESULT", error:"no_resume"}
        P-->>U: "Upload a resume first"
    else resume present
        C->>D: detectAts() via host + DOM signatures
        loop each canonical field
            C->>D: resolve target (layered strategies)
            alt confidence >= threshold AND source value present
                C->>D: native setter + dispatch input/change
                C->>D: highlight field
            else
                Note over C,D: SKIP — leave untouched
            end
        end
        C-->>P: {type:"AUTOFILL_RESULT", filled, skipped, total}
        P-->>U: "Filled N · Skipped M of T"
    end
```

The `GET_RESUME_DATA` round-trip (steps 4–7) exists **because the service worker is ephemeral** — the
content script never assumes data is cached; it re-reads from the storage-owning worker every run.

---

## 6. Data model

```mermaid
classDiagram
    class ResumeData {
        +Contact contact
        +EducationEntry[] education
        +ExperienceEntry[] experience
        +Meta meta
    }
    class Contact {
        +string? firstName
        +string? lastName
        +string? fullName
        +string? email
        +string? phone
        +Location? location
        +Links? links
    }
    class Location {
        +string? city
        +string? state
        +string? country
        +string? postalCode
    }
    class Links {
        +string? linkedin
        +string? github
        +string? portfolio
        +string? twitter
        +string? website
    }
    class EducationEntry {
        +string? institution
        +string? degree
        +string? field
        +string? start
        +string? end
        +string? location
    }
    class ExperienceEntry {
        +string? company
        +string? title
        +string? start
        +string? end
        +string? location
        +string? summary
    }
    class Meta {
        +string source
        +number parsedAt
    }
    ResumeData "1" *-- "1" Contact
    ResumeData "1" *-- "0..*" EducationEntry
    ResumeData "1" *-- "0..*" ExperienceEntry
    ResumeData "1" *-- "1" Meta
    Contact "1" *-- "0..1" Location
    Contact "1" *-- "0..1" Links
```

Every scalar is **optional** — that is the type-system encoding of "leave blank, never fabricate." Absence
is represented as `undefined` (omitted), never as `""` or a sentinel.

---

## 7. The resilient field-resolution pipeline (core of US-2/US-3)

This flowchart is the literal "robust DOM element selector logic that can adapt to common ATS" the goal
calls for. Each canonical field runs this gauntlet; the first strategy to clear the **confidence
threshold** wins, otherwise the field is **skipped**.

```mermaid
flowchart TD
    A["canonical field e.g. firstName"] --> B{"per-ATS map<br/>has selector?"}
    B -->|yes, element found| WIN["candidate + high confidence"]
    B -->|no| C{"autocomplete token<br/>match? e.g. given-name"}
    C -->|yes| WIN
    C -->|no| E{"name / id / type / placeholder<br/>regex heuristic match?"}
    E -->|yes| MID["candidate + medium confidence"]
    E -->|no| F{"label association?<br/>label[for], wrapping label,<br/>aria-label(ledby), nearest text"}
    F -->|fuzzy match >= cutoff| MID
    F -->|no / weak| SKIP1["SKIP: no field resolved"]

    WIN --> G{"source value present<br/>in ResumeData?"}
    MID --> G
    G -->|no| SKIP2["SKIP: no data (US-3)"]
    G -->|yes| H{"confidence >= threshold?"}
    H -->|no| SKIP3["SKIP: low confidence"]
    H -->|yes| I["APPLY via native setter<br/>+ dispatch input & change<br/>+ highlight"]

    I --> COUNT["count: filled++"]
    SKIP1 --> COUNTS["count: skipped++ (reason logged, value never logged)"]
    SKIP2 --> COUNTS
    SKIP3 --> COUNTS

    classDef skip fill:#fff4d6,stroke:#b8860b;
    classDef apply fill:#e6ffed,stroke:#2da44e;
    class SKIP1,SKIP2,SKIP3,COUNTS skip;
    class I,COUNT apply;
```

**Why layered, not a single CSS path:** the real `urls[Github]` / `urls[Github ]` / `urls[GitHub]` variants
([REFERENCES.md §6](./REFERENCES.md#6-real-ats-selectors-greenhouse--lever)) prove that any one hardcoded
selector is one rename away from breaking. Layering + fuzzy label matching degrades gracefully instead.

---

## 8. ATS detection decision flow

```mermaid
flowchart TD
    start["page load / autofill request"] --> host{"hostname?"}
    host -->|"*.greenhouse.io"| gh["platform = greenhouse"]
    host -->|"jobs.lever.co"| lv["platform = lever"]
    host -->|"*.myworkdayjobs.com"| wd["platform = workday"]
    host -->|other| dom{"DOM signatures?"}
    dom -->|"form#application_form / job_application[...]"| gh
    dom -->|"data-automation-id present"| wd
    dom -->|"none recognized"| gen["platform = generic"]

    gh --> mapG["use Greenhouse selector map"]
    lv --> mapL["use Lever selector map"]
    wd --> mapW["use Workday map (best-effort)"]
    gen --> mapGen["generic heuristic resolver only<br/>(autocomplete + label association)"]
```

Detection is **host-first, DOM-second** so an embedded Greenhouse board on a company domain still resolves
correctly via its DOM signature.

---

## 9. Extension / resume state

```mermaid
stateDiagram-v2
    [*] --> NoResume
    NoResume --> Parsing: user uploads file
    Parsing --> Ready: parse ok → storage.local
    Parsing --> NoResume: parse failed (graceful)
    Ready --> Filling: user clicks Autofill on ATS page
    Filling --> Reviewed: AUTOFILL_RESULT (filled/skipped/total)
    Reviewed --> Filling: re-run (idempotent)
    Reviewed --> Ready: navigate away
    Ready --> Parsing: user replaces resume
```

---

## 10. Mapping back to the scaffold

| Scaffold path (CLAUDE.md) | Phase-1 responsibility |
|---------------------------|------------------------|
| `src/shared/` | `messages.ts` (discriminated union + guards), `types.ts` (`ResumeData`) — §2, §6 |
| `src/popup/` | upload, trigger, summary UI; hosts the parser for MVP — §3, §4 |
| `src/parser/` | text extraction + heuristic extractors — §2, §4 |
| `src/background/` | message router, storage owner, offscreen coordinator — §1, §4, §5 |
| `src/content/` | `detectAts`, resolver, applier, observer — §5, §7, §8 |
| `src/autofill/` | `atsSelectors.ts` per-ATS maps, canonical dictionary, name compose/split — §7 |

The architecture adds **no new top-level directories** — it fills in the skeleton builder alpha already
laid down.
