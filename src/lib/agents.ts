import { parseIsoDate } from "@/lib/calendar";
import { callGeminiJson } from "@/lib/gemini";
import { runPythonValidator } from "@/lib/python-validator";
import type {
  AuditIssue,
  DevilsAdvocateOutput,
  EventInput,
  EventPlan,
  MastermindOutput,
  PriceBasis,
  VendorCategoryResult,
} from "@/types/planner";

function computeDaysUntil(dateStr: string): number {
  const parsed = parseIsoDate(dateStr);
  if (!parsed) return 14;
  const targetUtc = Date.UTC(parsed.year, parsed.month - 1, parsed.day);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((targetUtc - todayUtc) / (1000 * 60 * 60 * 24)));
}

function resolvePriceBasis(
  rawBasis: unknown,
  categoryLower: string,
  vendorResults: VendorCategoryResult[]
): PriceBasis {
  if (/buffer|contingency|emergency|reserve/i.test(categoryLower)) {
    return "estimate";
  }

  const basis: PriceBasis =
    rawBasis === "user-quote" || rawBasis === "sourced" ? rawBasis : "estimate";

  if (!categoryLower) return basis;

  const matchedVendor = vendorResults.find((vr) => {
    const vrCat = vr.category.toLowerCase();
    const vrItem = vr.itemName.toLowerCase();
    return (
      (vrCat && (categoryLower.includes(vrCat) || vrCat.includes(categoryLower))) ||
      (vrItem && (categoryLower.includes(vrItem) || vrItem.includes(categoryLower)))
    );
  });

  if (!matchedVendor) return basis;

  if (matchedVendor.mode === "user-vendor") {
    return matchedVendor.suggestions[0]?.isEstimate ? "estimate" : "user-quote";
  }
  const firstSugg = matchedVendor.suggestions[0];
  if (!firstSugg || firstSugg.isEstimate) {
    return "estimate";
  }
  return basis;
}

function summarizeInputBrief(input: EventInput): string {
  return `- Event Type: ${input.eventType}
- Date: ${input.date} (${computeDaysUntil(input.date)} days away)
- Location: ${input.location}
- Time Window: ${input.startTime} to ${input.endTime} (${input.durationHours} hours)
- Budget: ${input.currency} ${input.budget} (Contingency buffer target: ${input.contingencyPercent}%)
- Guests: ${input.guests}
- Setting: ${input.setting} | Venue already booked: ${input.venueBooked ? "Yes" : "No"}
- Food: ${input.foodType} | Meals: ${input.mealsNeeded.length > 0 ? input.mealsNeeded.join(", ") : "None"}
- Seating Style: ${input.seatingStyle}
- AV & Live Stream: ${input.avAndLivestream}
- Decoration Level: ${input.decorationLevel}
- Photography: ${input.photography}
- Security Needed: ${input.securityNeeded ? "Yes" : "No"} | Volunteers/Staff: ${input.volunteersCount}
- Parking Needed: ${input.parkingNeeded ? "Yes" : "No"}
- Accessibility Needs: ${input.accessibilityNeeds || "Standard"}
- Extra Notes: ${input.notes?.trim() || "None"}`;
}

