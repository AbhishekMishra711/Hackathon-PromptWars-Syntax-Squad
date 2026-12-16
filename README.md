# Eventwise

**Eventwise | Plan, check, and finalize your event.**  
Built for **PromptWars x Syntax Squad**.

---

## Live Application

- **Live Web App:** https://eventwise-ai-xi.vercel.app/

---

## Team & Roles

- **Abhishek Mishra** — *Lead Developer & System Architect*: Designed and built the multi-agent pipeline (**Planner**, **Builder**, **Reviewer**), grounded vendor search & pricing estimator, frontend architecture & scrollytelling UX, deterministic Python validator, exports, and CI/CD deployment.
- **Nitish P** — *Product QA, UX Testing & Documentation*: Collaborated on UI/UX feedback, end-to-end feature validation across event scenarios, walkthrough demo preparation, and documentation.

---

## Chosen Vertical

- **Vertical:** `event manager ai` (*Problem Statement: The Agent Trio — AI Event Planner*)
- **Objective:** Deliver an end-to-end AI Event Planner where organizers enter event parameters and three specialized agents (**Planner**, **Builder**, and **Reviewer** — powered by `/api/agents/mastermind`, `/api/agents/workhorse`, and `/api/agents/devils-advocate`) collaborate with deterministic Python verification to produce an actionable **Schedule**, **Budget Split**, **Checklist**, **Calendar**, and print-ready exports.

---

## Architecture & Multi-Agent Pipeline

Eventwise separates scoping, drafting, and verification into distinct stages so every plan is grounded in real local vendor data and verified mathematically before delivery:

1. **Planner (`/api/agents/mastermind`):** Analyzes the full event brief, computes per-guest budget targets and lead time, breaks the event into structured tasks for the Builder, and identifies applicable rental and service categories.
2. **Vendor Intake & Grounded Search (`/api/vendors/search`):** Organizers can enter their own confirmed vendor quotes (including `0` for in-house resources) or search local options near the event location. Server-side search queries Tavily (when configured), DuckDuckGo, Bing, and OpenStreetMap Nominatim, filters results to relevant local listings, and provides a budget-scaled city average estimate when live rates are not listed.
3. **Builder (`/api/agents/workhorse`):** Produces the **Schedule**, **Budget Split**, and phased **Checklist** (`Pre-Event`, `Day-Of`, `Post-Event`) tagged with pricing provenance (`user-quote`, `sourced`, or `estimate`). Supports both automated revision passes and live organizer adjustment requests.
4. **Deterministic Python Validator + Reviewer (`/api/py_validate`, `python/validate_plan.py`, `/api/agents/devils-advocate`):**
   - **Python Code Validator:** Independently verifies budget totals (`totalAllocated <= budget`), contingency buffer allocation, 24-hour `HH:MM` formatting, chronological ordering, event window bounds, checklist completeness, and zero schedule overlaps.
   - **Reviewer Agent:** Audits operational readiness (per-guest catering realism, indoor/outdoor weather contingencies, AV, security, parking, and accessibility coverage) and issues structured problem/fix pairs. Any flagged items route back to Builder until approved.

```mermaid
flowchart LR
    U["Event Brief & Options"] --> M["1. Planner\nTasks & Vendor Scope"]
    M --> VI["Vendor Intake\nOwn Quote or Local Search"]
    VI --> W["2. Builder\nSchedule, Budget & Checklist"]
    W --> PY["Python Validator\nBudget Totals & Overlap Checks"]
    PY --> DA["3. Reviewer\nOperational Audit & Reasoning"]
    DA -- "Refinement Pass" --> W
    DA -- "Approved" --> OUT["Workspace + .docx / .pdf / .ics / Email"]
```

---

## Core Capabilities

- **Guided 3-Step Workflow:**
  1. **Event Brief:** Captures `Event Type`, `Date`, `Location` (with GPS reverse-lookup via `/api/location/reverse`), `Budget`, `Guests`, and collapsible **Additional Options** (`10:00–16:00`, `Indoor`, `10%` contingency default, catering, AV, decor, photography, security, volunteers, parking, and accessibility).
  2. **Vendor Confirmation & Search Review:** Supports in-house/confirmed quotes (`0` supported as confirmed zero-cost) alongside live local search suggestions and custom overrides.
  3. **Live Agent Workspace:** Streams agent progress with active timers and expandable reasoning steps. Organizes results into **Overview** (with version diffing), **Schedule**, **Budget** (stacked breakdown + editable table), **Checklist** (`x of y done` tracking), **Calendar** (monthly grid, Google Calendar links, and `.ics` download), **Vendors**, and **View Run**.
- **Exports & Sharing:**
  - **Word (`.docx`)** and **PDF (`.pdf`)** planning workbooks with vector checkboxes ready for printing.
  - **iCalendar (`.ics`)** feed and one-click **Google Calendar** event links.
  - **Email Delivery (`/api/email/send-plan`):** Sends the PDF, Word, and `.ics` kit directly via Gmail SMTP.

---

## Screenshots

| Landing Workspace | Event Brief |
| :---: | :---: |
| ![Eventwise Landing](screenshots/image.png) | ![Eventwise Event Brief](screenshots/image%20copy.png) |

| Overview & Revisions | Agent Run & Reasoning |
| :---: | :---: |
| ![Eventwise Overview](screenshots/image%20copy%203.png) | ![Eventwise Agent Run](screenshots/image%20copy%204.png) |

---

## Key Prompts

- **User Build Prompts:** [`prompts/build-prompts.md`](./prompts/build-prompts.md)
- **Runtime Agent & Search Prompts:** [`prompts/agent-prompts.md`](./prompts/agent-prompts.md)

---

## Security & Configuration

- API keys (`GEMINI_API_KEY`, optional `TAVILY_API_KEY`) and SMTP credentials (`GMAIL_USER`, `GMAIL_APP_PASSWORD`) are read exclusively on the server from environment variables.
- Environment files (`.env`, `.env.local`, `.env.*.local`) are excluded via [`.gitignore`](./.gitignore); see [`.env.example`](./.env.example) for variable names.
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) and URL scheme validation (`http`/`https` only) are enforced across the application.

---

## Run Locally & Test

### Prerequisites
- Node.js 18+
- Python 3.10+
- `GEMINI_API_KEY` environment variable (plus optional `TAVILY_API_KEY`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`)

### Setup & Start
```bash
npm install
```

Create `.env.local` in the project root:
```env
GEMINI_API_KEY=your_api_key_here
```

Start the development server:
```bash
npm run dev
```

Open `http://localhost:3000`.

### Automated Checks
```bash
npm run lint
npm test
python -m unittest discover -s tests -v
```
