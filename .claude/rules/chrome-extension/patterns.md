# Rule: Chrome Extension Patterns (Manifest V3)

> This file extends [../common/patterns.md](../common/patterns.md) with Chrome-extension domain content. On conflict, this file takes precedence.

## Architecture (three contexts)
- **Background service worker** (`src/background/`) — event-driven, ephemeral. Holds no long-lived in-memory state; persist to `chrome.storage`. Acts as message router/coordinator.
- **Content script** (`src/content/`) — runs in the page, owns DOM detection and autofill. Requests resume data from background; applies it to fields.
- **Popup** (`src/popup/`) — user-triggered UI; sends commands, shows status.

## Messaging
- One typed, discriminated-union message schema in `src/shared/messages.ts`, used by all contexts.
- Treat `chrome.runtime.onMessage` payloads as untrusted; validate with type guards before use.
- Service worker may be torn down between events — never assume it stayed alive; re-read state from storage.

## Resilient ATS selectors
- Don't hardcode brittle CSS paths. Layer selection strategies: stable attributes (`name`, `autocomplete`, `aria-label`, `type`) first, then label-text association, then heuristic fallbacks.
- Maintain per-ATS selector maps (Greenhouse, Lever, Workday, …) in `src/autofill/atsSelectors.ts`, keyed by detected platform.
- **Skip, don't guess:** when no confident field match or no source data exists, leave the field untouched.

## Build
- Bundle each entry (background, content, popup) separately to its `dist/` target; reference built paths in `manifest.json`.
