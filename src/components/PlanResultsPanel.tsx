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

const SEGMENT_SHADES = [
  "#1A1A1A",
  "#47433D",
  "#6E685F",
  "#968F83",
  "#B8B1A5",
  "#D4CEC2",
  "#E5E0D5",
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
  const [activeTab, setActiveTab] = useState<"schedule" | "budget" | "checklist">(
    "schedule"
  );

  const plan = plans[selectedVersionIndex];
  if (!plan) return null;

  const completedCount = plan.checklist.filter((c) => c.completed).length;
  const remaining = input.budget - plan.totalAllocated;
  const isOverBudget = plan.totalAllocated > input.budget;

  const exportMarkdown = () => {
    const lines = [
      `# ${input.eventType} — Run-Sheet (v${plan.version})`,
      `Date: ${input.date} | Guests: ${input.guests} | Budget: ${formatMoney(input.budget, input.currency)}`,
      "",
      "## Schedule",
      ...plan.schedule.map(
        (s) =>
          `- ${s.startTime} - ${s.endTime}: ${s.title} (${s.owner}) — ${s.notes}`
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
    a.download = `${input.eventType.toLowerCase().replace(/\s+/g, "-")}-run-sheet-v${plan.version}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="rounded-[6px] border border-[#D8D1C3] bg-[#FBF9F4] p-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D8D1C3] pb-4">
        <div>
          <h2 className="font-serif text-xl font-medium tracking-tight text-[#1A1A1A]">
            Final Run-Sheet · v{plan.version}
          </h2>
          <p className="mt-1 text-sm text-[#5C574F]">{plan.summary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {plans.length > 1 && (
            <div className="inline-flex rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] p-0.5">
              {plans.map((p, idx) => (
                <button
                  key={p.version}
                  type="button"
                  onClick={() => onSelectVersion(idx)}
                  className={`rounded-[3px] px-2.5 py-1 font-mono text-xs ${
                    idx === selectedVersionIndex
                      ? "bg-[#1A1A1A] text-[#F6F3EC]"
                      : "text-[#5C574F] hover:text-[#1A1A1A]"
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
            className="rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-3 py-1.5 text-xs font-medium text-[#1A1A1A] hover:border-[#1A1A1A]"
          >
            Export .md
          </button>
        </div>
      </div>

      {/* Tabs: Schedule, Budget, Checklist */}
      <div className="mt-4 flex gap-6 border-b border-[#D8D1C3]">
        <button
          type="button"
          onClick={() => setActiveTab("schedule")}
          className={`border-b-2 pb-2.5 text-sm font-medium ${
            activeTab === "schedule"
              ? "border-[#1A1A1A] text-[#1A1A1A]"
              : "border-transparent text-[#5C574F] hover:text-[#1A1A1A]"
          }`}
        >
          Schedule
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("budget")}
          className={`border-b-2 pb-2.5 text-sm font-medium ${
            activeTab === "budget"
              ? "border-[#1A1A1A] text-[#1A1A1A]"
              : "border-transparent text-[#5C574F] hover:text-[#1A1A1A]"
          }`}
        >
          Budget
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("checklist")}
          className={`border-b-2 pb-2.5 text-sm font-medium ${
            activeTab === "checklist"
              ? "border-[#1A1A1A] text-[#1A1A1A]"
              : "border-transparent text-[#5C574F] hover:text-[#1A1A1A]"
          }`}
        >
          Checklist
        </button>
      </div>

      {/* Tab Content */}
      <div className="mt-5">
        {activeTab === "schedule" && (
          <ol className="relative ml-2 space-y-5 border-l border-[#D8D1C3] pl-6">
            {plan.schedule.map((item) => (
              <li key={item.id} className="relative">
                <span className="absolute -left-[29px] top-1.5 h-2 w-2 rounded-[2px] border border-[#1A1A1A] bg-[#F6F3EC]" />
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-[#1A1A1A]">
                    {item.startTime} – {item.endTime}
                  </span>
                  <span className="text-xs text-[#5C574F]">{item.owner}</span>
                </div>
                <div className="mt-0.5 text-sm font-medium text-[#1A1A1A]">
                  {item.title}
                </div>
                {item.notes && (
                  <p className="mt-0.5 text-xs leading-relaxed text-[#5C574F]">
                    {item.notes}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}

        {activeTab === "budget" && (
          <div className="space-y-5">
            {/* Single Stacked Horizontal Bar */}
            <div>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-[#1A1A1A]">
                  Allocation Breakdown
                </span>
                <span
                  className={`font-mono ${
                    isOverBudget ? "font-medium text-[#D9481C]" : "text-[#5C574F]"
                  }`}
                >
                  {formatMoney(plan.totalAllocated, input.currency)} /{" "}
                  {formatMoney(input.budget, input.currency)}
                  {isOverBudget ? " (Over budget)" : ""}
                </span>
              </div>

              <div
                className={`flex h-4 w-full overflow-hidden rounded-[4px] border ${
                  isOverBudget
                    ? "border-[#D9481C] bg-[#FDF7F5]"
                    : "border-[#D8D1C3] bg-[#EFEAE0]"
                }`}
              >
                <div className="animate-bar-fill flex h-full w-full">
                  {plan.budgetSplit.map((b, i) => {
                    const widthPct =
                      plan.totalAllocated > 0
                        ? (b.allocatedAmount /
                            Math.max(input.budget, plan.totalAllocated)) *
                          100
                        : 0;
                    return (
                      <div
                        key={b.id}
                        style={{
                          width: `${Math.max(1.5, widthPct)}%`,
                          backgroundColor: isOverBudget
                            ? "#D9481C"
                            : SEGMENT_SHADES[i % SEGMENT_SHADES.length],
                          opacity: isOverBudget ? Math.max(0.45, 1 - i * 0.1) : 1,
                        }}
                        className="h-full border-r border-[#FBF9F4] last:border-r-0 transition-all duration-500"
                        title={`${b.category}: ${formatMoney(b.allocatedAmount, input.currency)} (${b.percentage}%)`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Budget Table */}
            <div className="overflow-x-auto rounded-[4px] border border-[#D8D1C3]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-[#D8D1C3] bg-[#F6F3EC] text-xs font-medium text-[#5C574F]">
                  <tr>
                    <th className="px-3.5 py-2.5">Category</th>
                    <th className="px-3.5 py-2.5 text-right">Amount</th>
                    <th className="px-3.5 py-2.5 text-right">Share</th>
                    <th className="px-3.5 py-2.5">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DFD3] text-xs">
                  {plan.budgetSplit.map((item, i) => (
                    <tr key={item.id} className="bg-[#FBF9F4]">
                      <td className="px-3.5 py-2.5 font-medium text-[#1A1A1A]">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="inline-block h-2 w-2 rounded-[2px]"
                            style={{
                              backgroundColor: isOverBudget
                                ? "#D9481C"
                                : SEGMENT_SHADES[i % SEGMENT_SHADES.length],
                            }}
                          />
                          {item.category}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-[#1A1A1A]">
                        {formatMoney(item.allocatedAmount, input.currency)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-[#5C574F]">
                        {item.percentage}%
                      </td>
                      <td className="px-3.5 py-2.5 text-[#5C574F]">
                        {item.rationale}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-[#1A1A1A] bg-[#F6F3EC] text-xs font-medium text-[#1A1A1A]">
                  <tr>
                    <td className="px-3.5 py-2.5">Total</td>
                    <td
                      className={`px-3.5 py-2.5 text-right font-mono ${
                        isOverBudget ? "text-[#D9481C]" : "text-[#1A1A1A]"
                      }`}
                    >
                      {formatMoney(plan.totalAllocated, input.currency)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono">
                      {input.budget > 0
                        ? `${Math.round((plan.totalAllocated / input.budget) * 100)}%`
                        : "-"}
                    </td>
                    <td className="px-3.5 py-2.5 font-normal text-[#5C574F]">
                      {isOverBudget ? (
                        <span className="font-mono text-[#D9481C]">
                          Over by {formatMoney(Math.abs(remaining), input.currency)}
                        </span>
                      ) : (
                        <span className="font-mono">
                          Unallocated: {formatMoney(remaining, input.currency)}
                        </span>
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {activeTab === "checklist" && (
          <div>
            <div className="mb-3 flex items-baseline justify-between border-b border-[#E5DFD3] pb-2">
              <span className="text-xs font-medium text-[#5C574F]">
                Action Items
              </span>
              <span className="font-mono text-xs font-medium text-[#1A1A1A]">
                {completedCount} of {plan.checklist.length} done
              </span>
            </div>

            <div className="divide-y divide-[#E5DFD3] rounded-[4px] border border-[#D8D1C3] bg-[#FBF9F4]">
              {plan.checklist.map((item) => (
                <label
                  key={item.id}
                  className="flex cursor-pointer items-start gap-3 px-3.5 py-3 hover:bg-[#F6F3EC]"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(item.completed)}
                    onChange={() =>
                      onToggleChecklist(selectedVersionIndex, item.id)
                    }
                    className="mt-0.5 h-4 w-4 rounded-[3px] accent-[#D9481C]"
                  />
                  <div className="flex-1">
                    <div
                      className={`text-sm ${
                        item.completed
                          ? "text-[#5C574F] line-through"
                          : "text-[#1A1A1A]"
                      }`}
                    >
                      {item.task}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[#5C574F]">
                      <span>{item.phase}</span>
                      <span className="font-mono">{item.deadline}</span>
                      <span>{item.owner}</span>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