export async function runMastermindAgent(
  input: EventInput
): Promise<{ output: MastermindOutput; modelUsed: string }> {
  const daysUntilEvent = computeDaysUntil(input.date);
  const perGuestBudget = Math.round(input.budget / Math.max(1, input.guests));

  const systemPrompt = `You are the Planner agent.
Analyze all event details and break the work into 4-6 clear tasks for the Builder agent.
Also list the concrete rental or vendor items needed for this event in "requiredRentals" (only include items that actually apply — e.g. skip Venue if venueBooked is true, skip Catering if foodType is None and mealsNeeded is empty, include Tent/Canopy if Outdoor/Hybrid, include Chairs/Seating if needed, Sound/AV if avAndLivestream is not None, Decor, Photography if not None).
Keep "summary" to 1-2 short plain sentences written in friendly everyday English — refer to yourself as "Planner" and the next stage as "Builder" (never use internal codenames).
Provide 3-5 factual "reasoningSteps" describing what you considered (guest count, per-guest budget, indoor/outdoor, meals, AV, lead time) and what you decided and why.

Return ONLY valid JSON:
{
  "summary": "string (1-2 sentences)",
  "reasoningSteps": ["string", "string", "string"],
  "requiredRentals": [
    {
      "id": "rent-1",
      "itemName": "string (e.g. Catering, Sound System & AV, Venue, Chairs & Tables, Decor, Photography)",
      "category": "string",
      "reason": "string (short 1-line reason)"
    }
  ],
  "tasks": [
    {
      "id": "task-1",
      "title": "string",
      "assignedTo": "Workhorse",
      "category": "Schedule" | "Budget" | "Checklist" | "Logistics",
      "instructions": "string (1 sentence)"
    }
  ]
}`;

  const userPrompt = `Analyze this event brief (approx ${input.currency} ${perGuestBudget} per guest):
${summarizeInputBrief(input)}`;

  const { data, modelUsed } = await callGeminiJson<MastermindOutput>({
    systemPrompt,
    userPrompt,
    temperature: 0.25,
  });

  const normalized: MastermindOutput = {
    summary: data.summary || "Broke the event down into tasks and vendor requirements.",
    perGuestBudget,
    daysUntilEvent,
    reasoningSteps: Array.isArray(data.reasoningSteps)
      ? data.reasoningSteps.filter(Boolean)
      : [],
    requiredRentals: Array.isArray(data.requiredRentals)
      ? data.requiredRentals.slice(0, 7).map((r, idx) => ({
          id: r.id || `rent-${idx + 1}`,
          itemName: r.itemName || `Item ${idx + 1}`,
          category: r.category || r.itemName || "Logistics",
          reason: r.reason || "",
        }))
      : [],
    tasks: Array.isArray(data.tasks)
      ? data.tasks.map((t, idx) => ({
          id: t.id || `task-${idx + 1}`,
          title: t.title || `Task ${idx + 1}`,
          assignedTo: "Workhorse",
          category: t.category || "Checklist",
          instructions: t.instructions || "",
        }))
      : [],
  };

  return { output: normalized, modelUsed };
}

