# The Agent Trio — AI Event Planner (PromptWars x Syntax Squad)

An AI-powered **Event Planner** web application built for **H2S PromptWars x Syntax Squad** (*Problem Statement: The Agent Trio*). Given an **event type, date, budget, and number of guests**, three collaborating AI agents (**Mastermind**, **Workhorse**, and **Devil's Advocate**) generate, stress-test, and refine a practical **Schedule**, **Budget Split**, and **Checklist**.

---

## Live Link

- **Live Web App (Vercel):** _Deploy via Vercel and paste your `https://<project>.vercel.app` link here_
- **GitHub Repository:** https://github.com/AbhishekMishra711/Hackathon-PromptWars-Syntax-Squad

---

## Project Description

Planning an event manually or with a single-shot AI prompt often misses hidden flaws—such as overspending the total budget, overlapping schedule slots, missing transition/setup buffers, or forgotten logistics (AV checks, registration desk, emergency buffer).

**The Agent Trio** solves this using a **self-correcting multi-agent architecture**:
- **Live Agent War Room:** Visualizes each agent's status (`Mastermind`, `Workhorse`, `Devil's Advocate`), round-by-round activity logs, and feedback loops in real time.
- **Hybrid Verification (Code + AI):** Combines deterministic TypeScript checks (strict budget math verification, 24-hour `HH:MM` schedule overlap detection, contingency buffer check) with an AI critic.
- **Before vs. After Version Switcher:** Compare `v1 (Initial Draft)` against `v2 (Audited & Fixed)` to inspect every issue caught and resolved.
- **Interactive Outputs:** Chronological Schedule, visual Budget Split bar & breakdown, tickable Checklist (`Pre-Event`, `Day-Of`, `Post-Event`), and one-click **Export `.md`**.

---

## Agent Flow

```mermaid
flowchart LR
    U["User Input\n(Type, Date, Budget, Guests)"] --> M["1. Mastermind\nBreaks down constraints & tasks"]
    M --> W1["2. Workhorse (v1)\nDrafts Schedule, Budget & Checklist"]
    W1 --> DA["3. Devil's Advocate\nDeterministic Checks + AI Risk Audit"]
    DA -- "Issues Found (Send Back)" --> W2["2. Workhorse (v2)\nFixes every flagged issue"]
    W2 --> DA2["3. Devil's Advocate (R2)\nRe-verifies & Approves"]
    DA -- "No Issues" --> OUT["Final Practical Event Blueprint"]
    DA2 --> OUT
```

1. **Mastermind (`/api/agents/mastermind`):** Computes days until event and per-guest budget, establishes operational constraints, and delegates 5–6 structured tasks to Workhorse.
2. **Workhorse (`/api/agents/workhorse`):** Executes Mastermind's tasks to produce `v1` of the Schedule, Budget Split, and Checklist. When Devil's Advocate rejects a draft, Workhorse runs again with the full critique to produce `v2` and logs `changesApplied`.
3. **Devil's Advocate (`/api/agents/devils-advocate`):** Runs `runDeterministicPlanChecks` (`src/lib/validation.ts`) plus Gemini risk auditing to catch overspending, schedule overlaps, unrealistic per-guest costs, and missing essentials—sending imperfect drafts back to Workhorse before approval.

---

## Key Prompts

All agent system/user prompt templates and user build prompts are stored in the [`prompts/`](./prompts) directory:

- **Mastermind Prompt:** [`prompts/mastermind-agent.md`](./prompts/mastermind-agent.md) — Role, JSON schema, and constraint/task delegation prompt.
- **Workhorse Prompt:** [`prompts/workhorse-agent.md`](./prompts/workhorse-agent.md) — Execution rules (`budget <= cap`, zero-overlap `HH:MM` schedule, phased checklist) and revision-loop prompt.
- **Devil's Advocate Prompt:** [`prompts/devils-advocate-agent.md`](./prompts/devils-advocate-agent.md) — Strict auditing prompt paired with deterministic validation checks.
- **Build Prompts Log:** [`prompts/build-prompts.md`](./prompts/build-prompts.md) — User build prompts and architecture iterations (secrets redacted).

---

## Security & Secrets Policy

- **No hardcoded API keys:** `GEMINI_API_KEY` is read strictly from `process.env.GEMINI_API_KEY` on the server side inside [`src/lib/gemini.ts`](./src/lib/gemini.ts).
- `.env`, `.env.local`, and `.env.*.local` are ignored via [`.gitignore`](./.gitignore).

---

## Run Instructions (Local & Free Deployment)

### Prerequisites
- Node.js 18+ (tested on Node v23.5.0)
- A free Google AI Studio API key (`GEMINI_API_KEY`)

### 1. Run Locally
```bash
git clone https://github.com/AbhishekMishra711/Hackathon-PromptWars-Syntax-Squad.git
cd Hackathon-PromptWars-Syntax-Squad
npm install
```

Create a `.env.local` file in the project root:
```env
GEMINI_API_KEY=your_google_ai_studio_api_key
```

Start the development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 2. Production Build Check
```bash
npx tsc --noEmit
npm run build
npm run start
```

### 3. Deploy Free on Vercel (No Credit Card)
1. Sign in to [vercel.com](https://vercel.com) with GitHub.
2. Import `AbhishekMishra711/Hackathon-PromptWars-Syntax-Squad`.
3. Under **Environment Variables**, add `GEMINI_API_KEY`.
4. Click **Deploy** and update the **Live Link** section above with your deployed URL.
