# Rule: Chrome Extension Security (Manifest V3)

> This file extends [../common/security.md](../common/security.md) with Chrome-extension domain content. On conflict, this file takes precedence.

## Least-privilege permissions
- Request the **minimum** permissions in `manifest.json`. Prefer `activeTab` + `scripting` over broad `host_permissions`.
- Avoid `<all_urls>`; scope host permissions to the ATS domains actually supported, or inject on demand via `chrome.scripting`.
- Justify every permission — if you can't, remove it.

## Content Security Policy
- Keep the default MV3 CSP. No `unsafe-eval`, no remote code, no inline `<script>`. Bundle all code locally.

## Context isolation
- The content script shares the page's DOM but not its JS world — never trust page-provided globals or `window` values.
- Treat the host page and the resume file as **untrusted input**: validate before reading into structured data.

## DOM safety
- Read form fields via typed DOM APIs; write values with `.value` / `textContent`, never `innerHTML` from untrusted content.
- Dispatch the right input/change events after autofill so frameworks register the value — but never execute page-supplied handlers yourself.

## PII handling
- Resume data is sensitive PII. Store it locally (`chrome.storage.local`), never sync to remote servers, and never log field values.
- Do not send resume data to any external endpoint without explicit, documented user consent.