export async function runWorkhorseAgent(
  input: EventInput,
  mastermind: MastermindOutput | null,
  vendorResults: VendorCategoryResult[],
  revisionContext?: {
    previousPlan: EventPlan;
    critique: DevilsAdvocateOutput;
    version: number;
  },
  userAdjustment?: {
    instruction: string;
    previousPlan: EventPlan;
    version: number;
  }
): Promise<{ output: EventPlan; modelUsed: string }> {
  const version = userAdjustment
    ? userAdjustment.version
    : revisionContext
      ? revisionContext.version
      : 1;

  const systemPrompt = `You are the Builder agent. Complete the Planner's tasks to produce a practical Schedule, Budget Split, and Checklist in plain everyday English (never use internal codenames).
CRITICAL RULES:
1. Budget Ceiling & Smart Savings:
   - Total of all "allocatedAmount" in budgetSplit MUST be <= ${input.budget} (${input.currency}) and MUST include a Contingency Buffer category around ${input.contingencyPercent}% of the planned spend (or budget).
   - Do NOT blindly burn 100% of the maximum budget just to fill it up. Allocate realistic, right-sized amounts based on ${input.guests} guests, ${input.venueBooked ? "venue already booked" : "venue needed"}, and the vendor quotes/estimates below.
   - If the budget is generous relative to realistic costs (for example, plenty of headroom per guest or in-house/0-cost items), keep totalAllocated comfortably BELOW ${input.budget} so the organizer genuinely saves money — never pad Decor, Contingency, or Misc just to reach 100%. Only use the full budget when real requirements demand it.
2. Vendor Pricing Grounding:
   - If the organizer provided their own vendor and quoted price ("USER VENDOR"), use that exact vendor name and exact quoted price (including 0 if "in-house / no extra cost"!) in budgetSplit and set "priceBasis": "user-quote". NEVER replace a 0 in-house quote with an AI estimate.
   - If a web-searched vendor provided a non-estimate price directly from a source ("isEstimate: false"), keep your allocation consistent with that sourced range and set "priceBasis": "sourced".
   - If a vendor entry uses an estimated average ("isEstimate: true") OR a category has no confirmed quote (like Contingency Buffer), you MUST set "priceBasis": "estimate" (NOT "sourced").
3. Schedule MUST use 24-hour "HH:MM" startTime and endTime aligned with ${input.startTime}-${input.endTime} (setup just before, wrap-up right after), in chronological order with ZERO overlaps.
4. Checklist must have 8-12 practical items across "Pre-Event", "Day-Of", and "Post-Event" reflecting parking, security (${input.securityNeeded ? "yes" : "no"}), volunteers (${input.volunteersCount}), accessibility (${input.accessibilityNeeds}), AV (${input.avAndLivestream}), and vendor confirmations.
5. On revision rounds (v2+), fix every flagged issue AND trim any unnecessary overspend or inflated category where realistic, so the organizer saves money without hurting quality. List every fix or savings clearly in "changesApplied".
6. Keep "summary" to 1-2 short plain sentences.
7. Provide 3-6 factual "reasoningSteps" showing what you considered, what vendor quotes/estimates you applied, and (if revising) what the Quality Checker flagged and how you fixed it.

Return ONLY valid JSON:
{
  "version": ${version},
  "summary": "string (1-2 sentences)",
  "reasoningSteps": ["string", "string", "string"],
  "schedule": [
    { "id": "sch-1", "startTime": "09:00", "endTime": "09:30", "title": "string", "owner": "string", "notes": "string" }
  ],
  "budgetSplit": [
    {
      "id": "bud-1",
      "category": "string",
      "allocatedAmount": number,
      "percentage": number,
      "priceBasis": "user-quote" | "sourced" | "estimate",
      "rationale": "string"
    }
  ],
  "totalAllocated": number,
  "checklist": [
    { "id": "chk-1", "task": "string", "phase": "Pre-Event" | "Day-Of" | "Post-Event", "deadline": "string", "owner": "string" }
  ],
  "changesApplied": ["string"]
}`;

  const vendorContextText =
    vendorResults.length > 0
      ? vendorResults
          .map((vr) => {
            if (vr.mode === "user-vendor") {
              const v = vr.suggestions[0];
              return `- ${vr.itemName} (${vr.category}): USER VENDOR -> ${v?.vendorName}, Quote: ${v?.priceRange}`;
            }
            const opts = vr.suggestions
              .map(
                (s) =>
                  `${s.vendorName} [${s.priceRange}${s.isEstimate ? ", estimate" : ""}]`
              )
              .join("; ");
            const avgHint =
              vr.estimatedAverage !== undefined
                ? ` | Market average estimate: ${input.currency} ${vr.estimatedAverage}`
                : "";
            return `- ${vr.itemName} (${vr.category}): WEB SEARCH -> ${opts || "No listings found"}${avgHint}`;
          })
          .join("\n")
      : "No vendor records provided; label unconfirmed allocations as estimate.";

  const userPrompt = userAdjustment
    ? `Apply the organizer's live adjustment request to Version ${userAdjustment.previousPlan.version} and produce Version ${version}.
Keep every unaffected session, vendor quote, and checklist item consistent, resolve any cascading time shifts so there are ZERO schedule overlaps, keep totalAllocated <= ${input.budget} (${input.currency}), and list the exact changes made in "changesApplied".

Organizer's Adjustment Request:
"${userAdjustment.instruction}"

Event Brief:
${summarizeInputBrief(input)}

Vendor Inputs & Search Results:
${vendorContextText}

Current Plan (v${userAdjustment.previousPlan.version}):
${JSON.stringify(userAdjustment.previousPlan)}`
    : revisionContext
      ? `Fix Version ${revisionContext.previousPlan.version} for this event:
${summarizeInputBrief(input)}

Vendor Inputs & Search Results:
${vendorContextText}

Issues Flagged by Devil's Advocate / Code Checks:
${revisionContext.critique.issues
  .map((issue, idx) => `${idx + 1}. Wrong: ${issue.problem} | Fix: ${issue.fix}`)
  .join("\n")}

Previous Plan (v${revisionContext.previousPlan.version}):
${JSON.stringify(revisionContext.previousPlan)}`
      : `Create Version 1 for this event:
${summarizeInputBrief(input)}

Vendor Inputs & Search Results:
${vendorContextText}

Tasks from Mastermind:
${(mastermind?.tasks ?? []).map((t, i) => `${i + 1}. [${t.category}] ${t.title}: ${t.instructions}`).join("\n")}`;

  const { data, modelUsed } = await callGeminiJson<EventPlan>({
    systemPrompt,
    userPrompt,
    temperature: 0.25,
  });

  const budgetSplit = Array.isArray(data.budgetSplit)
    ? data.budgetSplit.map((b, i) => {
        const amt = Math.max(0, Math.round(Number(b.allocatedAmount) || 0));
        const catLower = (b.category || "").toLowerCase();
        const basis = resolvePriceBasis(b.priceBasis, catLower, vendorResults);

        return {
          id: b.id || `bud-${i + 1}`,
          category: b.category || `Category ${i + 1}`,
          allocatedAmount: amt,
          percentage:
            input.budget > 0
              ? Math.round((amt / input.budget) * 1000) / 10
              : 0,
          priceBasis: basis,
          rationale: b.rationale || "",
        };
      })
    : [];

  const totalAllocated = budgetSplit.reduce(
    (sum, b) => sum + b.allocatedAmount,
    0
  );

  const normalized: EventPlan = {
    version,
    summary: data.summary || `Drafted run-sheet v${version}.`,
    reasoningSteps: Array.isArray(data.reasoningSteps)
      ? data.reasoningSteps.filter(Boolean)
      : [],
    schedule: Array.isArray(data.schedule)
      ? data.schedule.map((s, i) => ({
          id: s.id || `sch-${i + 1}`,
          startTime: s.startTime || input.startTime || "09:00",
          endTime: s.endTime || input.endTime || "10:00",
          title: s.title || `Block ${i + 1}`,
          owner: s.owner || "Organizer",
          notes: s.notes || "",
        }))
      : [],
    budgetSplit,
    totalAllocated,
    checklist: Array.isArray(data.checklist)
      ? data.checklist.map((c, i) => ({
          id: c.id || `chk-${i + 1}`,
          task: c.task || `Task ${i + 1}`,
          phase: c.phase || "Pre-Event",
          deadline: c.deadline || "T-3 days",
          owner: c.owner || "Organizer",
          completed: false,
        }))
      : [],
    changesApplied: Array.isArray(data.changesApplied)
      ? data.changesApplied
      : [],
  };

  return { output: normalized, modelUsed };
}

