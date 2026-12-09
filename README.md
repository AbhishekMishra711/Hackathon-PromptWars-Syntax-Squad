# Eventwise

**Eventwise | Plan, check and finalize your event.**  
Built for **PromptWars x Syntax Squad** (*Problem Statement: The Agent Trio*). Given an event brief, three collaborating agents (**Mastermind**, **Workhorse**, and **Devil's Advocate**) split tasks, source real local vendors, verify budget totals and schedule overlaps in Python code, and produce an exportable run-sheet.

---

## Live Link

- **Live Web App:** https://eventwise-ai-xi.vercel.app/

---

## Project Description

- **Guided Workflow:** Start from the landing overview, submit the event brief once, confirm or search local vendors, and review the generated run-sheet in a structured workspace.
- **Expanded Event Brief:** Captures event type, date, location, budget, and guest count, plus collapsible additional options with visible preset defaults (time window, setting, venue status, meals, seating, AV, decor, photography, security, volunteers, parking, accessibility, contingency buffer, and notes).
- **Real Vendor Intake & Search:** Uses your own vendor quotes when available, or searches local vendors via server-side web search with source links and price ranges (or editable baseline estimates when prices are unavailable).
- **Automated Verification & Revision Loop:** Budget totals and schedule overlaps are verified deterministically in Python code (`python/validate_plan.py`), paired with Devil's Advocate review and a dynamic revision loop.
- **Exports:** Download the finalized run-sheet as Word (`.docx`) or PDF (`.pdf`).

---

## Screenshots

| Landing Workspace | Event Brief |
| :---: | :---: |
| ![Eventwise Landing](screenshots/image.png) | ![Eventwise Event Brief](screenshots/image%20copy.png) |

| Overview & Revisions | Agent Run & Reasoning |
| :---: | :---: |
| ![Eventwise Overview](screenshots/image%20copy%203.png) | ![Eventwise Agent Run](screenshots/image%20copy%204.png) |

---

## Agent Flow

```mermaid
flowchart LR
    U["Event Brief + Additional Options"] --> M["1. Mastermind\nTasks + Required Rentals"]
    M --> VI["Vendor Intake\nOwn Quote or Web Search"]
    VI --> W["2. Workhorse\nSchedule, Editable Budget & Checklist"]
    W --> PY["Python Validator\nBudget Sum & Schedule Overlaps"]
    PY --> DA["3. Devil's Advocate\nConcrete Issues & Reasoning"]
    DA -- "Issues Flagged" --> W
    DA -- "Approved" --> OUT["Eventwise Workspace + .docx / .pdf Export"]
```

---

## Key Prompts

- **User Build Prompts:** [`prompts/build-prompts.md`](./prompts/build-prompts.md)
- **Runtime Agent & Search Prompts:** [`prompts/agent-prompts.md`](./prompts/agent-prompts.md)

---

## Security & Secrets

- API keys (`GEMINI_API_KEY`, optional `TAVILY_API_KEY`) are read only on the server from environment variables and are never hardcoded or exposed to the browser.
- Environment files (`.env`, `.env.local`, `.env.*.local`) are excluded via [`.gitignore`](./.gitignore).

---

## Run Locally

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

### Run Tests
```bash
npm test
```
