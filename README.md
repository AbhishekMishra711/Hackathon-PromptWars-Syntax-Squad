# Eventwise

**Eventwise | Plan, check and finalize your event.**  
Built for **H2S PromptWars x Syntax Squad** (*Problem Statement: The Agent Trio*). Given an event brief, three collaborating agents (**Mastermind**, **Workhorse**, and **Devil's Advocate**) split tasks, source real local vendors, verify budget totals and schedule overlaps in Python code, and produce a clean, exportable run-sheet.

---

## Live Link

- **Live Web App (Vercel):** _Deploy via Vercel and paste your `https://<project>.vercel.app` link here_
- **GitHub Repository:** https://github.com/AbhishekMishra711/Hackathon-PromptWars-Syntax-Squad

---

## Project Description

- **Landing Page & Guided Flow:** Clean white-and-blue Eventwise workspace with custom hero illustration, step-by-step wizard (the brief form clears once submitted), custom inline validation, custom 404, and error boundary.
- **Expanded Event Brief:** Main fields (`Event Type`, `Date`, `Location`, `Budget`, `Guests`) plus collapsible **Additional Options** with visible preset defaults (time window, duration, indoor/outdoor, venue booked, food type & meals, seating, AV/livestream, decor, photo, security, staff count, parking, accessibility, contingency %, and notes).
- **Real Vendor Intake & Editable Estimates:** Workhorse asks whether you already have a vendor and price; otherwise `/api/vendors/search` runs a real web search near your location (`TAVILY_API_KEY` if set, or keyless DuckDuckGo fallback) with source links, tight ranges, or an editable market average estimate.
- **Dynamic Revision Loop & Live Budget Meter:** Devil's Advocate checks practical risks alongside Python math/overlap verification and dynamically sends revisions back to Workhorse to resolve issues and trim excess spend.
- **Exports:** Clean Word (`.docx`) and PDF (`.pdf`) exports branded with the Eventwise logo.

---

## Agent Flow

```mermaid
flowchart LR
    U["Event Brief + Additional Options"] --> M["1. Mastermind\nTasks + Required Rentals"]
    M --> VI["Vendor Intake\nOwn Quote or Web Search"]
    VI --> W1["2. Workhorse\nSchedule, Editable Budget & Checklist"]
    W1 --> PY["Python Validator\nBudget Sum & Schedule Overlaps"]
    PY --> DA["3. Devil's Advocate\nConcrete Issues & Reasoning"]
    DA -- "Issues Flagged (Dynamic Loop)" --> W1
    DA -- "Approved" --> OUT["Eventwise Results + .docx / .pdf Export"]
```

---

## Key Prompts

- **User Build Prompts:** [`prompts/build-prompts.md`](./prompts/build-prompts.md)
- **Runtime Agent & Search Prompts:** [`prompts/agent-prompts.md`](./prompts/agent-prompts.md) (implemented in [`src/lib/agents.ts`](./src/lib/agents.ts) and [`src/lib/vendor-search.ts`](./src/lib/vendor-search.ts))

---

## Security & Secrets Policy

- `GEMINI_API_KEY` and optional `TAVILY_API_KEY` are read strictly on the server via `process.env` and never committed or exposed in the browser.
- `.env`, `.env.local`, and `.env.*.local` are excluded in [`.gitignore`](./.gitignore).

---

## Run Instructions

### Prerequisites
- Node.js 18+
- Python 3.10+ (for [`python/validate_plan.py`](./python/validate_plan.py))
- Free Google AI Studio key (`GEMINI_API_KEY`)
- *(Optional)* Free Tavily key (`TAVILY_API_KEY`) — automatically falls back to keyless DuckDuckGo web search if omitted

### 1. Run Locally
```bash
git clone https://github.com/AbhishekMishra711/Hackathon-PromptWars-Syntax-Squad.git
cd Hackathon-PromptWars-Syntax-Squad
npm install
```

Create `.env.local`:
```env
GEMINI_API_KEY=your_google_ai_studio_api_key
# Optional: TAVILY_API_KEY=your_tavily_free_tier_key
```

Start the dev server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 2. Deploy Free on Vercel (No Credit Card)
1. Sign in to [vercel.com](https://vercel.com) with GitHub.
2. Import `AbhishekMishra711/Hackathon-PromptWars-Syntax-Squad`.
3. Add `GEMINI_API_KEY` (and optionally `TAVILY_API_KEY`) under **Environment Variables**.
4. Click **Deploy** and update the **Live Link** section above.