export async function runDevilsAdvocateAgent(
  input: EventInput,
  plan: EventPlan,
  round: number,
  precomputedPythonIssues?: AuditIssue[]
): Promise<{ output: DevilsAdvocateOutput; modelUsed: string }> {
  // Budget sum and schedule overlap verification run in Python code, never in the LLM.
  const pythonIssues =
    precomputedPythonIssues ??
    (await runPythonValidator(input, plan)).issues;

  const systemPrompt = `You are the Reviewer agent, auditing the event plan for real practical mistakes in plain everyday English (refer to Planner / Builder / Reviewer only).
Check the plan for real operational mistakes:
- Unrealistic per-guest food/venue budgets for ${input.guests} guests in ${input.location}
- Unnecessary budget padding: if the event budget is generous for ${input.guests} guests (or venue/vendors are in-house) and Builder padded categories just to hit 100% of ${input.currency} ${input.budget}, flag the padded line(s) with a realistic reduction so the organizer saves money where possible.
- Missing items requested in the brief (e.g., ${input.setting} weather backup, ${input.avAndLivestream}, ${input.photography}, parking=${input.parkingNeeded}, security=${input.securityNeeded}, accessibility="${input.accessibilityNeeds}")
- Tight transitions or missing setup/registration time

Do NOT check budget addition or schedule time overlaps — plain Python code already checked those.
Provide 2-4 factual "reasoningSteps" showing what you checked and why you flagged or approved the plan.
Keep every issue concrete: 1 short sentence for "problem", 1 short sentence for "fix".
On Round 1: If Python flagged issues OR you find practical gaps, set "approved": false and "sendBackToWorkhorse": true with 1-3 concrete issues.
On Round 2+: If Python issues are 0 and the major gaps were resolved, set "approved": true, "sendBackToWorkhorse": false, and "issues": [].

Return ONLY valid JSON:
{
  "approved": boolean,
  "reasoningSteps": ["string", "string"],
  "issues": [
    {
      "id": "da-1",
      "problem": "string",
      "fix": "string"
    }
  ],
  "sendBackToWorkhorse": boolean,
  "revisionBrief": "string (1 plain sentence)"
}`;

  const userPrompt = `Audit Round ${round}:
${summarizeInputBrief(input)}

Code Validator Findings (budget sum & schedule overlaps):
${
  pythonIssues.length > 0
    ? pythonIssues.map((p, i) => `${i + 1}. ${p.problem} -> ${p.fix}`).join("\n")
    : "Passed (budget sum within limit, no schedule overlaps)."
}

Plan v${plan.version}:
${JSON.stringify(plan)}`;

  const { data, modelUsed } = await callGeminiJson<DevilsAdvocateOutput>({
    systemPrompt,
    userPrompt,
    temperature: 0.2,
  });

  const aiIssues: AuditIssue[] = Array.isArray(data.issues)
    ? data.issues
        .filter((i) => i?.problem && i?.fix)
        .map((issue, idx) => ({
          id: issue.id || `da-${round}-${idx + 1}`,
          problem: issue.problem,
          fix: issue.fix,
          source: "DevilsAdvocate",
        }))
    : [];

  const mergedIssues = [...pythonIssues, ...aiIssues];
  const hasCodeIssues = pythonIssues.length > 0;
  const shouldSendBack =
    hasCodeIssues ||
    (round === 1 && mergedIssues.length > 0 && !data.approved) ||
    data.sendBackToWorkhorse === true;

  const approved = !hasCodeIssues && !shouldSendBack && Boolean(data.approved);

  const codeReasoning =
    pythonIssues.length > 0
      ? `Code checks flagged ${pythonIssues.length} budget/schedule issue(s).`
      : "Code checks confirmed budget total is within cap and schedule has no overlaps.";

  const normalized: DevilsAdvocateOutput = {
    approved,
    reasoningSteps: [
      codeReasoning,
      ...(Array.isArray(data.reasoningSteps)
        ? data.reasoningSteps.filter(Boolean)
        : []),
    ],
    issues: approved ? [] : mergedIssues,
    sendBackToWorkhorse: !approved,
    revisionBrief:
      data.revisionBrief ||
      (approved
        ? "Everything looks solid. Plan approved."
        : "Sent flagged items back to refine the next draft."),
  };

  return { output: normalized, modelUsed };
}
