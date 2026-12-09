# Runtime Agent & Search Prompts

These are the exact runtime prompts used by the backend routes in [`src/lib/agents.ts`](../src/lib/agents.ts) and [`src/lib/vendor-search.ts`](../src/lib/vendor-search.ts).

## 1. Mastermind (`runMastermindAgent`)
- **Purpose:** Breaks down the full event brief (including location, time window, indoor/outdoor, food/meals, seating, AV, decor, photo, security, volunteers, parking, accessibility, contingency %) into tasks for Workhorse and identifies `requiredRentals` needing vendor quotes or web search.
- **Outputs:** `summary`, `reasoningSteps[]`, `requiredRentals[]`, `tasks[]`.

## 2. Vendor Grounding (`resolveVendorsForItems`)
- **Purpose:** Extracts 2–3 real vendors strictly from server-side search results (Tavily or DuckDuckGo).
- **Rules enforced:**
  - `sourceUrl` must match a returned search URL verbatim.
  - `priceRange` is extracted only if present in the search snippet; otherwise outputs `"price not found, please confirm with the vendor"`.
  - Unconfirmed estimates are flagged with `isEstimate: true`.

## 3. Workhorse (`runWorkhorseAgent`)
- **Purpose:** Produces `Schedule`, `Budget Split`, and `Checklist` using confirmed user vendor quotes (`user-quote`), searched vendor ranges (`sourced`), or explicitly labelled `estimate` lines, plus `reasoningSteps[]`.
- **Revision mode (`v2`):** Receives flagged issues from Devil's Advocate and Python checks, fixes each issue, and records `changesApplied[]`.

## 4. Devil's Advocate (`runDevilsAdvocateAgent`)
- **Purpose:** Pairs with Python validation ([`python/validate_plan.py`](../python/validate_plan.py))—which checks budget totals and schedule overlaps—to inspect practical logistics and output concrete `problem` + `fix` pairs and `reasoningSteps[]` without invented scores.
