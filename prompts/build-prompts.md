# My Build Prompts

## Prompt 1
```text
Hey, I participated in a solo hackathon today (just like last time on Hack2Skill where I built Sheat Sathi), and this time we have a new problem statement. First, please create a GitHub repository and push an initial commit because they require the repository to be created with an initial file.
```

## Prompt 2
```text
I joined another solo hackathon today that is only 4 hours long. I didn't understand the problem statement—what is required, how to build it, and how to deploy everything completely free without a credit card. Let's have a conversation about it first.
```

## Prompt 3
```text
If Vercel has restrictions for deployment, can we use Railway instead if it doesn't block us? Also, the problem statement asks to build AI agents, and I don't know how to build agents—I have only heard broad terms like MCP, agents, and workflows.
```

## Prompt 4
```text
They asked to build agents, right? Because I don't know how to build agents or anything like that.
```

## Prompt 5
```text
In real life too, do agents basically just run inside a while loop like this?
```

## Prompt 6
```text
Read the problem statement thoroughly in full detail, and then tell me accurately what final product they want and how we will build it.
```

## Prompt 7
```text
Provided Google AI Studio Gemini API key (redacted — stored in .env.local).
```

## Prompt 8
```text
Wait, before deploying let me validate how it turned out and adjust things according to my preferences. Tell me how to run it locally.
```

## Prompt 9
```text
Ignore the timeline in this PDF.
```

## Prompt 10
```text
Keep a prompts/ folder in the repo containing all agent prompts and the build prompts I gave. README.md should include the project description, agent flow, key prompts, run instructions, and live link. Never hardcode the API key in code; load it from environment variables/secrets.
```

## Prompt 11
```text
Listen, that folder should contain my prompts, not yours.
```

## Prompt 12
```text
Make the UI simple and clean. Light or neutral theme, one accent color, no gradients, glows or badges. Remove fake scores (X/100). The Devil's Advocate should show only a list of concrete issues (what's wrong, what the fix is). Keep agent messages to 1-2 lines. Remove buzzwords. Verify budget sum and schedule overlaps in Python code, not with the LLM. Final output tabs: Schedule, Budget (table), Checklist.
```

## Prompt 13
```text
Redesign the UI as a printed event run-sheet, like an event manager's clipboard. Warm off-white background (#F6F3EC), near-black text (#1A1A1A), deep vermilion accent (#D9481C), thin 1px borders, no shadows/gradients/glow, Fraunces + DM Sans + JetBrains Mono fonts, vertical agent thread, v1 to v2 diff with concrete issues, and Python budget/overlap checks.
```

## Prompt 14
```text
Improve the app keeping the warm editorial look:
1. More input fields (location as a main field, plus collapsible Additional Options with visible preset defaults).
2. Real vendor intake and real web search (ask if user has a vendor + price first; otherwise run real web search near event location showing vendor name, source link, tight price range or "price not found, please confirm with the vendor", and label estimates as "estimate").
3. No fake results anywhere; verify budget totals and schedule overlaps in plain code.
4. Claude/Gemini-style Thinking... -> Thought for X seconds blocks expanding to real reasoning steps.
5. Fixed-viewport layout without page scrolling, plus controlled muted supporting colors (sage green, ochre, slate blue).
6. Results workspace with left sidebar navigation: Overview, Schedule, Budget, Checklist, Vendors, Agent Log, plus Back & Edit Brief button.
7. Export button with Word (.docx) and PDF (.pdf).
```


## Prompt 15
```text
Clean up all development leftovers and brand the app as Eventwise:
- Disable Next.js devIndicators, add Eventwise favicon/apple-icon/OG image, proper metadata, custom 404 and error boundary, custom form validation, focus/hover polish, and clean footer ("Eventwise · Built for PromptWars x Syntax Squad").
- Switch to a crisp white and royal-blue palette matching the attached Eventwise logo, softer modern font, landing page with hero visual, guided flow where the brief form disappears after submission, dynamic multi-round revision loop with live animated budget reduction/savings, editable estimates/budget amounts, progressive disclosure so screens stay uncluttered, and logo + concise tables inside Word and PDF exports.
```


## Prompt 16
```text
UI/UX refinements:
1. Replace the static thinking card highlight with a smooth fluid animated gradient border while an agent is working, stopping when finished.
2. Make the Eventwise header and logo larger and roomier.
3. Pause after vendor search to list all search results clearly with a "Continue" button under each result and an option to enter a custom vendor/option instead.
4. Use softer, smoother fonts across the website.
5. Make clicking the top logo/name return to the landing page without losing any existing plan, and update landing page CTA wording to "Continue your plan" / "Go to your plan" when a plan already exists.
```


## Prompt 17
```text
Final UX, visual polish, and performance upgrades:
- Replace the weird monospace number font with a clean, pleasant tabular-nums font.
- Add richer balanced multi-color accents across metric cards, agent activity rows, and vendor search cards.
- Upgrade vendor search with cloud-reliable multi-source search (Tavily, DuckDuckGo, Bing, and OpenStreetMap local listings) and scale fallback estimates realistically to the event budget.
- Show the fluid animated Thinking border card on every processing step, prefetch vendor searches in the background during Step 2, and add ChatGPT/Claude-style smart auto-scroll in View Run that yields immediately when the user scrolls manually.
```


## Prompt 18
```text
Fix search quality, border rendering, and documentation:
- Embed screenshots from screenshots/ into README.md.
- Filter out irrelevant search hits (like Google Photos or login pages), clearly state when verified local vendors are not found, and always show and pass realistic city-scaled average estimates when clicking Continue.
- Fix tapered border glitches caused by thick one-sided borders on rounded cards by switching to clean uniform borders and top accent strips/dots.
```


## Prompt 19
```text
Landing page & legal navigation updates:
- Create additional layered hero visuals that auto-slide on the right side of the hero section.
- Tighten landing page spacing so the header, hero, 3-step strip, and footer fit comfortably inside a single viewport without vertical scrolling.
- Add About Us, Terms & Conditions, and Privacy Policy links to both the header and footer with dedicated pages.
```
