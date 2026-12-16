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

function norm(str: string | undefined | null): string {
  return String(str ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

/** Group items by normalized key in FIFO order so duplicate keys are not dropped. */
function buildQueueMap<T>(items: T[], getKey: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = getKey(item);
    const list = map.get(key);
    if (list) {
      list.push(item);
    } else {
      map.set(key, [item]);
    }
  }
  return map;
}

export function computePlanDiff(v1: EventPlan, v2: EventPlan): PlanDiffResult {
  // 1. Budget diff matched by normalized category name
  const budgetChanges: BudgetDiffItem[] = [];
  const v1BudQueues = buildQueueMap(v1.budgetSplit, (b) => norm(b.category));

  for (const item2 of v2.budgetSplit) {
    const queue = v1BudQueues.get(norm(item2.category));
    const item1 = queue?.shift();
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

  for (const remaining of v1BudQueues.values()) {
    for (const item1 of remaining) {
      budgetChanges.push({
        kind: "removed",
        category: item1.category,
        oldAmount: item1.allocatedAmount,
      });
    }
  }

  // 2. Schedule diff matched by normalized title (FIFO for repeated titles)
  const scheduleChanges: ScheduleDiffItem[] = [];
  const v1SchQueues = buildQueueMap(v1.schedule, (s) => norm(s.title));

  for (const s2 of v2.schedule) {
    const queue = v1SchQueues.get(norm(s2.title));
    const s1 = queue?.shift();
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

  for (const remaining of v1SchQueues.values()) {
    for (const s1 of remaining) {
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
