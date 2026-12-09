import type { EventPlan } from "@/types/planner";

export interface ScheduleDiffItem {
  kind: "unchanged" | "changed" | "added" | "removed";
  oldTime?: string;
  newTime?: string;
  oldTitle?: string;
  newTitle?: string;
  oldNotes?: string;
  newNotes?: string;
}

export interface BudgetDiffItem {
  kind: "unchanged" | "changed" | "added" | "removed";
  category: string;
  oldAmount?: number;
  newAmount?: number;
}

export interface ChecklistDiffItem {
  kind: "added" | "removed";
  task: string;
  phase: string;
}

export interface PlanDiffResult {
  scheduleChanges: ScheduleDiffItem[];
  budgetChanges: BudgetDiffItem[];
  checklistChanges: ChecklistDiffItem[];
}

function norm(str: string): string {
  return str.trim().toLowerCase().replace(/\s+/g, " ");
}

export function computePlanDiff(v1: EventPlan, v2: EventPlan): PlanDiffResult {
  // 1. Budget diff matched by normalized category name
  const budgetChanges: BudgetDiffItem[] = [];
  const v1BudMap = new Map(v1.budgetSplit.map((b) => [norm(b.category), b]));
  const v2BudMap = new Map(v2.budgetSplit.map((b) => [norm(b.category), b]));

  for (const item2 of v2.budgetSplit) {
    const key = norm(item2.category);
    const item1 = v1BudMap.get(key);
    if (!item1) {
      budgetChanges.push({
        kind: "added",
        category: item2.category,
        newAmount: item2.allocatedAmount,
      });
    } else if (item1.allocatedAmount !== item2.allocatedAmount) {
      budgetChanges.push({
        kind: "changed",
        category: item2.category,
        oldAmount: item1.allocatedAmount,
        newAmount: item2.allocatedAmount,
      });
    }
  }

  for (const item1 of v1.budgetSplit) {
    if (!v2BudMap.has(norm(item1.category))) {
      budgetChanges.push({
        kind: "removed",
        category: item1.category,
        oldAmount: item1.allocatedAmount,
      });
    }
  }

  // 2. Schedule diff matched by normalized title first, then unmatched removals/additions
  const scheduleChanges: ScheduleDiffItem[] = [];
  const v1SchMap = new Map(v1.schedule.map((s) => [norm(s.title), s]));
  const v2SchMap = new Map(v2.schedule.map((s) => [norm(s.title), s]));

  for (const s2 of v2.schedule) {
    const key = norm(s2.title);
    const s1 = v1SchMap.get(key);
    const t2 = `${s2.startTime}–${s2.endTime}`;
    if (!s1) {
      scheduleChanges.push({
        kind: "added",
        newTime: t2,
        newTitle: s2.title,
        newNotes: s2.notes,
      });
    } else {
      const t1 = `${s1.startTime}–${s1.endTime}`;
      if (t1 !== t2 || norm(s1.notes) !== norm(s2.notes)) {
        scheduleChanges.push({
          kind: "changed",
          oldTime: t1,
          newTime: t2,
          oldTitle: s1.title,
          newTitle: s2.title,
          oldNotes: s1.notes,
          newNotes: s2.notes,
        });
      }
    }
  }

  for (const s1 of v1.schedule) {
    if (!v2SchMap.has(norm(s1.title))) {
      scheduleChanges.push({
        kind: "removed",
        oldTime: `${s1.startTime}–${s1.endTime}`,
        oldTitle: s1.title,
      });
    }
  }

  // 3. Checklist diff matched by normalized task text
  const checklistChanges: ChecklistDiffItem[] = [];
  const v1ChkSet = new Set(v1.checklist.map((c) => norm(c.task)));
  const v2ChkSet = new Set(v2.checklist.map((c) => norm(c.task)));

  for (const c2 of v2.checklist) {
    if (!v1ChkSet.has(norm(c2.task))) {
      checklistChanges.push({ kind: "added", task: c2.task, phase: c2.phase });
    }
  }

  for (const c1 of v1.checklist) {
    if (!v2ChkSet.has(norm(c1.task))) {
      checklistChanges.push({ kind: "removed", task: c1.task, phase: c1.phase });
    }
  }

  return { scheduleChanges, budgetChanges, checklistChanges };
}
