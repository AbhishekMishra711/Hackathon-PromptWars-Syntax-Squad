"use client";

import { useEffect, useRef, useState } from "react";
import {
  AgentPipelinePanel,
  DiffAndIssuesBlock,
} from "@/components/AgentPipelinePanel";
import { EventCalendarView } from "@/components/EventCalendarView";
import { ThinkingCard } from "@/components/ThinkingCard";
import { buildGoogleCalendarUrl } from "@/lib/calendar";
import { formatMoney, isSafeHttpUrl } from "@/lib/format";
import type {
  AgentLogEntry,
  AgentName,
  DevilsAdvocateOutput,
  EventInput,
  EventPlan,
  PriceBasis,
  VendorCategoryResult,
} from "@/types/planner";

export type WorkspaceSection =
  | "overview"
  | "schedule"
  | "calendar"
  | "budget"
  | "checklist"
  | "vendors"
  | "view-run";

interface PlanResultsPanelProps {
  input: EventInput;
  plans: EventPlan[];
  selectedVersionIndex: number;
  onSelectVersion: (idx: number) => void;
  onToggleChecklist: (planIdx: number, itemId: string) => void;
  onUpdateBudgetAmount: (
    planIdx: number,
    budgetItemId: string,
    newAmount: number
  ) => void;
  onUpdateVendorEstimate: (itemId: string, newAmount: number) => void;
  vendors: VendorCategoryResult[];
  critiques: DevilsAdvocateOutput[];
  logs: AgentLogEntry[];
  activeAgent: {
    name: AgentName;
    role: string;
    message: string;
    startedAt: number;
  } | null;
  activeSection: WorkspaceSection;
  onChangeSection: (sec: WorkspaceSection) => void;
  isBusy: boolean;
  onEditBrief: () => void;
  onAdjustPlan?: (instruction: string) => Promise<void> | void;
  savedAtLabel?: string | null;
  adjustError?: string | null;
}

const SEGMENT_COLORS = [
  "#1E4EEB", // Royal Blue
  "#F5B027", // Amber Gold
  "#15803D", // Emerald
  "#3B82F6", // Sky Blue
  "#64748B", // Slate
  "#0F1E3D", // Navy
  "#94A3B8", // Cool Gray
];

