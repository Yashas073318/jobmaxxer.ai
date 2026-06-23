# Jobhunter (JobMaxxer.ai)

Jobhunter is a **Manifest V3 Chrome Extension** designed to extract structured data (contact information, education, experience) from a user's resume and seamlessly autofill SWE/SDE job-application forms on common Applicant Tracking Systems (ATS) like Greenhouse, Lever, Workday, and more.

## ✨ Core Philosophy
**Leave blank, never fabricate.** If a specific value cannot be confidently found in the resume, the field is left untouched so the user can fill it manually. The extension strictly distinguishes *absent data* from *failure*, ensuring 100% accuracy in the data it does provide.

## 🚀 Tech Stack
- **Language:** TypeScript (Strict)
- **Platform:** Chrome Extension Manifest V3 (Service Worker, Content Scripts, Popup)
- **Bundler:** `esbuild` for high-performance builds
- **Testing:** `vitest`

## 📁 Project Structure
```text
src/
├── background/   # Service worker (message router)
├── content/      # DOM detection + autofill logic inside pages
├── parser/       # Resume extraction -> ResumeData
├── autofill/     # ATS selectors, field mapping, and DOM application
├── shared/       # Cross-context types & message contracts
└── popup/        # Extension UI
```

## 🛠️ Setup & Installation

### Prerequisites
- Node.js (v18+)
- npm

### Installation Steps

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```

2. Build the extension:
   ```bash
   npm run build
   ```
   *(This will compile everything into the `dist/` directory).*

3. Load it into Chrome:
   - Open Chrome and navigate to `chrome://extensions`
   - Enable **Developer mode** in the top right corner.
   - Click **Load unpacked** and select the `dist/` folder from this repository.

## 💻 Available Scripts

| Command | Description |
|---------|-------------|
| `npm install` | Install all development dependencies |
| `npm run typecheck` | Runs TypeScript compiler (`tsc --noEmit`) to verify type safety |
| `npm run build` | Bundles the background, content, and popup scripts into `dist/` |
| `npm run watch` | Rebuilds the extension automatically on code changes |
| `npm run test` | Runs the Vitest test suite |

## 🤖 AI Orchestration (The ECC Way)
This project is built using the **ECC framework** ([affaan-m/ECC](https://github.com/affaan-m/ECC)), utilizing Claude-powered scoped subagents with token-optimized delegation. 
- Please refer to `CLAUDE.md` for AI build instructions.
- See `TEAM.md` for agent architecture, orchestration rules, and staggered deployment workflows.
