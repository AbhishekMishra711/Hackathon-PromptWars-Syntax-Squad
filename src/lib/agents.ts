import { callGeminiJson } from "@/lib/gemini";
import { runPythonValidator } from "@/lib/python-validator";
import type {
  AuditIssue,
  DevilsAdvocateOutput,
  EventInput,
  EventPlan,
  MastermindOutput,
} from "@/types/planner";

function computeDaysUntil(dateStr: string): number {
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return 14;
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export async function runMastermindAgent(
  input: EventInput
): Promise<{ output: MastermindOutput; modelUsed: string }> {
  const daysUntilEvent = computeDaysUntil(input.date);
  const perGuestBudget = Math.round(input.budget / Math.max(1, input.guests));

  const systemPrompt = `You are Mastermind. Break the event into 4-6 clear tasks and assign them to Workhorse.
Keep summary to 1-2 short sentences.
Return ONLY valid JSON:
{
  "summary": "string (1-2 sentences)",
  "tasks": [
    {
      "id": "task-1",
      "title": "string",
      "assignedTo": "Workhorse",
      "category": "Schedule" | "Budget" | "Checklist" | "Risk",
      "instructions": "string (1 sentence)"
    }
  ]
}`;

  const userPrompt = `Event: ${input.eventType}
Date: ${input.date} (${daysUntilEvent} days away)
Budget: ${input.currency} ${input.budget} (${input.currency} ${perGuestBudget} per guest)
Guests: ${input.guests}
Notes: ${input.notes?.trim() || "None"}`;

  const { data, modelUsed } = await callGeminiJson<MastermindOutput>({
    systemPrompt,
    userPrompt,
    temperature: 0.3,
  });

  const normalized: MastermindOutput = {
    summary: data.summary || "Tasks broken down and assigned to Workhorse.",
    perGuestBudget,
    daysUntilEvent,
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
  mastermind: MastermindOutput,
  revisionContext?: {
    previousPlan: EventPlan;
    critique: DevilsAdvocateOutput;
    version: number;
  }
): Promise<{ output: EventPlan; modelUsed: string }> {
  const version = revisionContext ? revisionContext.version : 1;

  const systemPrompt = `You are Workhorse. Complete each task from Mastermind to produce a practical schedule, budget split, and checklist.
Rules:
1. Total of all "allocatedAmount" in budgetSplit MUST be <= ${input.budget} (${input.currency}), and include a Contingency Buffer category (8-12%).
2. Every schedule item MUST use 24-hour "HH:MM" startTime and endTime in chronological order with zero overlaps.
3. Checklist must have 8-10 specific items across "Pre-Event", "Day-Of", and "Post-Event".
4. If fixing issues from Devil's Advocate, fix every single issue and list short 1-line summaries in "changesApplied".
5. Keep summary to 1-2 short sentences.

Return ONLY valid JSON:
{
  "version": ${version},
  "summary": "string (1-2 sentences)",
  "schedule": [
    { "id": "sch-1", "startTime": "09:00", "endTime": "09:30", "title": "string", "owner": "string", "notes": "string" }
  ],
  "budgetSplit": [
    { "id": "bud-1", "category": "string", "allocatedAmount": number, "percentage": number, "rationale": "string" }
  ],
  "totalAllocated": number,
  "checklist": [
    { "id": "chk-1", "task": "string", "phase": "Pre-Event" | "Day-Of" | "Post-Event", "deadline": "string", "owner": "string" }
  ],
  "changesApplied": ["string"]
}`;

  const userPrompt = revisionContext
    ? `Fix Version ${revisionContext.previousPlan.version} for ${input.eventType} (${input.guests} guests, ${input.currency} ${input.budget}, date ${input.date}).
Issues to fix:
${revisionContext.critique.issues
  .map((issue, idx) => `${idx + 1}. Problem: ${issue.problem} | Fix: ${issue.fix}`)
  .join("\n")}

Previous plan:
${JSON.stringify(revisionContext.previousPlan)}`
    : `Create Version 1 for ${input.eventType} (${input.guests} guests, ${input.currency} ${input.budget}, date ${input.date}).
Notes: ${input.notes?.trim() || "None"}
Tasks from Mastermind:
${mastermind.tasks.map((t, i) => `${i + 1}. [${t.category}] ${t.title}: ${t.instructions}`).join("\n")}`;

  const { data, modelUsed } = await callGeminiJson<EventPlan>({
    systemPrompt,
    userPrompt,
    temperature: 0.3,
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
    summary: data.summary || `Event plan v${version}.`,
    schedule: Array.isArray(data.schedule)
      ? data.schedule.map((s, i) => ({
          id: s.id || `sch-${i + 1}`,
          startTime: s.startTime || "09:00",
          endTime: s.endTime || "10:00",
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
  // Budget sum and schedule overlap verification ALWAYS happen in Python code, never in the LLM.
  const pythonIssues =
    precomputedPythonIssues ??
    (await runPythonValidator(input, plan)).issues;

  const systemPrompt = `You are Devil's Advocate. Check the event plan for practical mistakes and missing essentials (unrealistic per-guest food/venue cost, missing setup or AV checks, missing registration or safety items).
Do NOT check budget arithmetic or schedule time overlaps — Python code already verified those.
Keep every issue concise (1 short sentence for "problem", 1 short sentence for "fix").
On Round 1: If there are practical gaps or Python issues, set "approved": false and "sendBackToWorkhorse": true with 2-3 concrete issues.
On Round 2+: If Python issues are 0 and major gaps are fixed, set "approved": true, "sendBackToWorkhorse": false, and "issues": [].

Return ONLY valid JSON:
{
  "approved": boolean,
  "issues": [
    {
      "id": "da-1",
      "problem": "string (what is wrong)",
      "fix": "string (what the fix is)"
    }
  ],
  "sendBackToWorkhorse": boolean,
  "revisionBrief": "string (1 sentence summary)"
}`;

  const userPrompt = `Audit Round ${round} for ${input.eventType} (${input.guests} guests, ${input.currency} ${input.budget}, date ${input.date}).

Python Validator Results (budget sum & schedule overlaps):
${
  pythonIssues.length > 0
    ? pythonIssues.map((p, i) => `${i + 1}. ${p.problem} -> ${p.fix}`).join("\n")
    : "Passed (no budget overspend or schedule overlaps)."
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
  const hasPythonIssues = pythonIssues.length > 0;
  const shouldSendBack =
    hasPythonIssues ||
    (round === 1 && mergedIssues.length > 0 && !data.approved) ||
    data.sendBackToWorkhorse === true;

  const approved = !hasPythonIssues && !shouldSendBack && Boolean(data.approved);

  const normalized: DevilsAdvocateOutput = {
    approved,
    issues: approved ? [] : mergedIssues,
    sendBackToWorkhorse: !approved,
    revisionBrief:
      data.revisionBrief ||
      (approved
        ? "Plan approved."
        : "Fix the listed issues and resubmit."),
  };

  return { output: normalized, modelUsed };
}
