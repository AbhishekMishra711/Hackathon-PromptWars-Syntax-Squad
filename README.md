# The Agent Trio — AI Event Planner (PromptWars x Syntax Squad)

An AI-powered Event Planner web application built for **H2S PromptWars x Syntax Squad**, where three specialized AI agents collaborate with a live **self-correcting critique loop** to generate a practical **Schedule**, **Budget Split**, and **Checklist**.

## The Agent Trio Architecture

1. **Mastermind (`/api/agents/mastermind`)** — Analyzes event type, date, budget, and guest count; calculates per-guest constraints and delegates 5–6 structured sub-tasks to Workhorse.
2. **Workhorse (`/api/agents/workhorse`)** — Executes Mastermind's tasks to produce a chronological schedule, itemized budget split (with contingency buffer), and phased checklist (`v1`), and revises them (`v2`) whenever issues are sent back.
3. **Devil's Advocate (`/api/agents/devils-advocate`)** — Runs **deterministic code checks** (budget math overspend check, 24-hour time format & overlap detection, buffer & checklist coverage) combined with an **AI risk audit** to catch flaws and send work back to Workhorse before final approval.

## Tech Stack

- **Framework:** Next.js 15 (App Router) + TypeScript
- **Styling:** Tailwind CSS v4 + Lucide Icons
- **LLM:** Google Gemini API (`gemini-3.5-flash-lite` with automatic model fallbacks)
- **Deployment:** Vercel (Hobby Plan — free, zero credit card)

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create `.env.local` in the project root:
   ```env
   GEMINI_API_KEY=your_google_ai_studio_api_key
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

## Free Deployment on Vercel (No Credit Card)

1. Push this repository to GitHub.
2. Import the repository on [vercel.com](https://vercel.com) (Hobby plan).
3. Add `GEMINI_API_KEY` under **Project Settings → Environment Variables**.
4. Click **Deploy**.
