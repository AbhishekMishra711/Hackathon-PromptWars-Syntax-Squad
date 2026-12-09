import { callGeminiJson } from "@/lib/gemini";
import { computeDaysUntil, runDeterministicPlanChecks } from "@/lib/validation";
import type {
  AuditIssue,
  DevilsAdvocateOutput,
  EventInput,
  EventPlan,
  MastermindOutput,
} from "@/types/planner";

export async function runMastermindAgent(
  input: EventInput
): Promise<{ output: MastermindOutput; modelUsed: string }> {
  const daysUntilEvent = computeDaysUntil(input.date);
  const perGuestBudget = Math.round(input.budget / Math.max(1, input.guests));

  const systemPrompt = `You are MASTERMIND, the Strategic Event Architect in a 3-agent team (Mastermind, Workhorse, Devil's Advocate).
Your job is ONLY to analyze the event requirements, calculate operational constraints, and break the planning down into 5-6 concrete tasks assigned to Workhorse.
Return ONLY valid JSON matching this exact schema:
{
  "strategySummary": "string (2-3 crisp sentences)",
  "perGuestBudget": number,
  "daysUntilEvent": number,
  "constraints": ["string", "string", "string", "string"],
  "tasks": [
    {
      "id": "task-1",
      "title": "string",
      "assignedTo": "Workhorse",
      "category": "Schedule" | "Budget" | "Checklist" | "Risk",
      "priority": "High" | "Medium" | "Low",
      "instructions": "string (specific actionable brief for Workhorse)"
    }
  ]
}`;

  const userPrompt = `Event Details:
- Event Type: ${input.eventType}
- Event Date: ${input.date} (${daysUntilEvent} days from today)
- Total Budget: ${input.currency} ${input.budget}
- Number of Guests: ${input.guests} (approx ${input.currency} ${perGuestBudget} per guest)
- Extra Notes: ${input.notes?.trim() || "None provided"}

Break this event down into clear constraints and 5-6 assigned tasks for Workhorse covering Schedule, Budget Split, Checklist, and Risk Mitigation.`;

  const { data, modelUsed } = await callGeminiJson<MastermindOutput>({
    systemPrompt,
    userPrompt,
    temperature: 0.35,
  });

  const normalized: MastermindOutput = {
    strategySummary: data.strategySummary || "Strategic event breakdown ready.",
    perGuestBudget,
    daysUntilEvent,
    constraints: Array.isArray(data.constraints) ? data.constraints : [],
    tasks: Array.isArray(data.tasks)
      ? data.tasks.map((t, idx) => ({
          id: t.id || `task-${idx + 1}`,
          title: t.title || `Task ${idx + 1}`,
          assignedTo: "Workhorse",
          category: t.category || "Checklist",
          priority: t.priority || "High",
          instructions: t.instructions || "",
        }))
      : [],
  };

  return { output: normalized, modelUsed };
}

