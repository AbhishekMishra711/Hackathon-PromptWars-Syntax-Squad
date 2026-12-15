# Eventwise

**Eventwise | Plan, check and finalize your event.**  
Built for **PromptWars x Syntax Squad**.

---

## Live Link

- **Live Web App:** https://eventwise-ai-xi.vercel.app/

---

## Team & Roles

- **Abhishek Mishra** — *Lead Developer & System Architect*: Designed and built the multi-agent pipeline (**Planner**, **Builder**, **Reviewer**), grounded vendor search & pricing estimator, frontend architecture & scrollytelling UX, deterministic code validator, exports, and CI/CD deployment.
- **Nitish P** — *Product QA, UX Testing & Documentation*: Collaborated on UI/UX feedback, end-to-end feature validation across event scenarios, walkthrough demo preparation, and documentation.

---

## Chosen Vertical

- **Vertical:** `event manager ai` (*Problem Statement: The Agent Trio — AI Event Planner*)
- **Goal:** Build and deploy an Event Planner web application where the user enters event parameters and three collaborating agents (**Planner**, **Builder**, and **Reviewer** — backed by APIs `/api/agents/mastermind`, `/api/agents/workhorse`, `/api/agents/devils-advocate`) produce a verified **Schedule**, **Budget Split**, and **Checklist**.

---

## Approach and Logic

Eventwise separates strategic planning, execution, and adversarial verification so a single LLM pass cannot overlook overspending, overlapping schedules, or missing logistics:

1. **Mastermind (`/api/agents/mastermind`):** Reads the full event brief, computes per-guest budget ceilings and days until the event, breaks the work into assigned tasks for Workhorse, and identifies which rental/service categories require vendors.
2. **Vendor Intake & Grounded Search (`/api/vendors/search`):** Before budgeting, the user confirms whether they already have their own vendor and quote (including `0` for in-house resources) or wants local options searched near the event location. Server-side search cascades across Tavily (if configured), DuckDuckGo, Bing, and OpenStreetMap Nominatim while filtering out irrelevant/login pages, and computes a realistic budget-scaled city average estimate when prices are unavailable.
3. **Workhorse (`/api/agents/workhorse`):** Generates `v1` of the Schedule, Budget table, and phased Checklist using confirmed quotes (`user-quote`), sourced ranges (`sourced`), or explicitly labelled `estimate` lines. On subsequent rounds, Workhorse addresses every flagged issue and trims excess spend where practical.
4. **Deterministic Code Validator + Devil's Advocate (`/api/py_validate`, `python/validate_plan.py`, `/api/agents/devils-advocate`):**
   - **Plain Python Code Checks:** Verifies exact budget sums (`totalAllocated <= budget`), contingency buffer presence, 24-hour `HH:MM` time formatting, chronological order, event window bounds, and zero schedule overlaps.
   - **Devil's Advocate LLM Review:** Inspects practical feasibility (per-guest catering realism, indoor/outdoor weather backup, AV/security/accessibility coverage) and outputs concrete problem/fix pairs. If issues exist, work is sent back to Workhorse in a dynamic loop (up to 4 rounds) until approved.

```mermaid
flowchart LR
    U["Event Brief + Additional Options"] --> M["1. Mastermind\nTasks + Required Rentals"]
    M --> VI["Vendor Intake\nOwn Quote or Web Search"]
    VI --> W["2. Workhorse\nSchedule, Editable Budget & Checklist"]
    W --> PY["Python Validator\nBudget Sum & Schedule Overlaps"]
    PY --> DA["3. Devil's Advocate\nConcrete Issues & Reasoning"]
    DA -- "Issues Flagged (Dynamic Loop)" --> W
    DA -- "Approved" --> OUT["Eventwise Workspace + .docx / .pdf Export"]
```

---

## How the Solution Works

1. **Landing Overview:** Introduces the 3-step workflow (`Brief` → `Vendors` → `Verify & Export`) and preserves any generated plan if the user navigates back.
2. **Step 1 — Event Brief:** Captures `Event Type`, `Date`, `Location`, `Budget`, and `Guests`, plus collapsible **Additional Options** with visible preset defaults. Submitting transitions cleanly to Step 2 while background-prefetching local vendor options.
3. **Step 2 — Vendor Confirmation & Search Review:** Users specify any in-house/confirmed vendors (`0` supported for in-house) or review real local search options with a **Continue** button per result and custom override inputs.
4. **Step 3 — Live Agent Run & Workspace:** Streams each agent's status with a fluid active border, `Thinking...` timer, and expandable `Thought for X seconds` reasoning steps. Once complete, the workspace organizes outputs into **Overview**, **Schedule**, **Budget** (stacked bar + editable table), **Checklist** (`x of y done` counter), **Vendors**, and **View Run**, plus print-ready **Word (`.docx`)** and **PDF (`.pdf`)** exports.

---

## Assumptions Made

- **Default Event Parameters:** When the user does not expand **Additional Options**, defaults are explicitly shown and applied (`10:00–16:00`, `Indoor`, `10%` contingency buffer, standard accessibility/parking/staffing defaults).
- **In-House / Zero-Cost Vendors:** Entering `0` for an own/in-house vendor is treated as a confirmed ₹0/$0 cost rather than a missing price.
- **Unpriced Search Results:** When live search returns a vendor without a listed price (or no listings in that area), an editable city-scaled average is generated and explicitly labelled `estimate` rather than inventing a vendor quote.
- **Dynamic Loop Cap:** The Devil's Advocate → Workhorse revision loop runs dynamically until approved, capped at 4 rounds to prevent infinite loops and stay within serverless latency limits.
- **Timezone & Format:** Schedule blocks use 24-hour `HH:MM` format for deterministic overlap verification.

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

## Security & Secrets

- API keys (`GEMINI_API_KEY`, optional `TAVILY_API_KEY`) are read strictly on the server from environment variables and are never hardcoded or exposed to the browser.
- Environment files (`.env`, `.env.local`, `.env.*.local`) are excluded via [`.gitignore`](./.gitignore); see [`.env.example`](./.env.example) for required variable names.

---

## Run Locally & Test

### Prerequisites
- Node.js 18+
- Python 3.10+
- `GEMINI_API_KEY` environment variable (and optional `TAVILY_API_KEY`)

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

### Automated Tests
```bash
python -m unittest discover -s tests -v
npm test
```
