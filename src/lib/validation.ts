import type { AuditIssue, EventInput, EventPlan } from "@/types/planner";

function parseTimeToMinutes(hhmm: string): number | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function computeDaysUntil(dateStr: string): number {
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return 14;
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Deterministic verification checks for math accuracy, schedule clashes,
 * and checklist coverage so Devil's Advocate catches real structural flaws.
 */
export function runDeterministicPlanChecks(
  input: EventInput,
  plan: EventPlan
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  // 1. Budget math & allocation checks
  const items = Array.isArray(plan.budgetSplit) ? plan.budgetSplit : [];
  const totalAllocated = items.reduce(
    (sum, item) => sum + (Number(item.allocatedAmount) || 0),
    0
  );

  if (items.length < 3) {
    issues.push({
      id: "det-budget-categories",
      severity: "Critical",
      area: "Budget",
      description: `Budget split only has ${items.length} categories, which hides real event costs.`,
      fixInstruction:
        "Break the budget into at least 5 realistic categories including contingency/buffer.",
      source: "DeterministicCheck",
    });
  }

  if (totalAllocated > input.budget) {
    const overBy = totalAllocated - input.budget;
    issues.push({
      id: "det-budget-overspend",
      severity: "Critical",
      area: "Budget",
      description: `Budget overspent by ${input.currency} ${overBy.toLocaleString()} (allocated ${totalAllocated.toLocaleString()} vs limit ${input.budget.toLocaleString()}).`,
      fixInstruction: `Reduce category allocations so totalAllocated is <= ${input.budget}.`,
      source: "DeterministicCheck",
    });
  }

  const hasBuffer = items.some((b) =>
    /buffer|contingency|emergency|misc/i.test(b.category)
  );
  if (!hasBuffer) {
    issues.push({
      id: "det-budget-buffer",
      severity: "Warning",
      area: "Budget",
      description: "No Contingency / Emergency Buffer category found in budget split.",
      fixInstruction:
        "Add a 8%-12% Contingency / Emergency Buffer category inside the total budget.",
      source: "DeterministicCheck",
    });
  }

  // 2. Schedule time format & overlap checks
  const schedule = Array.isArray(plan.schedule) ? plan.schedule : [];
  if (schedule.length < 4) {
    issues.push({
      id: "det-schedule-short",
      severity: "Critical",
      area: "Schedule",
      description: `Schedule only contains ${schedule.length} blocks; missing setup and wrap-up phases.`,
      fixInstruction:
        "Include pre-opening setup, core sessions/activities, breaks, and teardown.",
      source: "DeterministicCheck",
    });
  }

  const parsedSlots = schedule.map((slot) => ({
    slot,
    start: parseTimeToMinutes(slot.startTime),
    end: parseTimeToMinutes(slot.endTime),
  }));

  for (const entry of parsedSlots) {
    if (entry.start === null || entry.end === null) {
      issues.push({
        id: `det-time-format-${entry.slot.id}`,
        severity: "Warning",
        area: "Schedule",
        description: `Schedule item "${entry.slot.title}" has non-standard time (${entry.slot.startTime} - ${entry.slot.endTime}).`,
        fixInstruction: "Use strict 24-hour HH:MM format for all startTime and endTime values.",
        source: "DeterministicCheck",
      });
    } else if (entry.end <= entry.start) {
      issues.push({
        id: `det-time-order-${entry.slot.id}`,
        severity: "Critical",
        area: "Schedule",
        description: `Schedule item "${entry.slot.title}" ends before or when it starts (${entry.slot.startTime} - ${entry.slot.endTime}).`,
        fixInstruction: "Ensure every schedule block has endTime strictly after startTime.",
        source: "DeterministicCheck",
      });
    }
  }

  const validSlots = parsedSlots
    .filter((s): s is { slot: typeof s.slot; start: number; end: number } =>
      s.start !== null && s.end !== null && s.end > s.start
    )
    .sort((a, b) => a.start - b.start);

  for (let i = 1; i < validSlots.length; i++) {
    const prev = validSlots[i - 1];
    const curr = validSlots[i];
    if (curr.start < prev.end) {
      issues.push({
        id: `det-overlap-${i}`,
        severity: "Critical",
        area: "Schedule",
        description: `Timing clash detected: "${prev.slot.title}" (${prev.slot.startTime}-${prev.slot.endTime}) overlaps with "${curr.slot.title}" (${curr.slot.startTime}-${curr.slot.endTime}).`,
        fixInstruction:
          "Adjust start/end times so no two schedule items overlap and add transition buffers.",
        source: "DeterministicCheck",
      });
    }
  }

  // 3. Checklist coverage checks
  const checklist = Array.isArray(plan.checklist) ? plan.checklist : [];
  if (checklist.length < 6) {
    issues.push({
      id: "det-checklist-thin",
      severity: "Warning",
      area: "Checklist",
      description: `Checklist has only ${checklist.length} tasks, which risks forgetting critical logistics.`,
      fixInstruction:
        "Expand checklist to at least 8 actionable tasks spanning Pre-Event, Day-Of, and Post-Event.",
      source: "DeterministicCheck",
    });
  }

  return issues;
}
