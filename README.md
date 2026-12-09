# AI Event Planner — The Agent Trio (PromptWars x Syntax Squad)

An AI Event Planner web application built for **H2S PromptWars x Syntax Squad**. Given an **event type, date, budget, and number of guests**, three agents (**Mastermind**, **Workhorse**, and **Devil's Advocate**) create and verify a practical **Schedule**, **Budget (table)**, and **Checklist**.

---

## Live Link

- **Live Web App (Vercel):** _Deploy via Vercel and paste your `https://<project>.vercel.app` link here_
- **GitHub Repository:** https://github.com/AbhishekMishra711/Hackathon-PromptWars-Syntax-Squad

---

## Project Description

Planning an event manually or with a single AI prompt often misses overspending, overlapping timings, or forgotten logistics. This app separates planning, execution, and verification across three agents, with **budget sum and schedule overlap verification performed in Python code** rather than the LLM.

- **Editorial Run-Sheet UI:** Warm paper theme (`#F6F3EC`) with a single vermilion accent (`#D9481C`), vertical agent activity thread, `v1` → `v2` diff view, Schedule timeline, Budget bar + table, and tickable Checklist.
- **Concrete Issue List:** Devil's Advocate reports only concrete problems and fixes, then sends work back to Workhorse when needed.
- **Export:** Download the final plan as Markdown (`.md`).

---

## Agent Flow

```mermaid
flowchart LR
    U["User Input\n(Type, Date, Budget, Guests)"] --> M["1. Mastermind\nBreaks event into tasks"]
    M --> W1["2. Workhorse (v1)\nCreates Schedule, Budget & Checklist"]
    W1 --> PY["Python Validator\nChecks budget sum & time overlaps"]
    PY --> DA["3. Devil's Advocate\nReviews practical risks & lists issues"]
    DA -- "Issues Found (Send Back)" --> W2["2. Workhorse (v2)\nFixes flagged issues"]
    W2 --> PY2["Python Validator + Devil's Advocate"]
    DA -- "Approved" --> OUT["Final Event Plan"]
    PY2 --> OUT
```

1. **Mastermind (`/api/agents/mastermind`):** Splits the event into tasks for Workhorse.
2. **Workhorse (`/api/agents/workhorse`):** Produces the Schedule, Budget table, and Checklist (`v1`), and revises them (`v2`) when Devil's Advocate sends issues back.
3. **Python Validator ([`python/validate_plan.py`](./python/validate_plan.py) & [`api/py_validate.py`](./api/py_validate.py)) + Devil's Advocate (`/api/agents/devils-advocate`):** Python code checks exact budget sums and 24-hour `HH:MM` schedule overlaps; Devil's Advocate checks practical logistics and outputs concrete problem/fix pairs.

---

## Key Prompts

The participant's verbatim build prompts are saved in [`prompts/build-prompts.md`](./prompts/build-prompts.md).

The agent prompts used at runtime are defined in [`src/lib/agents.ts`](./src/lib/agents.ts).

---

## Security & Secrets Policy

- `GEMINI_API_KEY` is read strictly from `process.env.GEMINI_API_KEY` inside [`src/lib/gemini.ts`](./src/lib/gemini.ts) and never hardcoded.
- `.env`, `.env.local`, and `.env.*.local` are excluded in [`.gitignore`](./.gitignore).

---

## Run Instructions (Local & Free Deployment)

### Prerequisites
- Node.js 18+
- Python 3.10+ (for local validation via [`python/validate_plan.py`](./python/validate_plan.py))
- A free Google AI Studio API key (`GEMINI_API_KEY`)

### 1. Run Locally
```bash
git clone https://github.com/AbhishekMishra711/Hackathon-PromptWars-Syntax-Squad.git
cd Hackathon-PromptWars-Syntax-Squad
npm install
```

Create `.env.local` in the project root:
```env
GEMINI_API_KEY=your_google_ai_studio_api_key
```

Start the dev server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 2. Deploy Free on Vercel (No Credit Card)
1. Sign in to [vercel.com](https://vercel.com) with GitHub.
2. Import `AbhishekMishra711/Hackathon-PromptWars-Syntax-Squad`.
3. Add `GEMINI_API_KEY` under **Environment Variables**.
4. Click **Deploy** (Vercel automatically deploys `api/py_validate.py` as a Python serverless function alongside Next.js) and paste the live URL above.
