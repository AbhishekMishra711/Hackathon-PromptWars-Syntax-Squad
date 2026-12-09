# Event Run-Sheet — Mastermind, Workhorse & Devil's Advocate

An event planning workspace built for **H2S PromptWars x Syntax Squad**. Given an event brief, three collaborating agents (**Mastermind**, **Workhorse**, and **Devil's Advocate**) plan, source real local vendors, verify budget math and schedule timings in Python code, and produce an exportable **Event Run-Sheet**.

---

## Live Link

- **Live Web App (Vercel):** _Deploy via Vercel and paste your `https://<project>.vercel.app` link here_
- **GitHub Repository:** https://github.com/AbhishekMishra711/Hackathon-PromptWars-Syntax-Squad

---

## Project Description

- **Expanded Event Brief:** Main fields (`Event Type`, `Date`, `Location`, `Budget`, `Guests`) plus a collapsible **Additional Options** section with visible defaults (time window, duration, indoor/outdoor, venue booked, food type & meals, seating style, AV/livestream, decor, photography, security, staff count, parking, accessibility, contingency %, and notes).
- **Real Vendor Intake & Search:** Workhorse asks whether you already have your own vendor and quote for each needed item; for missing items, `/api/vendors/search` runs a real web search near the event location (`TAVILY_API_KEY` if configured, or keyless DuckDuckGo fallback) and displays vendor names, source links, and sourced price ranges (or `"price not found, please confirm with the vendor"`). Unconfirmed budget lines are labelled `estimate`.
- **Reasoning & Revision Loop:** Each agent streams a `Thinking...` timer that turns into an expandable `Thought for X seconds` block backed by actual reasoning outputs. When Devil's Advocate flags issues (up to 2 rounds), the plan shows a `v1 → v2` diff alongside concrete problem/fix items.
- **Fixed-Viewport Results Workspace:** Left sidebar navigation (`Overview`, `Schedule`, `Budget`, `Checklist`, `Vendors`, `Agent Log`), `Back & Edit Brief`, and **Export** to **Word (`.docx`)** and **PDF (`.pdf`)**.

---

## Agent Flow

```mermaid
flowchart LR
    U["Event Brief + Additional Options"] --> M["1. Mastermind\nTasks + Required Rentals"]
    M --> VI["Vendor Intake\nOwn Quote or Web Search"]
    VI --> W1["2. Workhorse (v1)\nSchedule, Budget Table, Checklist"]
    W1 --> PY["Python Validator\nBudget Sum & Schedule Overlaps"]
    PY --> DA["3. Devil's Advocate\nConcrete Issues & Reasoning"]
    DA -- "Flagged (Max 2 Rounds)" --> W2["2. Workhorse (v2)\nRevises & Highlights Diff"]
    W2 --> DA2["Python + Devil's Advocate (R2)"]
    DA -- "Approved" --> OUT["Results Workspace + .docx / .pdf Export"]
    DA2 --> OUT
```

---

## Key Prompts

- **User Build Prompts:** [`prompts/build-prompts.md`](./prompts/build-prompts.md)
- **Runtime Agent & Search Prompts:** [`prompts/agent-prompts.md`](./prompts/agent-prompts.md) (implemented in [`src/lib/agents.ts`](./src/lib/agents.ts) and [`src/lib/vendor-search.ts`](./src/lib/vendor-search.ts))

---

## Security & Secrets Policy

- `GEMINI_API_KEY` and optional `TAVILY_API_KEY` are read strictly on the server via `process.env` and never exposed in browser code or committed to git.
- `.env`, `.env.local`, and `.env.*.local` are excluded in [`.gitignore`](./.gitignore).

---

## Run Instructions

### Prerequisites
- Node.js 18+
- Python 3.10+ (for [`python/validate_plan.py`](./python/validate_plan.py))
- Free Google AI Studio key (`GEMINI_API_KEY`)
- *(Optional)* Free Tavily key (`TAVILY_API_KEY`) — falls back to keyless DuckDuckGo web search automatically if omitted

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
3. Add `GEMINI_API_KEY` (and optionally `TAVILY_API_KEY`) in **Environment Variables**.
4. Click **Deploy** and update the **Live Link** section above.
