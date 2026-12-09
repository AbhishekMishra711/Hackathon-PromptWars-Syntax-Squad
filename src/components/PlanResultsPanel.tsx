"use client";

import { useState } from "react";
import {
  AgentPipelinePanel,
  DiffAndIssuesBlock,
} from "@/components/AgentPipelinePanel";
import { exportPlanAsDocx, exportPlanAsPdf } from "@/lib/exporters";
import type {
  AgentLogEntry,
  AgentName,
  DevilsAdvocateOutput,
  EventInput,
  EventPlan,
  PriceBasis,
  VendorCategoryResult,
} from "@/types/planner";

type WorkspaceSection =
  | "overview"
  | "schedule"
  | "budget"
  | "checklist"
  | "vendors"
  | "agent-log";

interface PlanResultsPanelProps {
  input: EventInput;
  plans: EventPlan[];
  selectedVersionIndex: number;
  onSelectVersion: (idx: number) => void;
  onToggleChecklist: (planIdx: number, itemId: string) => void;
  vendors: VendorCategoryResult[];
  critiques: DevilsAdvocateOutput[];
  logs: AgentLogEntry[];
  activeAgent: {
    name: AgentName;
    role: string;
    message: string;
    startedAt: number;
  } | null;
  onEditBrief: () => void;
}

// Controlled muted supporting palette (sage, ochre, slate blue, charcoal, warm stone)
const SEGMENT_COLORS = [
  "#3E5C76", // Slate blue
  "#4D7259", // Sage green
  "#B5822A", // Ochre
  "#2F2D29", // Charcoal
  "#7B746A", // Stone
  "#A69F91", // Warm sand
  "#C8C1B3", // Light stone
];

function formatMoney(amount: number, currency: EventInput["currency"]) {
  const symbol = currency === "INR" ? "₹" : "$";
  return `${symbol}${amount.toLocaleString("en-IN")}`;
}

function basisBadgeStyle(basis: PriceBasis) {
  switch (basis) {
    case "user-quote":
      return {
        label: "your vendor",
        cls: "bg-[#EBF2ED] text-[#4D7259] border-[#C6D8CC]",
      };
    case "sourced":
      return {
        label: "sourced",
        cls: "bg-[#EAF0F5] text-[#3E5C76] border-[#C5D5E3]",
      };
    default:
      return {
        label: "estimate",
        cls: "bg-[#F7EFE1] text-[#8F641D] border-[#E4D1AD]",
      };
  }
}