function basisPill(basis: PriceBasis) {
  switch (basis) {
    case "user-quote":
      return {
        label: "Your vendor",
        cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "sourced":
      return {
        label: "Sourced",
        cls: "bg-blue-50 text-[#1E4EEB] border-blue-200",
      };
    default:
      return {
        label: "Estimate",
        cls: "bg-amber-50 text-amber-800 border-amber-200",
      };
  }
}

export function PlanResultsPanel({
  input,
  plans,
  selectedVersionIndex,
  onSelectVersion,
  onToggleChecklist,
  onUpdateBudgetAmount,
  onUpdateVendorEstimate,
  vendors,
  critiques,
  logs,
  activeAgent,
  activeSection,
  onChangeSection,
  isBusy,
  onEditBrief,
  onAdjustPlan,
  savedAtLabel,
  adjustError,
}: PlanResultsPanelProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const [showBriefDetails, setShowBriefDetails] = useState(false);
  const [adjustPrompt, setAdjustPrompt] = useState("");
  const [openScheduleNotes, setOpenScheduleNotes] = useState<
    Record<string, boolean>
  >({});
  const [openBudgetNotes, setOpenBudgetNotes] = useState<
    Record<string, boolean>
  >({});
  const [phaseFilter, setPhaseFilter] = useState<
    "All" | "Pre-Event" | "Day-Of" | "Post-Event"
  >("All");
  const [userScrolledUp, setUserScrolledUp] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const autoFollowRef = useRef(true);

  const handleWorkspaceScroll = () => {
    const el = scrollContainerRef.current;
    if (!el || activeSection !== "view-run") return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distFromBottom > 72) {
      autoFollowRef.current = false;
      setUserScrolledUp(true);
    } else if (distFromBottom <= 48) {
      autoFollowRef.current = true;
      setUserScrolledUp(false);
    }
  };

  useEffect(() => {
    if (activeSection !== "view-run") {
      autoFollowRef.current = true;
      setUserScrolledUp(false);
      return;
    }
    const el = scrollContainerRef.current;
    if (!el || !autoFollowRef.current) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [logs.length, activeAgent, activeSection]);

  const jumpToLatest = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    autoFollowRef.current = true;
    setUserScrolledUp(false);
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };

  const plan = plans[selectedVersionIndex] ?? plans[0] ?? null;

  const completedCount = plan
    ? plan.checklist.filter((c) => c.completed).length
    : 0;
  const remaining = plan ? input.budget - plan.totalAllocated : input.budget;
  const isOverBudget = plan ? plan.totalAllocated > input.budget : false;
  const firstPlan = plans[0] ?? null;
  const savedVsV1 =
    firstPlan && plan && plans.length > 1
      ? firstPlan.totalAllocated - plan.totalAllocated
      : 0;

  const navItems: Array<{ id: WorkspaceSection; label: string; meta?: string }> = [
    { id: "overview", label: "Overview" },
    {
      id: "schedule",
      label: "Schedule",
      meta: plan ? String(plan.schedule.length) : "—",
    },
    {
      id: "calendar",
      label: "Calendar",
      meta: input.date,
    },
    {
      id: "budget",
      label: "Budget",
      meta: plan ? formatMoney(plan.totalAllocated, input.currency) : "—",
    },
    {
      id: "checklist",
      label: "Checklist",
      meta: plan ? `${completedCount}/${plan.checklist.length}` : "—",
    },
    { id: "vendors", label: "Vendors", meta: String(vendors.length) },
    { id: "view-run", label: "View Run", meta: isBusy ? "Live" : String(logs.length) },
  ];

  const filteredChecklist = plan
    ? plan.checklist.filter(
        (c) => phaseFilter === "All" || c.phase === phaseFilter
      )
    : [];

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white md:flex-row">
      {/* Left Sidebar Navigation */}
      <aside className="flex shrink-0 flex-col justify-between border-b border-slate-200 bg-slate-50/70 p-3 md:w-60 md:border-b-0 md:border-r">
        <div className="space-y-4">
          <div className="px-2 pt-1">
            <div className="truncate text-sm font-semibold text-[#0F1E3D]">
              {input.eventType}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-500">
              {input.date} · {input.guests} guests
            </div>
          </div>

          {plans.length > 1 && (
            <div className="px-2">
              <div className="mb-1 text-[11px] font-medium text-slate-500">
                Draft Version
              </div>
              <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
                {plans.map((p, idx) => (
                  <button
                    key={p.version}
                    type="button"
                    onClick={() => onSelectVersion(idx)}
                    className={`flex-1 rounded-md py-1 font-mono text-xs transition ${
                      idx === selectedVersionIndex
                        ? "bg-[#1E4EEB] text-white"
                        : "text-slate-600 hover:text-[#0F1E3D]"
                    }`}
                  >
                    v{p.version}
                  </button>
                ))}
              </div>
            </div>
          )}

          <nav
            aria-label="Event plan sections"
            className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible"
          >
            {navItems.map((item) => {
              const active = activeSection === item.id;
              const disabled = !plan && item.id !== "view-run";
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  aria-current={active ? "page" : undefined}
                  onClick={() => onChangeSection(item.id)}
                  className={`flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30 disabled:opacity-40 ${
                    active
                      ? "bg-[#1E4EEB] text-white"
                      : "text-slate-600 hover:bg-white hover:text-[#0F1E3D]"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.meta && (
                    <span
                      className={`font-mono text-[11px] ${
                        active ? "text-blue-100" : "text-slate-400"
                      }`}
                    >
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Actions */}
        <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
          {plan && (
            <div className="relative">
              <button
                type="button"
                aria-expanded={exportOpen}
                onClick={() => setExportOpen((v) => !v)}
                className="flex w-full items-center justify-between rounded-lg bg-[#1E4EEB] px-3 py-2 text-xs font-medium text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40"
              >
                <span>Export Run-Sheet</span>
                <span className="font-mono">{exportOpen ? "▴" : "▾"}</span>
              </button>

              {exportOpen && (
                <div className="mt-1 rounded-lg border border-slate-200 bg-white p-1 text-xs">
                  <button
                    type="button"
                    onClick={async () => {
                      setExportOpen(false);
                      const { exportPlanAsDocx } = await import(
                        "@/lib/exporters"
                      );
                      await exportPlanAsDocx(input, plan, vendors);
                    }}
                    className="block w-full rounded-md px-2.5 py-1.5 text-left text-[#0F1E3D] transition hover:bg-blue-50 hover:text-[#1E4EEB]"
                  >
                    Word (.docx)
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setExportOpen(false);
                      const { exportPlanAsPdf } = await import(
                        "@/lib/exporters"
                      );
                      await exportPlanAsPdf(input, plan, vendors);
                    }}
                    className="block w-full rounded-md px-2.5 py-1.5 text-left text-[#0F1E3D] transition hover:bg-blue-50 hover:text-[#1E4EEB]"
                  >
                    PDF (.pdf)
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setExportOpen(false);
                      const { exportPlanAsIcs } = await import(
                        "@/lib/exporters"
                      );
                      exportPlanAsIcs(input, plan);
                    }}
                    className="block w-full rounded-md px-2.5 py-1.5 text-left text-[#0F1E3D] transition hover:bg-blue-50 hover:text-[#1E4EEB]"
                  >
                    Calendar (.ics)
                  </button>
                  <a
                    href={buildGoogleCalendarUrl(input, plan)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setExportOpen(false)}
                    className="block w-full rounded-md px-2.5 py-1.5 text-left text-[#0F1E3D] transition hover:bg-blue-50 hover:text-[#1E4EEB]"
                  >
                    Google Calendar ↗
                  </a>
                </div>
              )}
            </div>
          )}

          {savedAtLabel && (
            <div className="flex items-center justify-between rounded-lg bg-emerald-50/70 px-2.5 py-1 text-[11px] text-emerald-700">
              <span>Auto-saved</span>
              <span className="font-mono">{savedAtLabel}</span>
            </div>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={onEditBrief}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30 disabled:opacity-50"
          >
            Edit Brief
          </button>
        </div>
      </aside>

      {/* Main Workspace Panel */}
      <div
        ref={scrollContainerRef}
        onScroll={handleWorkspaceScroll}
        className="relative min-h-0 flex-1 overflow-y-auto p-5 sm:p-6"
      >
        {activeSection === "overview" && plan && (
          <div className="animate-fade-slide space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-[#0F1E3D]">
                  Overview · v{plan.version}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">{plan.summary}</p>
              </div>
              {savedVsV1 > 0 && (
                <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-xs font-medium text-emerald-700">
                  Saved {formatMoney(savedVsV1, input.currency)} from v1
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="overflow-hidden rounded-xl border border-blue-200 bg-blue-50/40">
                <div className="h-1 w-full bg-[#1E4EEB]" />
                <div className="p-3.5">
                  <div className="text-[11px] font-semibold text-[#1E4EEB]">
                    Total Budget
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-[#0F1E3D]">
                    {formatMoney(input.budget, input.currency)}
                  </div>
                </div>
              </div>
              <div className="overflow-hidden rounded-xl border border-indigo-200 bg-indigo-50/40">
                <div className="h-1 w-full bg-indigo-600" />
                <div className="p-3.5">
                  <div className="text-[11px] font-semibold text-indigo-700">
                    Planned Spend
                  </div>
                  <div
                    className={`mt-1 font-mono text-base font-bold ${
                      isOverBudget ? "text-red-600" : "text-indigo-700"
                    }`}
                  >
                    {formatMoney(plan.totalAllocated, input.currency)}
                  </div>
                </div>
              </div>
              <div
                className={`overflow-hidden rounded-xl border ${
                  remaining < 0
                    ? "border-red-200 bg-red-50/40"
                    : "border-emerald-200 bg-emerald-50/40"
                }`}
              >
                <div
                  className={`h-1 w-full ${
                    remaining < 0 ? "bg-red-600" : "bg-emerald-600"
                  }`}
                />
                <div className="p-3.5">
                  <div
                    className={`text-[11px] font-semibold ${
                      remaining < 0 ? "text-red-700" : "text-emerald-700"
                    }`}
                  >
                    Remaining
                  </div>
                  <div
                    className={`mt-1 font-mono text-base font-bold ${
                      remaining < 0 ? "text-red-600" : "text-emerald-700"
                    }`}
                  >
                    {formatMoney(remaining, input.currency)}
                  </div>
                </div>
              </div>
              <div className="overflow-hidden rounded-xl border border-amber-200 bg-amber-50/40">
                <div className="h-1 w-full bg-amber-500" />
                <div className="p-3.5">
                  <div className="text-[11px] font-semibold text-amber-800">
                    Checklist
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-amber-900">
                    {completedCount} of {plan.checklist.length} done
                  </div>
                </div>
              </div>
            </div>

            {/* Ask Agents to Adjust */}
            {onAdjustPlan && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[#0F1E3D]">
                      Ask Agents to Adjust
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Request a live schedule tweak, meal change, or budget trim — creates a verified new version.
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const clean = adjustPrompt.trim();
                    if (!clean || isBusy) return;
                    setAdjustPrompt("");
                    await onAdjustPlan(clean);
                  }}
                  className="mt-3 flex flex-col gap-2 sm:flex-row"
                >
                  <input
                    type="text"
                    disabled={isBusy}
                    value={adjustPrompt}
                    onChange={(e) => setAdjustPrompt(e.target.value)}
                    placeholder="e.g. Shift keynote to 11:00 and trim decor spend by 20%"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0F1E3D] placeholder:text-slate-400 focus:border-[#1E4EEB] focus:outline-none focus:ring-2 focus:ring-[#1E4EEB]/20 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={isBusy || !adjustPrompt.trim()}
                    className="shrink-0 rounded-lg bg-[#1E4EEB] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40 disabled:opacity-50"
                  >
                    {isBusy ? "Adjusting..." : "Apply Adjustment"}
                  </button>
                </form>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {[
                    "Trim non-essential spend to save ~10%",
                    "Add 15-min break buffers between sessions",
                    "Shift schedule start 30 mins later",
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={isBusy}
                      onClick={() => setAdjustPrompt(chip)}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-[#1E4EEB] disabled:opacity-50"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                {activeAgent && (
                  <div className="mt-3">
                    <ThinkingCard
                      title={activeAgent.name}
                      role={activeAgent.role}
                      message={activeAgent.message}
                      startedAt={activeAgent.startedAt}
                    />
                  </div>
                )}

                {adjustError && (
                  <p role="alert" className="mt-2 text-xs text-red-600">
                    {adjustError}
                  </p>
                )}
              </div>
            )}

            {/* Collapsible Brief Details */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <button
                type="button"
                aria-expanded={showBriefDetails}
                onClick={() => setShowBriefDetails((v) => !v)}
                className="flex w-full items-center justify-between rounded-lg text-left text-xs font-semibold text-[#0F1E3D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30"
              >
                <span>Event Brief Details</span>
                <span className="font-mono text-[#1E4EEB]">
                  {showBriefDetails ? "Hide" : "Expand"}
                </span>
              </button>

              {showBriefDetails && (
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-200 pt-3 text-xs text-slate-600 sm:grid-cols-2">
                  <div>
                    Location:{" "}
                    <span className="font-medium text-[#0F1E3D]">
                      {input.location}
                    </span>
                  </div>
                  <div>
                    Hours:{" "}
                    <span className="font-mono font-medium text-[#0F1E3D]">
                      {input.startTime}–{input.endTime} ({input.durationHours}h)
                    </span>
                  </div>
                  <div>
                    Setting:{" "}
                    <span className="font-medium text-[#0F1E3D]">
                      {input.setting} (
                      {input.venueBooked ? "Booked" : "Needed"})
                    </span>
                  </div>
                  <div>
                    Food:{" "}
                    <span className="font-medium text-[#0F1E3D]">
                      {input.foodType} ({input.mealsNeeded.join(", ") || "None"})
                    </span>
                  </div>
                  <div>
                    Seating &amp; AV:{" "}
                    <span className="font-medium text-[#0F1E3D]">
                      {input.seatingStyle} · {input.avAndLivestream}
                    </span>
                  </div>
                  <div>
                    Staff &amp; Logistics:{" "}
                    <span className="font-medium text-[#0F1E3D]">
                      {input.volunteersCount} staff ·{" "}
                      {input.securityNeeded ? "Security" : "No security"} ·{" "}
                      {input.parkingNeeded ? "Parking" : "No parking"}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <DiffAndIssuesBlock
              plans={plans}
              critiques={critiques}
              currency={input.currency}
            />
          </div>
        )}

        {activeSection === "schedule" && plan && (
          <div className="animate-fade-slide">
            <div className="mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-[#0F1E3D]">Schedule</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Chronological run-sheet. Click &quot;Details&quot; on any block
                to expand notes.
              </p>
            </div>

            <ol className="relative ml-2 space-y-4 border-l-2 border-blue-100 pl-6">
              {plan.schedule.map((item) => {
                const isOpen = Boolean(openScheduleNotes[item.id]);
                return (
                  <li key={item.id} className="relative">
                    <span className="absolute -left-[31px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#1E4EEB] bg-white" />
                    <div className="rounded-xl border border-slate-200 bg-white p-3.5 transition hover:border-slate-300">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-3">
                          <span className="font-mono text-xs font-semibold text-[#1E4EEB]">
                            {item.startTime} – {item.endTime}
                          </span>
                          <span className="text-sm font-medium text-[#0F1E3D]">
                            {item.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs">
                          <span className="text-slate-500">{item.owner}</span>
                          {item.notes && (
                            <button
                              type="button"
                              onClick={() =>
                                setOpenScheduleNotes((p) => ({
                                  ...p,
                                  [item.id]: !p[item.id],
                                }))
                              }
                              className="font-medium text-[#1E4EEB] hover:underline"
                            >
                              {isOpen ? "Hide" : "Details"}
                            </button>
                          )}
                        </div>
                      </div>
                      {isOpen && item.notes && (
                        <p className="mt-2 border-t border-slate-100 pt-2 text-xs text-slate-600">
                          {item.notes}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {activeSection === "calendar" && plan && (
          <EventCalendarView
            input={input}
            plan={plan}
            onToggleChecklist={(itemId) =>
              onToggleChecklist(selectedVersionIndex, itemId)
            }
          />
        )}

        {activeSection === "budget" && plan && (
          <div className="animate-fade-slide space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-[#0F1E3D]">
                  Budget Split
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Edit any amount directly to adjust your spend. Totals update
                  live.
                </p>
              </div>
              {savedVsV1 > 0 && (
                <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-xs font-medium text-emerald-700">
                  Saved {formatMoney(savedVsV1, input.currency)} vs v1
                </span>
              )}
            </div>

            {/* Stacked Horizontal Bar */}
            <div>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-[#0F1E3D]">
                  Category Allocation
                </span>
                <span
                  className={`font-mono font-medium ${
                    isOverBudget ? "text-red-600" : "text-slate-600"
                  }`}
                >
                  {formatMoney(plan.totalAllocated, input.currency)} /{" "}
                  {formatMoney(input.budget, input.currency)}
                  {isOverBudget ? " (Over budget)" : ""}
                </span>
              </div>

              <div
                className={`flex h-4 w-full overflow-hidden rounded-full border ${
                  isOverBudget
                    ? "border-red-300 bg-red-50"
                    : "border-slate-200 bg-slate-100"
                }`}
              >
                <div className="animate-bar-fill flex h-full w-full">
                  {plan.budgetSplit.map((b, i) => {
                    const denom = Math.max(input.budget, plan.totalAllocated);
                    const widthPct =
                      denom > 0 ? (b.allocatedAmount / denom) * 100 : 0;
                    return (
                      <div
                        key={b.id}
                        style={{
                          width: `${Math.max(1.5, widthPct)}%`,
                          backgroundColor: isOverBudget
                            ? "#DC2626"
                            : SEGMENT_COLORS[i % SEGMENT_COLORS.length],
                          opacity: isOverBudget
                            ? Math.max(0.5, 1 - i * 0.08)
                            : 1,
                        }}
                        className="h-full border-r border-white last:border-r-0 transition-all duration-300"
                        title={`${b.category}: ${formatMoney(b.allocatedAmount, input.currency)}`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Editable Budget Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5 text-right">
                      Amount ({input.currency})
                    </th>
                    <th className="px-4 py-2.5">Basis</th>
                    <th className="px-4 py-2.5">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {plan.budgetSplit.map((item, i) => {
                    const pill = basisPill(item.priceBasis);
                    const noteOpen = Boolean(openBudgetNotes[item.id]);
                    return (
                      <tr key={item.id} className="bg-white hover:bg-slate-50/60">
                        <td className="px-4 py-2.5 font-medium text-[#0F1E3D]">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-sm"
                              style={{
                                backgroundColor: isOverBudget
                                  ? "#DC2626"
                                  : SEGMENT_COLORS[i % SEGMENT_COLORS.length],
                              }}
                            />
                            {item.category}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right">
                          <input
                            type="number"
                            min={0}
                            aria-label={`Amount for ${item.category}`}
                            value={item.allocatedAmount}
                            onChange={(e) =>
                              onUpdateBudgetAmount(
                                selectedVersionIndex,
                                item.id,
                                Math.max(0, Number(e.target.value))
                              )
                            }
                            className="w-28 rounded-md border border-slate-200 bg-white px-2 py-1 text-right font-mono text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none focus:ring-2 focus:ring-[#1E4EEB]/20"
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-medium ${pill.cls}`}
                          >
                            {pill.label}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {item.rationale ? (
                            <button
                              type="button"
                              onClick={() =>
                                setOpenBudgetNotes((p) => ({
                                  ...p,
                                  [item.id]: !p[item.id],
                                }))
                              }
                              className="text-left hover:text-[#1E4EEB]"
                            >
                              {noteOpen
                                ? item.rationale
                                : `${item.rationale.slice(0, 46)}${item.rationale.length > 46 ? "..." : ""}`}
                            </button>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t border-slate-300 bg-slate-50 text-xs font-semibold text-[#0F1E3D]">
                  <tr>
                    <td className="px-4 py-2.5">Total Planned</td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono ${
                        isOverBudget ? "text-red-600" : "text-[#0F1E3D]"
                      }`}
                    >
                      {formatMoney(plan.totalAllocated, input.currency)}
                    </td>
                    <td className="px-4 py-2.5" />
                    <td className="px-4 py-2.5 font-mono font-medium">
                      {isOverBudget ? (
                        <span className="text-red-600">
                          Over by{" "}
                          {formatMoney(Math.abs(remaining), input.currency)}
                        </span>
                      ) : (
                        <span className="text-emerald-700">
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

        {activeSection === "checklist" && plan && (
          <div className="animate-fade-slide">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-[#0F1E3D]">
                  Checklist
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {completedCount} of {plan.checklist.length} done
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(["All", "Pre-Event", "Day-Of", "Post-Event"] as const).map(
                  (ph) => (
                    <button
                      key={ph}
                      type="button"
                      onClick={() => setPhaseFilter(ph)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        phaseFilter === ph
                          ? "bg-[#1E4EEB] text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {ph}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {filteredChecklist.map((item) => {
                const phaseCls =
                  item.phase === "Day-Of"
                    ? "bg-blue-50 text-[#1E4EEB]"
                    : item.phase === "Post-Event"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-800";
                return (
                  <label
                    key={item.id}
                    className="flex cursor-pointer items-start gap-3 px-4 py-3 transition hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(item.completed)}
                      onChange={() =>
                        onToggleChecklist(selectedVersionIndex, item.id)
                      }
                      className="mt-0.5 h-4 w-4 rounded accent-[#1E4EEB]"
                    />
                    <div className="flex-1">
                      <div
                        className={`text-sm ${
                          item.completed
                            ? "text-slate-400 line-through"
                            : "text-[#0F1E3D]"
                        }`}
                      >
                        {item.task}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${phaseCls}`}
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

        {activeSection === "vendors" && (
          <div className="animate-fade-slide space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-[#0F1E3D]">
                Vendors &amp; Quotes
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Real search results near {input.location}. You can edit any
                estimated baseline amount below.
              </p>
            </div>

            {vendors.length === 0 ? (
              <p className="text-sm text-slate-500">
                No vendor entries recorded.
              </p>
            ) : (
              <div className="space-y-3">
                {vendors.map((cat) => (
                  <div
                    key={cat.itemId}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold text-[#0F1E3D]">
                          {cat.itemName}
                        </span>
                        <span className="ml-2 text-xs text-slate-500">
                          ({cat.category})
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {cat.estimatedAverage !== undefined && (
                          <label className="flex items-center gap-1.5 text-xs text-slate-600">
                            <span>Baseline ({input.currency}):</span>
                            <input
                              type="number"
                              min={0}
                              value={cat.estimatedAverage}
                              onChange={(e) =>
                                onUpdateVendorEstimate(
                                  cat.itemId,
                                  Math.max(0, Number(e.target.value))
                                )
                              }
                              className="w-24 rounded-md border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
                            />
                          </label>
                        )}
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                            cat.mode === "user-vendor"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-blue-50 text-[#1E4EEB]"
                          }`}
                        >
                          {cat.mode === "user-vendor"
                            ? "Your vendor"
                            : "Web search"}
                        </span>
                      </div>
                    </div>

                    {cat.suggestions.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-600">
                        {cat.searchNote ||
                          "No search results found — please confirm with a local vendor."}
                      </p>
                    ) : (
                      <ul className="mt-2.5 space-y-2">
                        {cat.suggestions.map((v, idx) => (
                          <li
                            key={idx}
                            className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="font-medium text-[#0F1E3D]">
                                {v.vendorName}
                              </span>
                              <span className="font-mono text-[#0F1E3D]">
                                {v.priceRange}
                                {v.isEstimate && (
                                  <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 font-sans text-[10px] font-medium text-amber-800">
                                    estimate
                                  </span>
                                )}
                              </span>
                            </div>

                            {v.sourceUrl && isSafeHttpUrl(v.sourceUrl) ? (
                              <a
                                href={v.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-block break-all text-[11px] text-[#1E4EEB] hover:underline"
                              >
                                {v.sourceTitle || v.sourceUrl}
                              </a>
                            ) : (
                              <div className="mt-1 text-[11px] text-slate-500">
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

        {activeSection === "view-run" && (
          <div className="relative">
            <AgentPipelinePanel
              activeAgent={activeAgent}
              logs={logs}
              plans={plans}
              critiques={critiques}
              budgetLimit={input.budget}
              currency={input.currency}
              showDiffSection={true}
            />
            {userScrolledUp && isBusy && (
              <div className="sticky bottom-3 mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={jumpToLatest}
                  className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-[#1E4EEB] transition hover:border-[#1E4EEB] hover:bg-blue-50"
                >
                  Jump to latest ↓
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
