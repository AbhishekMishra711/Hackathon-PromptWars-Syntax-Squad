"use client";

import { useState } from "react";
import type { EventInput, EventPlan } from "@/types/planner";

interface PlanResultsPanelProps {
  input: EventInput;
  plans: EventPlan[];
  selectedVersionIndex: number;
  onSelectVersion: (idx: number) => void;
  onToggleChecklist: (planIdx: number, itemId: string) => void;
}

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
  const [activeTab, setActiveTab] = useState<"schedule" | "budget" | "checklist">(
    "schedule"
  );

  const plan = plans[selectedVersionIndex];
  if (!plan) return null;

  const completedCount = plan.checklist.filter((c) => c.completed).length;
  const remaining = input.budget - plan.totalAllocated;

  const exportMarkdown = () => {
    const lines = [
      `# ${input.eventType} (v${plan.version})`,
      `Date: ${input.date} | Guests: ${input.guests} | Budget: ${formatMoney(input.budget, input.currency)}`,
      "",
      "## Schedule",
      ...plan.schedule.map(
        (s) => `- ${s.startTime} - ${s.endTime}: ${s.title} (${s.owner}) — ${s.notes}`
      ),
      "",
      "## Budget",
      "| Category | Amount | Share | Notes |",
      "| --- | ---: | ---: | --- |",
      ...plan.budgetSplit.map(
        (b) =>
          `| ${b.category} | ${formatMoney(b.allocatedAmount, input.currency)} | ${b.percentage}% | ${b.rationale} |`
      ),
      `| Total | ${formatMoney(plan.totalAllocated, input.currency)} | - | Remaining: ${formatMoney(remaining, input.currency)} |`,
      "",
      "## Checklist",
      ...plan.checklist.map(
        (c) =>
          `- [${c.completed ? "x" : " "}] [${c.phase}] ${c.task} (Due: ${c.deadline}, Owner: ${c.owner})`
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${input.eventType.toLowerCase().replace(/\s+/g, "-")}-v${plan.version}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-4">
        <div>
          <h2 className="text-base font-semibold text-neutral-900">
            Event Plan (v{plan.version})
          </h2>
          <p className="mt-1 text-xs text-neutral-600">{plan.summary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {plans.length > 1 && (
            <div className="inline-flex rounded-md border border-neutral-200 bg-neutral-50 p-0.5">
              {plans.map((p, idx) => (
                <button
                  key={p.version}
                  type="button"
                  onClick={() => onSelectVersion(idx)}
                  className={`rounded px-2.5 py-1 text-xs font-medium ${
                    idx === selectedVersionIndex
                      ? "bg-blue-600 text-white"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  v{p.version}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={exportMarkdown}
            className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
          >
            Export .md
          </button>
        </div>
      </div>

      {/* Changes applied in v2 */}
      {plan.changesApplied.length > 0 && (
        <div className="mt-4 rounded-md border border-neutral-200 bg-neutral-50 p-3 text-xs">
          <div className="font-semibold text-neutral-900">Fixes applied:</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-neutral-700">
            {plan.changesApplied.map((chg, idx) => (
              <li key={idx}>{chg}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Tabs: Schedule, Budget, Checklist */}
      <div className="mt-4 flex gap-4 border-b border-neutral-200">
        <button
          type="button"
          onClick={() => setActiveTab("schedule")}
          className={`border-b-2 pb-2.5 text-sm font-medium ${
            activeTab === "schedule"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-neutral-600 hover:text-neutral-900"
          }`}
        >
          Schedule ({plan.schedule.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("budget")}
          className={`border-b-2 pb-2.5 text-sm font-medium ${
            activeTab === "budget"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-neutral-600 hover:text-neutral-900"
          }`}
        >
          Budget ({formatMoney(plan.totalAllocated, input.currency)})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("checklist")}
          className={`border-b-2 pb-2.5 text-sm font-medium ${
            activeTab === "checklist"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-neutral-600 hover:text-neutral-900"
          }`}
        >
          Checklist ({completedCount}/{plan.checklist.length})
        </button>
      </div>

      {/* Tab Content */}
      <div className="mt-4">
        {activeTab === "schedule" && (
          <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-md">
            {plan.schedule.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
                  <span className="shrink-0 font-mono text-xs font-semibold text-blue-600">
                    {item.startTime} - {item.endTime}
                  </span>
                  <div>
                    <div className="text-sm font-medium text-neutral-900">
                      {item.title}
                    </div>
                    <p className="text-xs text-neutral-600">{item.notes}</p>
                  </div>
                </div>
                <span className="text-xs text-neutral-500">{item.owner}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === "budget" && (
          <div className="overflow-x-auto rounded-md border border-neutral-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-neutral-50 text-xs font-semibold text-neutral-700">
                <tr className="border-b border-neutral-200">
                  <th className="px-3.5 py-2.5">Category</th>
                  <th className="px-3.5 py-2.5 text-right">Amount</th>
                  <th className="px-3.5 py-2.5 text-right">Share</th>
                  <th className="px-3.5 py-2.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 text-xs">
                {plan.budgetSplit.map((item) => (
                  <tr key={item.id} className="bg-white">
                    <td className="px-3.5 py-2.5 font-medium text-neutral-900">
                      {item.category}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-neutral-900">
                      {formatMoney(item.allocatedAmount, input.currency)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-neutral-600">
                      {item.percentage}%
                    </td>
                    <td className="px-3.5 py-2.5 text-neutral-600">
                      {item.rationale}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-neutral-300 bg-neutral-50 text-xs font-semibold text-neutral-900">
                <tr>
                  <td className="px-3.5 py-2.5">Total Allocated</td>
                  <td className="px-3.5 py-2.5 text-right font-mono">
                    {formatMoney(plan.totalAllocated, input.currency)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right">
                    {input.budget > 0
                      ? `${Math.round((plan.totalAllocated / input.budget) * 100)}%`
                      : "-"}
                  </td>
                  <td className="px-3.5 py-2.5 font-normal text-neutral-600">
                    Remaining: {formatMoney(remaining, input.currency)} (Limit:{" "}
                    {formatMoney(input.budget, input.currency)})
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {activeTab === "checklist" && (
          <div className="divide-y divide-neutral-200 rounded-md border border-neutral-200">
            {plan.checklist.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-start gap-3 p-3 hover:bg-neutral-50"
              >
                <input
                  type="checkbox"
                  checked={Boolean(item.completed)}
                  onChange={() =>
                    onToggleChecklist(selectedVersionIndex, item.id)
                  }
                  className="mt-0.5 h-4 w-4 accent-blue-600"
                />
                <div className="flex-1">
                  <div
                    className={`text-sm ${
                      item.completed
                        ? "text-neutral-400 line-through"
                        : "text-neutral-900"
                    }`}
                  >
                    {item.task}
                  </div>
                  <div className="mt-0.5 text-xs text-neutral-500">
                    {item.phase} · Due {item.deadline} · {item.owner}
                  </div>
                </div>
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