export function PlanResultsPanel({
  input,
  plans,
  selectedVersionIndex,
  onSelectVersion,
  onToggleChecklist,
  vendors,
  critiques,
  logs,
  activeAgent,
  onEditBrief,
}: PlanResultsPanelProps) {
  const [section, setSection] = useState<WorkspaceSection>("overview");
  const [exportOpen, setExportOpen] = useState(false);

  const plan = plans[selectedVersionIndex];
  if (!plan) return null;

  const completedCount = plan.checklist.filter((c) => c.completed).length;
  const remaining = input.budget - plan.totalAllocated;
  const isOverBudget = plan.totalAllocated > input.budget;
  const latestCritique = critiques[critiques.length - 1] ?? null;
  const openIssuesCount = latestCritique ? latestCritique.issues.length : 0;

  const navItems: Array<{ id: WorkspaceSection; label: string; meta?: string }> = [
    { id: "overview", label: "Overview" },
    { id: "schedule", label: "Schedule", meta: String(plan.schedule.length) },
    { id: "budget", label: "Budget", meta: formatMoney(plan.totalAllocated, input.currency) },
    {
      id: "checklist",
      label: "Checklist",
      meta: `${completedCount}/${plan.checklist.length}`,
    },
    { id: "vendors", label: "Vendors", meta: String(vendors.length) },
    { id: "agent-log", label: "Agent Log", meta: String(logs.length) },
  ];

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden rounded-[6px] border border-[#D8D1C3] bg-[#FBF9F4]">
      {/* Left Sidebar Navigation */}
      <aside className="flex w-56 shrink-0 flex-col justify-between border-r border-[#D8D1C3] bg-[#F6F3EC] p-3">
        <div className="space-y-4">
          <div className="px-2 pt-1">
            <div className="font-serif text-base font-medium text-[#1A1A1A]">
              {input.eventType}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#5C574F]">
              {input.date} · {input.guests} guests
            </div>
          </div>

          {plans.length > 1 && (
            <div className="px-2">
              <div className="mb-1 text-[11px] text-[#5C574F]">Draft Version</div>
              <div className="grid grid-cols-2 rounded-[4px] border border-[#D8D1C3] bg-[#FBF9F4] p-0.5">
                {plans.map((p, idx) => (
                  <button
                    key={p.version}
                    type="button"
                    onClick={() => onSelectVersion(idx)}
                    className={`rounded-[3px] py-1 font-mono text-xs ${
                      idx === selectedVersionIndex
                        ? "bg-[#1A1A1A] text-[#FBF9F4]"
                        : "text-[#5C574F] hover:text-[#1A1A1A]"
                    }`}
                  >
                    v{p.version}
                  </button>
                ))}
              </div>
            </div>
          )}

          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex w-full items-center justify-between rounded-[4px] px-2.5 py-2 text-left text-xs font-medium ${
                    active
                      ? "border border-[#D8D1C3] bg-[#FBF9F4] text-[#1A1A1A]"
                      : "border border-transparent text-[#5C574F] hover:text-[#1A1A1A]"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.meta && (
                    <span className="font-mono text-[11px] text-[#5C574F]">
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Actions: Export + Edit Brief */}
        <div className="space-y-2 border-t border-[#D8D1C3] pt-3">
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              className="flex w-full items-center justify-between rounded-[4px] bg-[#D9481C] px-3 py-2 text-xs font-medium text-[#FBF9F4] hover:bg-[#B83B15]"
            >
              <span>Export</span>
              <span className="font-mono">{exportOpen ? "^" : "v"}</span>
            </button>

            {exportOpen && (
              <div className="mt-1 rounded-[4px] border border-[#D8D1C3] bg-[#FBF9F4] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    void exportPlanAsDocx(input, plan, vendors);
                  }}
                  className="block w-full rounded-[3px] px-2.5 py-1.5 text-left text-[#1A1A1A] hover:bg-[#F6F3EC]"
                >
                  Word (.docx)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    exportPlanAsPdf(input, plan, vendors);
                  }}
                  className="block w-full rounded-[3px] px-2.5 py-1.5 text-left text-[#1A1A1A] hover:bg-[#F6F3EC]"
                >
                  PDF (.pdf)
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onEditBrief}
            className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#FBF9F4] px-3 py-1.5 text-xs font-medium text-[#1A1A1A] hover:border-[#1A1A1A]"
          >
            Back &amp; Edit Brief
          </button>
        </div>
      </aside>

      {/* Main Content Area (internally scrollable only if needed) */}
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        {section === "overview" && (
          <div className="space-y-6">
            <div className="border-b border-[#D8D1C3] pb-3">
              <h2 className="font-serif text-xl font-medium text-[#1A1A1A]">
                Overview · v{plan.version}
              </h2>
              <p className="mt-1 text-sm text-[#5C574F]">{plan.summary}</p>
            </div>

            {/* Compact Summary Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] p-3">
                <div className="text-[11px] text-[#5C574F]">Total Budget</div>
                <div className="mt-1 font-mono text-base font-medium text-[#1A1A1A]">
                  {formatMoney(input.budget, input.currency)}
                </div>
              </div>
              <div className="rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] p-3">
                <div className="text-[11px] text-[#5C574F]">Planned Spend</div>
                <div
                  className={`mt-1 font-mono text-base font-medium ${
                    isOverBudget ? "text-[#D9481C]" : "text-[#3E5C76]"
                  }`}
                >
                  {formatMoney(plan.totalAllocated, input.currency)}
                </div>
              </div>
              <div className="rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] p-3">
                <div className="text-[11px] text-[#5C574F]">Remaining</div>
                <div
                  className={`mt-1 font-mono text-base font-medium ${
                    remaining < 0 ? "text-[#D9481C]" : "text-[#4D7259]"
                  }`}
                >
                  {formatMoney(remaining, input.currency)}
                </div>
              </div>
              <div className="rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] p-3">
                <div className="text-[11px] text-[#5C574F]">Tasks</div>
                <div className="mt-1 font-mono text-base font-medium text-[#1A1A1A]">
                  {completedCount}/{plan.checklist.length}
                </div>
              </div>
              <div className="rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] p-3">
                <div className="text-[11px] text-[#5C574F]">Open Issues</div>
                <div
                  className={`mt-1 font-mono text-base font-medium ${
                    openIssuesCount > 0 ? "text-[#D9481C]" : "text-[#4D7259]"
                  }`}
                >
                  {openIssuesCount}
                </div>
              </div>
            </div>

            {/* Event Brief Specs */}
            <div className="rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] p-4 text-xs">
              <div className="mb-2 font-medium text-[#1A1A1A]">
                Confirmed Event Parameters
              </div>
              <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-[#5C574F] sm:grid-cols-2">
                <div>
                  Location:{" "}
                  <span className="text-[#1A1A1A]">{input.location}</span>
                </div>
                <div>
                  Hours:{" "}
                  <span className="font-mono text-[#1A1A1A]">
                    {input.startTime}–{input.endTime} ({input.durationHours}h)
                  </span>
                </div>
                <div>
                  Setting:{" "}
                  <span className="text-[#1A1A1A]">
                    {input.setting} (
                    {input.venueBooked ? "Venue booked" : "Venue needed"})
                  </span>
                </div>
                <div>
                  Catering:{" "}
                  <span className="text-[#1A1A1A]">
                    {input.foodType} ({input.mealsNeeded.join(", ") || "None"})
                  </span>
                </div>
                <div>
                  Seating &amp; AV:{" "}
                  <span className="text-[#1A1A1A]">
                    {input.seatingStyle} · {input.avAndLivestream}
                  </span>
                </div>
                <div>
                  Staff &amp; Logistics:{" "}
                  <span className="text-[#1A1A1A]">
                    {input.volunteersCount} staff ·{" "}
                    {input.securityNeeded ? "Security" : "No security"} ·{" "}
                    {input.parkingNeeded ? "Parking" : "No parking"}
                  </span>
                </div>
              </div>
            </div>

            {/* Revision Diff + Flagged Issues */}
            <DiffAndIssuesBlock
              plans={plans}
              critiques={critiques}
              currency={input.currency}
            />
          </div>
        )}

        {section === "schedule" && (
          <div>
            <div className="mb-4 border-b border-[#D8D1C3] pb-3">
              <h2 className="font-serif text-xl font-medium text-[#1A1A1A]">
                Schedule
              </h2>
              <p className="mt-0.5 text-xs text-[#5C574F]">
                Timeline verified for zero overlapping slots.
              </p>
            </div>

            <ol className="relative ml-2 space-y-5 border-l border-[#D8D1C3] pl-6">
              {plan.schedule.map((item) => (
                <li key={item.id} className="relative">
                  <span className="absolute -left-[29px] top-1.5 h-2 w-2 rounded-[2px] border border-[#3E5C76] bg-[#FBF9F4]" />
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-[#3E5C76]">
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
          </div>
        )}

        {section === "budget" && (
          <div className="space-y-5">
            <div className="border-b border-[#D8D1C3] pb-3">
              <h2 className="font-serif text-xl font-medium text-[#1A1A1A]">
                Budget Split
              </h2>
              <p className="mt-0.5 text-xs text-[#5C574F]">
                Totals checked in Python code. Any unconfirmed allocation is
                marked estimate.
              </p>
            </div>

            {/* Stacked Horizontal Bar */}
            <div>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-[#1A1A1A]">
                  Category Share
                </span>
                <span
                  className={`font-mono ${
                    isOverBudget
                      ? "font-medium text-[#D9481C]"
                      : "text-[#5C574F]"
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
                    : "border-[#D8D1C3] bg-[#EAE4D7]"
                }`}
              >
                <div className="animate-bar-fill flex h-full w-full">
                  {plan.budgetSplit.map((b, i) => {
                    const denom = Math.max(input.budget, plan.totalAllocated);
                    const widthPct = denom > 0 ? (b.allocatedAmount / denom) * 100 : 0;
                    return (
                      <div
                        key={b.id}
                        style={{
                          width: `${Math.max(1.5, widthPct)}%`,
                          backgroundColor: isOverBudget
                            ? "#D9481C"
                            : SEGMENT_COLORS[i % SEGMENT_COLORS.length],
                          opacity: isOverBudget
                            ? Math.max(0.45, 1 - i * 0.1)
                            : 1,
                        }}
                        className="h-full border-r border-[#FBF9F4] last:border-r-0 transition-all duration-500"
                        title={`${b.category}: ${formatMoney(b.allocatedAmount, input.currency)}`}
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
                    <th className="px-3.5 py-2.5">Basis</th>
                    <th className="px-3.5 py-2.5">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DFD3] text-xs">
                  {plan.budgetSplit.map((item, i) => {
                    const badge = basisBadgeStyle(item.priceBasis);
                    return (
                      <tr key={item.id} className="bg-[#FBF9F4]">
                        <td className="px-3.5 py-2.5 font-medium text-[#1A1A1A]">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-[2px]"
                              style={{
                                backgroundColor: isOverBudget
                                  ? "#D9481C"
                                  : SEGMENT_COLORS[i % SEGMENT_COLORS.length],
                              }}
                            />
                            {item.category}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono text-[#1A1A1A]">
                          {formatMoney(item.allocatedAmount, input.currency)}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={`inline-block rounded-[3px] border px-1.5 py-0.5 text-[11px] ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-[#5C574F]">
                          {item.rationale}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t border-[#1A1A1A] bg-[#F6F3EC] text-xs font-medium text-[#1A1A1A]">
                  <tr>
                    <td className="px-3.5 py-2.5">Total Planned</td>
                    <td
                      className={`px-3.5 py-2.5 text-right font-mono ${
                        isOverBudget ? "text-[#D9481C]" : "text-[#1A1A1A]"
                      }`}
                    >
                      {formatMoney(plan.totalAllocated, input.currency)}
                    </td>
                    <td className="px-3.5 py-2.5" />
                    <td className="px-3.5 py-2.5 font-mono font-normal">
                      {isOverBudget ? (
                        <span className="text-[#D9481C]">
                          Over by{" "}
                          {formatMoney(Math.abs(remaining), input.currency)}
                        </span>
                      ) : (
                        <span className="text-[#4D7259]">
                          Remaining: {formatMoney(remaining, input.currency)}
                        </span>
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {section === "checklist" && (
          <div>
            <div className="mb-4 flex items-baseline justify-between border-b border-[#D8D1C3] pb-3">
              <div>
                <h2 className="font-serif text-xl font-medium text-[#1A1A1A]">
                  Checklist
                </h2>
                <p className="mt-0.5 text-xs text-[#5C574F]">
                  Mark tasks complete as you prepare.
                </p>
              </div>
              <span className="font-mono text-xs font-medium text-[#1A1A1A]">
                {completedCount} of {plan.checklist.length} done
              </span>
            </div>

            <div className="divide-y divide-[#E5DFD3] rounded-[4px] border border-[#D8D1C3] bg-[#FBF9F4]">
              {plan.checklist.map((item) => {
                const phaseColor =
                  item.phase === "Day-Of"
                    ? "bg-[#EAF0F5] text-[#3E5C76]"
                    : item.phase === "Post-Event"
                      ? "bg-[#EBF2ED] text-[#4D7259]"
                      : "bg-[#F7EFE1] text-[#8F641D]";
                return (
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
                      className="mt-0.5 h-4 w-4 rounded-[3px] accent-[#4D7259]"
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
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5C574F]">
                        <span
                          className={`rounded-[3px] px-1.5 py-0.5 text-[11px] ${phaseColor}`}
                        >
                          {item.phase}
                        </span>
                        <span className="font-mono">{item.deadline}</span>
                        <span>{item.owner}</span>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {section === "vendors" && (
          <div className="space-y-4">
            <div className="border-b border-[#D8D1C3] pb-3">
              <h2 className="font-serif text-xl font-medium text-[#1A1A1A]">
                Vendors &amp; Sources
              </h2>
              <p className="mt-0.5 text-xs text-[#5C574F]">
                Confirmed quotes from you or sourced from web search near{" "}
                {input.location}.
              </p>
            </div>

            {vendors.length === 0 ? (
              <p className="text-sm text-[#5C574F]">
                No vendor search items were recorded for this event.
              </p>
            ) : (
              <div className="space-y-4">
                {vendors.map((cat) => (
                  <div
                    key={cat.itemId}
                    className="rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] p-4"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-medium text-[#1A1A1A]">
                        {cat.itemName}{" "}
                        <span className="text-xs font-normal text-[#5C574F]">
                          ({cat.category})
                        </span>
                      </h3>
                      <span
                        className={`rounded-[3px] px-2 py-0.5 text-[11px] ${
                          cat.mode === "user-vendor"
                            ? "bg-[#EBF2ED] text-[#4D7259]"
                            : "bg-[#EAF0F5] text-[#3E5C76]"
                        }`}
                      >
                        {cat.mode === "user-vendor"
                          ? "Your vendor"
                          : "Web search"}
                      </span>
                    </div>

                    {cat.suggestions.length === 0 ? (
                      <p className="mt-2 text-xs text-[#5C574F]">
                        {cat.searchNote ||
                          "No search results found — price not found, please confirm with the vendor."}
                      </p>
                    ) : (
                      <ul className="mt-2.5 space-y-2">
                        {cat.suggestions.map((v, idx) => (
                          <li
                            key={idx}
                            className="rounded-[4px] border border-[#E2DDD1] bg-[#FBF9F4] p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="font-medium text-[#1A1A1A]">
                                {v.vendorName}
                              </span>
                              <span className="font-mono text-[#1A1A1A]">
                                {v.priceRange}
                                {v.isEstimate && (
                                  <span className="ml-1.5 rounded-[3px] bg-[#F7EFE1] px-1.5 py-0.5 font-sans text-[10px] text-[#8F641D]">
                                    estimate
                                  </span>
                                )}
                              </span>
                            </div>

                            {v.sourceUrl ? (
                              <a
                                href={v.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-1 inline-block break-all text-[11px] text-[#3E5C76] underline"
                              >
                                {v.sourceTitle || v.sourceUrl}
                              </a>
                            ) : (
                              <div className="mt-1 text-[11px] text-[#5C574F]">
                                {v.sourceTitle}
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {section === "agent-log" && (
          <AgentPipelinePanel
            activeAgent={activeAgent}
            logs={logs}
            plans={plans}
            critiques={critiques}
            currency={input.currency}
            showDiffSection={true}
          />
        )}
      </div>
    </div>
  );
}
