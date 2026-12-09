"use client";

import { useState } from "react";
import {
  CalendarClock,
  CheckSquare,
  Download,
  IndianRupee,
  DollarSign,
  Sparkles,
  Square,
  Check,
} from "lucide-react";
import type { EventInput, EventPlan } from "@/types/planner";

interface PlanResultsPanelProps {
  input: EventInput;
  plans: EventPlan[];
  selectedVersionIndex: number;
  onSelectVersion: (idx: number) => void;
  onToggleChecklist: (planIdx: number, itemId: string) => void;
}

const BAR_COLORS = [
  "bg-indigo-500",
  "bg-sky-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-violet-500",
  "bg-rose-500",
  "bg-teal-500",
];

function formatMoney(amount: number, currency: EventInput["currency"]) {
  const symbol = currency === "INR" ? "₹" : "$";
  return `${symbol}${amount.toLocaleString("en-IN")}`;
}

export function PlanResultsPanel({
  input,
  plans,
  selectedVersionIndex,
  onSelectVersion,
  onToggleChecklist,
}: PlanResultsPanelProps) {
  const [activeTab, setActiveTab] = useState<
    "schedule" | "budget" | "checklist"
  >("schedule");

  const plan = plans[selectedVersionIndex];
  if (!plan) return null;

  const completedCount = plan.checklist.filter((c) => c.completed).length;
  const budgetRemaining = input.budget - plan.totalAllocated;
  const CurrencyIcon = input.currency === "INR" ? IndianRupee : DollarSign;

  const exportMarkdown = () => {
    const lines = [
      `# ${input.eventType} — AI Event Plan (v${plan.version})`,
      `- **Date:** ${input.date}`,
      `- **Guests:** ${input.guests}`,
      `- **Budget:** ${formatMoney(input.budget, input.currency)} (Allocated: ${formatMoney(plan.totalAllocated, input.currency)})`,
      "",
      `## Summary`,
      plan.summary,
      "",
      `## Schedule`,
      ...plan.schedule.map(
        (s) => `- **${s.startTime} - ${s.endTime}** | ${s.title} (${s.owner}) — ${s.notes}`
      ),
      "",
      `## Budget Split`,
      ...plan.budgetSplit.map(
        (b) =>
          `- **${b.category}:** ${formatMoney(b.allocatedAmount, input.currency)} (${b.percentage}%) — ${b.rationale}`
      ),
      "",
      `## Checklist`,
      ...plan.checklist.map(
        (c) =>
          `- [${c.completed ? "x" : " "}] **[${c.phase} | ${c.priority}]** ${c.task} *(Due: ${c.deadline}, Owner: ${c.owner})*`
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${input.eventType.toLowerCase().replace(/\s+/g, "-")}-plan-v${plan.version}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl border border-slate-800/90 bg-slate-950/85 p-5">
      {/* Header + Version Toggle + Export */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-white">
              Event Blueprint · v{plan.version}
            </h2>
            {plan.version > 1 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                <Sparkles className="h-3 w-3" />
                Audited &amp; Refined
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400">{plan.summary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {plans.length > 1 && (
            <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-0.5">
              {plans.map((p, idx) => (
                <button
                  key={p.version}
                  type="button"
                  onClick={() => onSelectVersion(idx)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    idx === selectedVersionIndex
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  v{p.version} {idx === 0 ? "(Draft)" : "(Fixed)"}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={exportMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-indigo-500/60 hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export .md
          </button>
        </div>
      </div>

      {/* Changes Applied Banner for v2+ */}
      {plan.changesApplied.length > 0 && (
        <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
          <div className="text-xs font-semibold text-emerald-300">
            Fixes Applied by Workhorse (after Devil&apos;s Advocate review):
          </div>
          <ul className="mt-1.5 grid grid-cols-1 gap-1 text-xs text-emerald-100/90 md:grid-cols-2">
            {plan.changesApplied.map((chg, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{chg}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Key Metrics */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <div className="text-[11px] text-slate-400">Schedule Blocks</div>
          <div className="mt-0.5 text-lg font-bold text-white">
            {plan.schedule.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <div className="text-[11px] text-slate-400">Budget Allocated</div>
          <div className="mt-0.5 text-lg font-bold text-white">
            {formatMoney(plan.totalAllocated, input.currency)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <div className="text-[11px] text-slate-400">Unallocated Headroom</div>
          <div
            className={`mt-0.5 text-lg font-bold ${
              budgetRemaining >= 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {formatMoney(budgetRemaining, input.currency)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <div className="text-[11px] text-slate-400">Checklist Progress</div>
          <div className="mt-0.5 text-lg font-bold text-white">
            {completedCount}/{plan.checklist.length}
          </div>
        </div>
      </div>

      {/* Output Section Tabs */}
      <div className="mt-5 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("schedule")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "schedule"
              ? "bg-indigo-600 text-white"
              : "bg-slate-900 text-slate-400 hover:text-slate-200"
          }`}
        >
          <CalendarClock className="h-4 w-4" />
          Schedule ({plan.schedule.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("budget")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "budget"
              ? "bg-indigo-600 text-white"
              : "bg-slate-900 text-slate-400 hover:text-slate-200"
          }`}
        >
          <CurrencyIcon className="h-4 w-4" />
          Budget Split ({plan.budgetSplit.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("checklist")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "checklist"
              ? "bg-indigo-600 text-white"
              : "bg-slate-900 text-slate-400 hover:text-slate-200"
          }`}
        >
          <CheckSquare className="h-4 w-4" />
          Checklist ({completedCount}/{plan.checklist.length})
        </button>
      </div>

      {/* Tab Content */}
      <div className="mt-4">
        {activeTab === "schedule" && (
          <div className="space-y-2.5">
            {plan.schedule.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-2 rounded-xl border border-slate-800/80 bg-slate-900/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="shrink-0 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-mono font-semibold text-indigo-300">
                    {item.startTime} – {item.endTime}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-100">
                      {item.title}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {item.notes}
                    </p>
                  </div>
                </div>
                <span className="self-start rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-300 sm:self-center">
                  Owner: {item.owner}
                </span>
              </div>
            ))}
          </div>
        )}

        {activeTab === "budget" && (
          <div className="space-y-4">
            {/* Visual Stacked Bar */}
            <div className="overflow-hidden rounded-full bg-slate-900 p-1">
              <div className="flex h-3 w-full overflow-hidden rounded-full">
                {plan.budgetSplit.map((b, i) => (
                  <div
                    key={b.id}
                    style={{ width: `${Math.max(2, b.percentage)}%` }}
                    className={BAR_COLORS[i % BAR_COLORS.length]}
                    title={`${b.category}: ${b.percentage}%`}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {plan.budgetSplit.map((item, i) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${BAR_COLORS[i % BAR_COLORS.length]}`}
                      />
                      <span className="text-sm font-semibold text-white">
                        {item.category}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-indigo-300">
                      {formatMoney(item.allocatedAmount, input.currency)}{" "}
                      <span className="text-xs font-normal text-slate-400">
                        ({item.percentage}%)
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {item.rationale}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "checklist" && (
          <div className="space-y-2">
            {plan.checklist.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleChecklist(selectedVersionIndex, item.id)}
                className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition ${
                  item.completed
                    ? "border-emerald-500/30 bg-emerald-500/5 opacity-75"
                    : "border-slate-800/80 bg-slate-900/60 hover:border-slate-700"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {item.completed ? (
                    <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  )}
                  <div>
                    <div
                      className={`text-sm font-medium ${
                        item.completed
                          ? "text-slate-400 line-through"
                          : "text-slate-100"
                      }`}
                    >
                      {item.task}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                        {item.phase}
                      </span>
                      <span>Due: {item.deadline}</span>
                      <span>Owner: {item.owner}</span>
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    item.priority === "Critical"
                      ? "bg-rose-500/20 text-rose-300"
                      : item.priority === "High"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {item.priority}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