export async function runWorkhorseAgent(
  input: EventInput,
  mastermind: MastermindOutput,
  revisionContext?: {
    previousPlan: EventPlan;
    critique: DevilsAdvocateOutput;
    version: number;
  }
): Promise<{ output: EventPlan; modelUsed: string }> {
  const version = revisionContext ? revisionContext.version : 1;

  const systemPrompt = `You are WORKHORSE, the Execution Specialist in a 3-agent team (Mastermind, Workhorse, Devil's Advocate).
Your job is to execute every task assigned by Mastermind and produce a concrete, practical Schedule, Budget Split, and Checklist.
CRITICAL RULES:
1. Total of all "allocatedAmount" in budgetSplit MUST be <= ${input.budget} (${input.currency}). Include a Contingency / Emergency Buffer category (8-12%).
2. Every schedule item MUST use strict 24-hour "HH:MM" strings for startTime and endTime (e.g., "09:00" to "09:45"), in chronological order, with ZERO overlapping times and realistic transition/setup buffers.
3. Checklist must have 8-12 specific items across "Pre-Event", "Day-Of", and "Post-Event".
4. If Devil's Advocate sent work back with issues, fix EVERY single issue and list what you changed in "changesApplied".

Return ONLY valid JSON matching this exact schema:
{
  "version": ${version},
  "summary": "string",
  "schedule": [
    { "id": "sch-1", "startTime": "09:00", "endTime": "09:30", "title": "string", "owner": "string", "notes": "string" }
  ],
  "budgetSplit": [
    { "id": "bud-1", "category": "string", "allocatedAmount": number, "percentage": number, "rationale": "string" }
  ],
  "totalAllocated": number,
  "checklist": [
    { "id": "chk-1", "task": "string", "phase": "Pre-Event" | "Day-Of" | "Post-Event", "deadline": "string", "priority": "Critical" | "High" | "Medium", "owner": "string" }
  ],
  "changesApplied": ["string"]
}`;

  const userPrompt = revisionContext
    ? `REVISION REQUEST (Version ${version}):
Devil's Advocate REJECTED Version ${revisionContext.previousPlan.version} and sent it back!
Fix ALL issues below without breaking budget limits or schedule order.

Event Inputs:
- Event Type: ${input.eventType}
- Date: ${input.date} (${mastermind.daysUntilEvent} days out)
- Budget Cap: ${input.currency} ${input.budget}
- Guests: ${input.guests}
- Notes: ${input.notes?.trim() || "None"}

Devil's Advocate Critique (Score: ${revisionContext.critique.readinessScore}/100):
Summary: ${revisionContext.critique.verdictSummary}
Revision Brief: ${revisionContext.critique.revisionBrief}
Issues to Fix:
${revisionContext.critique.issues
  .map(
    (issue, idx) =>
      `${idx + 1}. [${issue.severity} - ${issue.area}] ${issue.description} -> FIX: ${issue.fixInstruction}`
  )
  .join("\n")}

Previous Draft (v${revisionContext.previousPlan.version}):
${JSON.stringify(revisionContext.previousPlan)}`
    : `INITIAL EXECUTION (Version 1):
Event Inputs:
- Event Type: ${input.eventType}
- Date: ${input.date} (${mastermind.daysUntilEvent} days out)
- Budget Cap: ${input.currency} ${input.budget}
- Guests: ${input.guests}
- Notes: ${input.notes?.trim() || "None"}

Mastermind Strategy & Constraints:
${mastermind.strategySummary}
Constraints: ${mastermind.constraints.join(" | ")}

Assigned Tasks from Mastermind:
${mastermind.tasks
  .map((t, i) => `${i + 1}. [${t.category} | ${t.priority}] ${t.title}: ${t.instructions}`)
  .join("\n")}

Produce the complete Schedule, Budget Split, and Checklist (set "changesApplied" to []).`;

  const { data, modelUsed } = await callGeminiJson<EventPlan>({
    systemPrompt,
    userPrompt,
    temperature: 0.35,
  });

  const budgetSplit = Array.isArray(data.budgetSplit)
    ? data.budgetSplit.map((b, i) => {
        const amt = Math.max(0, Math.round(Number(b.allocatedAmount) || 0));
        return {
          id: b.id || `bud-${i + 1}`,
          category: b.category || `Category ${i + 1}`,
          allocatedAmount: amt,
          percentage:
            input.budget > 0
              ? Math.round((amt / input.budget) * 1000) / 10
              : 0,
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
    summary: data.summary || `Event execution plan v${version}`,
    schedule: Array.isArray(data.schedule)
      ? data.schedule.map((s, i) => ({
          id: s.id || `sch-${i + 1}`,
          startTime: s.startTime || "09:00",
          endTime: s.endTime || "10:00",
          title: s.title || `Session ${i + 1}`,
          owner: s.owner || "Event Lead",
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
          priority: c.priority || "High",
          owner: c.owner || "Coordinator",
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
  mastermind: MastermindOutput,
  plan: EventPlan,
  round: number
): Promise<{ output: DevilsAdvocateOutput; modelUsed: string }> {
  const deterministicIssues = runDeterministicPlanChecks(input, plan);

  const systemPrompt = `You are DEVIL'S ADVOCATE, a ruthless Quality & Risk Auditor in a 3-agent team (Mastermind, Workhorse, Devil's Advocate).
Your job is to stress-test Workhorse's event plan for hidden mistakes, unrealistic per-guest pricing, missing operational buffers, timing bottlenecks, safety/AV gaps, and forgotten checklist essentials.

Audit rules:
- Check whether food/venue/logistics costs actually make sense for ${input.guests} guests within ${input.currency} ${input.budget}.
- Check if schedule has setup buffer, registration buffer, meal/break buffer, AV mic-check, and pack-up.
- On Round 1: Be genuinely critical! Unless the plan is truly flawless across math, realism, buffers, and logistics, set "approved": false and "sendBackToWorkhorse": true with 2-4 high-impact actionable issues so Workhorse makes v2 much stronger.
- On Round 2+: If all deterministic issues are 0 and major operational risks are resolved, set "approved": true and "sendBackToWorkhorse": false.

Return ONLY valid JSON matching this exact schema:
{
  "approved": boolean,
  "readinessScore": number (0-100),
  "verdictSummary": "string",
  "issues": [
    {
      "id": "ai-1",
      "severity": "Critical" | "Warning",
      "area": "Budget" | "Schedule" | "Checklist" | "Feasibility",
      "description": "string",
      "fixInstruction": "string"
    }
  ],
  "sendBackToWorkhorse": boolean,
  "revisionBrief": "string (clear consolidated directive for Workhorse if rejected, or approval note)"
}`;

  const userPrompt = `Audit Round ${round} for ${input.eventType} (${input.guests} guests, ${input.currency} ${input.budget}, date ${input.date}):

Mastermind Constraints:
${mastermind.constraints.join(" | ")}

Deterministic Code Pre-Checks Found (${deterministicIssues.length} issues):
${
  deterministicIssues.length > 0
    ? deterministicIssues
        .map((d, i) => `${i + 1}. [${d.severity} - ${d.area}] ${d.description}`)
        .join("\n")
    : "None — budget math and time overlap checks passed."
}

Workhorse Plan v${plan.version}:
${JSON.stringify(plan)}`;

  const { data, modelUsed } = await callGeminiJson<DevilsAdvocateOutput>({
    systemPrompt,
    userPrompt,
    temperature: 0.25,
  });

  const aiIssues: AuditIssue[] = Array.isArray(data.issues)
    ? data.issues.map((issue, idx) => ({
        id: issue.id || `ai-${round}-${idx + 1}`,
        severity: issue.severity === "Critical" ? "Critical" : "Warning",
        area: issue.area || "Feasibility",
        description: issue.description || "Potential operational gap.",
        fixInstruction: issue.fixInstruction || "Refine plan details.",
        source: "DevilsAdvocateAI",
      }))
    : [];

  const mergedIssues = [...deterministicIssues, ...aiIssues];
  const hasCriticalDeterministic = deterministicIssues.some(
    (i) => i.severity === "Critical"
  );

  const shouldReject =
    hasCriticalDeterministic ||
    (round === 1 && mergedIssues.length > 0 && !data.approved) ||
    data.sendBackToWorkhorse === true;

  const approved = !hasCriticalDeterministic && !shouldReject && Boolean(data.approved);

  const normalized: DevilsAdvocateOutput = {
    approved,
    readinessScore: Math.min(
      100,
      Math.max(10, Math.round(Number(data.readinessScore) || (approved ? 92 : 64)))
    ),
    verdictSummary:
      data.verdictSummary ||
      (approved
        ? "Plan passed all budget, schedule, and operational risk checks."
        : "Issues detected; sent back to Workhorse for revision."),
    issues: mergedIssues,
    sendBackToWorkhorse: !approved,
    revisionBrief:
      data.revisionBrief ||
      mergedIssues.map((i) => i.fixInstruction).join(" "),
  };

  return { output: normalized, modelUsed };
}
