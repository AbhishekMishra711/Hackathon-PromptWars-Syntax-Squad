"use client";

import { useEffect, useState } from "react";
import { ThinkingCard } from "@/components/ThinkingCard";
import {
  formatMoney,
  friendlyAssistantInfo,
  sanitizeAgentText,
} from "@/lib/format";
import { computePlanDiff } from "@/lib/plan-diff";
import type {
  AgentLogEntry,
  AgentName,
  CurrencyCode,
  DevilsAdvocateOutput,
  EventPlan,
} from "@/types/planner";

interface AgentPipelinePanelProps {
  activeAgent: {
    name: AgentName;
    role: string;
    message: string;
    startedAt: number;
  } | null;
  logs: AgentLogEntry[];
  plans: EventPlan[];
  critiques: DevilsAdvocateOutput[];
  budgetLimit: number;
  currency: CurrencyCode;
  showDiffSection?: boolean;
}

function AnimatedCounter({
  value,
  currency,
}: {
  value: number;
  currency: CurrencyCode;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const start = display;
    const diff = value - start;
    if (diff === 0) return;
    const duration = 450;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(start + diff * eased));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <>{formatMoney(display, currency)}</>;
}

function LiveElapsed({ startedAt }: { startedAt: number }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    setSecs((Date.now() - startedAt) / 1000);
    const id = setInterval(() => {
      setSecs((Date.now() - startedAt) / 1000);
    }, 100);
    return () => clearInterval(id);
  }, [startedAt]);
  return <>{secs.toFixed(1)}s</>;
}

function agentDotClass(agent: AgentName, flagged?: boolean): string {
  if (flagged) return "bg-rose-500";
  switch (agent) {
    case "Mastermind":
      return "bg-[#1E4EEB]";
    case "Workhorse":
      return "bg-emerald-600";
    case "Devil's Advocate":
      return "bg-amber-500";
    default:
      return "bg-slate-400";
  }
}

function agentPillClass(agent: AgentName, flagged?: boolean): string {
  if (flagged) return "bg-rose-50 text-rose-700 border border-rose-200/70";
  switch (agent) {
    case "Mastermind":
      return "bg-blue-50 text-[#1E4EEB] border border-blue-200/70";
    case "Workhorse":
      return "bg-emerald-50 text-emerald-700 border border-emerald-200/70";
    case "Devil's Advocate":
      return "bg-amber-50 text-amber-800 border border-amber-200/70";
    default:
      return "bg-slate-100 text-slate-600 border border-slate-200";
  }
}

function ConnectorStream({
  flowing,
  completed,
}: {
  flowing: boolean;
  completed: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-center py-1 md:py-0"
    >
      {/* Mobile vertical connector */}
      <svg
        className="h-6 w-6 md:hidden"
        viewBox="0 0 24 24"
        fill="none"
      >
        <line
          x1="12"
          y1="2"
          x2="12"
          y2="20"
          stroke={flowing ? "#1E4EEB" : completed ? "#10B981" : "#CBD5E1"}
          strokeWidth="2"
          strokeDasharray={flowing ? "4 4" : undefined}
          className={flowing ? "animate-flow-dash" : undefined}
        />
        <path
          d="M8 16L12 20L16 16"
          stroke={flowing ? "#1E4EEB" : completed ? "#10B981" : "#CBD5E1"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Desktop horizontal data stream */}
      <svg
        className="hidden h-8 w-full md:block"
        viewBox="0 0 64 32"
        fill="none"
        preserveAspectRatio="none"
      >
        <line
          x1="4"
          y1="16"
          x2="58"
          y2="16"
          stroke={completed || flowing ? "#DBEAFE" : "#E2E8F0"}
          strokeWidth="3"
          strokeLinecap="round"
        />
        {(flowing || completed) && (
          <line
            x1="4"
            y1="16"
            x2="58"
            y2="16"
            stroke={flowing ? "#1E4EEB" : "#10B981"}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={flowing ? "6 6" : undefined}
            className={flowing ? "animate-flow-dash" : undefined}
          />
        )}
        <path
          d="M52 11L58 16L52 21"
          stroke={flowing ? "#1E4EEB" : completed ? "#10B981" : "#CBD5E1"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {flowing && (
          <circle cx="16" cy="16" r="3.5" fill="#1E4EEB">
            <animate
              attributeName="cx"
              from="6"
              to="54"
              dur="1.1s"
              repeatCount="indefinite"
            />
          </circle>
        )}
      </svg>
    </div>
  );
}

function ReasoningAccordion({ entry }: { entry: AgentLogEntry }) {
  const [open, setOpen] = useState(false);

  if (!entry.reasoningSteps || entry.reasoningSteps.length === 0) {
    return null;
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-[#1E4EEB] hover:text-[#1E4EEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30"
      >
        <span>{open ? "▾" : "▸"}</span>
        <span>
          {open ? "Hide logic" : "Inspect decision"}
          {entry.durationSeconds !== undefined
            ? ` · ${entry.durationSeconds.toFixed(1)}s`
            : ""}
        </span>
      </button>

      {open && (
        <ul className="mt-2 list-disc space-y-1 rounded-xl border border-slate-200/80 bg-slate-50/70 py-2.5 pl-6 pr-3 text-xs text-slate-700">
          {entry.reasoningSteps.map((step, i) => (
            <li key={i}>{sanitizeAgentText(step)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DiffAndIssuesBlock({
  plans,
  critiques,
  currency,
}: {
  plans: EventPlan[];
  critiques: DevilsAdvocateOutput[];
  currency: CurrencyCode;
}) {
  const latestCritique = critiques[critiques.length - 1] ?? null;
  const [expanded, setExpanded] = useState(() => !latestCritique?.approved);
  const firstCritique = critiques[0] ?? null;
  const latestPlan = plans[plans.length - 1] ?? null;
  const hasRevision =
    plans.length >= 2 && Boolean(firstCritique?.sendBackToWorkhorse);
  const diff =
    hasRevision && latestPlan ? computePlanDiff(plans[0], latestPlan) : null;
  const allIssues = critiques.flatMap((c) => c.issues);

  if (allIssues.length === 0 && !(diff && hasRevision)) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h3 className="text-sm font-semibold text-[#16233B]">
            Reviewer Fixes{" "}
            <span className="font-normal text-slate-400">
              ({plans.length > 1 ? `Draft 1 → Draft ${plans.length}` : "Draft 1"})
            </span>
          </h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              latestCritique?.approved
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            {latestCritique?.approved
              ? "Verified & ready"
              : `${allIssues.length} fixed`}
          </span>
        </div>

        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="text-xs font-medium text-[#1E4EEB] hover:underline focus-visible:outline-none"
        >
          {expanded ? "Hide details" : "View changes"}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 grid grid-cols-1 gap-5 border-t border-slate-100 pt-3 lg:grid-cols-2">
          <div>
            <div className="text-xs font-medium text-slate-500">
              Updates applied
            </div>
            {!diff ? (
              <p className="mt-2 text-xs text-slate-500">
                Updating plan draft...
              </p>
            ) : (
              <div className="mt-2 space-y-2 text-xs">
                {diff.budgetChanges.map((b, i) => (
                  <div
                    key={`b-${i}`}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2"
                  >
                    <span className="font-medium text-[#16233B]">
                      {b.category}:{" "}
                    </span>
                    {b.kind === "changed" && (
                      <>
                        <span className="font-mono text-slate-400 line-through">
                          {formatMoney(b.oldAmount ?? 0, currency)}
                        </span>{" "}
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-medium text-[#16233B]">
                          {formatMoney(b.newAmount ?? 0, currency)}
                        </span>
                      </>
                    )}
                    {b.kind === "added" && (
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono font-medium text-emerald-800">
                        + {formatMoney(b.newAmount ?? 0, currency)}
                      </span>
                    )}
                    {b.kind === "removed" && (
                      <span className="font-mono text-slate-400 line-through">
                        {formatMoney(b.oldAmount ?? 0, currency)}
                      </span>
                    )}
                  </div>
                ))}

                {diff.scheduleChanges.map((s, i) => (
                  <div
                    key={`s-${i}`}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2"
                  >
                    {s.kind === "changed" && (
                      <>
                        <div className="font-medium text-[#16233B]">
                          {s.newTitle}
                        </div>
                        <div className="mt-0.5">
                          <span className="font-mono text-slate-400 line-through">
                            {s.oldTime}
                          </span>{" "}
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono font-medium text-[#1E4EEB]">
                            {s.newTime}
                          </span>
                        </div>
                      </>
                    )}
                    {s.kind === "added" && (
                      <div>
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono font-medium text-emerald-800">
                          + {s.newTime}
                        </span>{" "}
                        <span className="font-medium text-[#16233B]">
                          {s.newTitle}
                        </span>
                      </div>
                    )}
                    {s.kind === "removed" && (
                      <div className="text-slate-400 line-through">
                        <span className="font-mono">{s.oldTime}</span>{" "}
                        {s.oldTitle}
                      </div>
                    )}
                  </div>
                ))}

                {diff.budgetChanges.length === 0 &&
                  diff.scheduleChanges.length === 0 &&
                  latestPlan?.changesApplied.map((chg, idx) => (
                    <div
                      key={`ca-${idx}`}
                      className="rounded-lg border border-slate-200/80 bg-amber-50/60 px-3 py-2 text-[#16233B]"
                    >
                      {sanitizeAgentText(chg)}
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500">
              Caught &amp; fixed
            </div>
            <ul className="mt-2 space-y-2">
              {allIssues.map((issue, idx) => (
                <li
                  key={`${issue.id}-${idx}`}
                  className="rounded-lg border border-rose-200/70 bg-rose-50/40 p-2.5 text-xs"
                >
                  <div className="font-medium text-[#16233B]">
                    {sanitizeAgentText(issue.problem)}
                  </div>
                  <div className="mt-1 text-slate-600">
                    <span className="font-medium text-emerald-700">Fixed:</span>{" "}
                    {sanitizeAgentText(issue.fix)}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export function AgentPipelinePanel({
  activeAgent,
  logs,
  plans,
  critiques,
  budgetLimit,
  currency,
}: AgentPipelinePanelProps) {
  const firstPlan = plans[0] ?? null;
  const latestPlan = plans[plans.length - 1] ?? null;
  const currentSpend = latestPlan ? latestPlan.totalAllocated : 0;
  const remaining = budgetLimit - currentSpend;
  const savedVsV1 =
    firstPlan && latestPlan && plans.length > 1
      ? firstPlan.totalAllocated - latestPlan.totalAllocated
      : 0;

  const plannerLogs = logs.filter((l) => l.agent === "Mastermind");
  const builderLogs = logs.filter((l) => l.agent === "Workhorse");
  const reviewerLogs = logs.filter((l) => l.agent === "Devil's Advocate");

  const isPlannerActive = activeAgent?.name === "Mastermind";
  const isBuilderActive = activeAgent?.name === "Workhorse";
  const isReviewerActive = activeAgent?.name === "Devil's Advocate";

  const plannerDone = plannerLogs.length > 0 && !isPlannerActive;
  const builderDone = builderLogs.length > 0 && !isBuilderActive;
  const reviewerDone = reviewerLogs.length > 0 && !isReviewerActive;

  const lastPlannerTime = plannerLogs[plannerLogs.length - 1]?.durationSeconds;
  const lastBuilderTime = builderLogs[builderLogs.length - 1]?.durationSeconds;
  const lastReviewerTime =
    reviewerLogs[reviewerLogs.length - 1]?.durationSeconds;

  const latestCritique = critiques[critiques.length - 1] ?? null;
  const hadRevisionLoop = critiques.some((c) => c.sendBackToWorkhorse);
  const totalIssuesFixed = critiques.reduce(
    (sum, c) => sum + c.issues.length,
    0
  );

  const activeInfo = activeAgent
    ? friendlyAssistantInfo(activeAgent.name)
    : null;

  return (
    <div className="space-y-4">
      {/* Live Dynamic Budget Tracker */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
          <div className="text-[11px] font-medium text-slate-500">
            Total Budget
          </div>
          <div className="mt-1 font-mono text-base font-semibold text-[#16233B]">
            {formatMoney(budgetLimit, currency)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
          <div className="text-[11px] font-medium text-slate-500">
            Planned Spend
          </div>
          <div
            className={`mt-1 font-mono text-base font-semibold ${
              currentSpend > budgetLimit ? "text-red-600" : "text-[#1E4EEB]"
            }`}
          >
            {latestPlan ? (
              <AnimatedCounter value={currentSpend} currency={currency} />
            ) : (
              "—"
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
          <div className="text-[11px] font-medium text-slate-500">
            Money Left
          </div>
          <div
            className={`mt-1 font-mono text-base font-semibold ${
              remaining < 0 ? "text-red-600" : "text-emerald-700"
            }`}
          >
            {latestPlan ? (
              <AnimatedCounter value={remaining} currency={currency} />
            ) : (
              "—"
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
          <div className="text-[11px] font-medium text-slate-500">
            {savedVsV1 > 0 ? "Saved vs Draft 1" : "Drafts"}
          </div>
          <div className="mt-1 font-mono text-base font-semibold text-[#16233B]">
            {savedVsV1 > 0 ? (
              <>
                +<AnimatedCounter value={savedVsV1} currency={currency} />
              </>
            ) : (
              `${Math.max(1, plans.length)} created`
            )}
          </div>
        </div>
      </div>

      {/* Visual Multi-Agent Pipeline Graph Canvas */}
      <div
        className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-[#FAFBFD] p-4 sm:p-5"
        style={{
          backgroundImage:
            "radial-gradient(#CBD5E1 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      >
        {/* Canvas Top Bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Agent Workflow
            </span>
            {activeInfo ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  isBuilderActive
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : isReviewerActive
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : "border-blue-200 bg-blue-50 text-[#1E4EEB]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 animate-pulse rounded-full ${
                    isBuilderActive
                      ? "bg-emerald-600"
                      : isReviewerActive
                        ? "bg-amber-600"
                        : "bg-[#1E4EEB]"
                  }`}
                />
                Working now: {activeInfo.label}
              </span>
            ) : latestCritique?.approved ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                ✓ All 3 agents verified
              </span>
            ) : (
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                {plans.length > 0 ? "Plan ready" : "Standby"}
              </span>
            )}
          </div>

          {plans.length > 0 && (
            <span className="rounded-full border border-slate-200/80 bg-white px-2.5 py-0.5 font-mono text-[11px] text-slate-600">
              Draft {plans.length} · {latestPlan?.schedule.length ?? 0} sessions ·{" "}
              {latestPlan?.checklist.length ?? 0} tasks
            </span>
          )}
        </div>

        {/* 3 Visual Agent Nodes + Flowing Connectors */}
        <div className="grid grid-cols-1 items-center gap-1 md:grid-cols-[1fr_52px_1fr_52px_1fr]">
          {/* Node 1: Planner */}
          <div
            className={`transition-all duration-300 ${
              isPlannerActive
                ? "thinking-border-wrap z-10 -translate-y-1 scale-[1.03] rounded-2xl p-[3px] shadow-[0_16px_34px_-8px_rgba(30,78,235,0.28)] ring-4 ring-blue-500/15"
                : activeAgent
                  ? "rounded-2xl opacity-50"
                  : "rounded-2xl hover:-translate-y-0.5 hover:shadow-sm"
            }`}
          >
            <div
              className={`rounded-[13px] border p-3.5 transition ${
                isPlannerActive
                  ? "border-transparent bg-gradient-to-b from-blue-50/60 to-white"
                  : plannerDone
                    ? "border-blue-200/80 bg-white"
                    : "border-slate-200/80 bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                      isPlannerActive || plannerDone
                        ? "bg-blue-50 text-[#1E4EEB]"
                        : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <circle
                        cx="12"
                        cy="12"
                        r="8"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                      <path
                        d="M12 7v5l3 2"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#16233B]">
                      Planner
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Scoping &amp; needs
                    </div>
                  </div>
                </div>

                {isPlannerActive && activeAgent ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1E4EEB]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#1E4EEB]" />
                    <LiveElapsed startedAt={activeAgent.startedAt} />
                  </span>
                ) : plannerDone ? (
                  <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700">
                    ✓ {lastPlannerTime?.toFixed(1) ?? "0.0"}s
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400">Idle</span>
                )}
              </div>

              {/* Micro-visual inside Planner node */}
              <div className="mt-3 space-y-1.5 rounded-lg bg-slate-50 p-2">
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>Scope</span>
                  <span>{plannerDone ? "Ready" : isPlannerActive ? "Reading..." : "Pending"}</span>
                </div>
                <div className="space-y-1">
                  <div
                    className={`h-1.5 w-4/5 rounded-full ${
                      isPlannerActive
                        ? "animate-build-block bg-[#1E4EEB]/60"
                        : plannerDone
                          ? "bg-[#1E4EEB]"
                          : "bg-slate-200"
                    }`}
                  />
                  <div
                    className={`h-1.5 w-3/5 rounded-full ${
                      isPlannerActive
                        ? "animate-build-block bg-blue-400/60"
                        : plannerDone
                          ? "bg-blue-300"
                          : "bg-slate-200"
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>

          <ConnectorStream flowing={isBuilderActive} completed={plannerDone} />

          {/* Node 2: Builder */}
          <div
            className={`transition-all duration-300 ${
              isBuilderActive
                ? "thinking-border-wrap z-10 -translate-y-1 scale-[1.03] rounded-2xl p-[3px] shadow-[0_16px_34px_-8px_rgba(5,150,105,0.28)] ring-4 ring-emerald-500/15"
                : activeAgent
                  ? "rounded-2xl opacity-50"
                  : "rounded-2xl hover:-translate-y-0.5 hover:shadow-sm"
            }`}
          >
            <div
              className={`rounded-[13px] border p-3.5 transition ${
                isBuilderActive
                  ? "border-transparent bg-gradient-to-b from-emerald-50/60 to-white"
                  : builderDone
                    ? "border-emerald-200/80 bg-white"
                    : "border-slate-200/80 bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                      isBuilderActive || builderDone
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <rect
                        x="4"
                        y="4"
                        width="7"
                        height="7"
                        rx="1.5"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                      <rect
                        x="13"
                        y="4"
                        width="7"
                        height="7"
                        rx="1.5"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                      <rect
                        x="4"
                        y="13"
                        width="16"
                        height="7"
                        rx="1.5"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                    </svg>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#16233B]">
                      Builder
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Schedule &amp; budget
                    </div>
                  </div>
                </div>

                {isBuilderActive && activeAgent ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
                    <LiveElapsed startedAt={activeAgent.startedAt} />
                  </span>
                ) : builderDone ? (
                  <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700">
                    ✓ {lastBuilderTime?.toFixed(1) ?? "0.0"}s
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400">Waiting</span>
                )}
              </div>

              {/* Micro-visual: Animated block stacking representing live drafting */}
              <div className="mt-3 space-y-1.5 rounded-lg bg-slate-50 p-2">
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>Blocks</span>
                  <span>
                    {isBuilderActive
                      ? "Assembling..."
                      : latestPlan
                        ? `${latestPlan.schedule.length} slots`
                        : "Pending"}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      style={{ animationDelay: `${idx * 180}ms` }}
                      className={`h-2 rounded ${
                        isBuilderActive
                          ? "animate-build-block bg-emerald-500/75"
                          : builderDone
                            ? "bg-emerald-500"
                            : "bg-slate-200"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <ConnectorStream
            flowing={isReviewerActive}
            completed={builderDone && reviewerDone}
          />

          {/* Node 3: Reviewer */}
          <div
            className={`transition-all duration-300 ${
              isReviewerActive
                ? "thinking-border-wrap z-10 -translate-y-1 scale-[1.03] rounded-2xl p-[3px] shadow-[0_16px_34px_-8px_rgba(217,119,6,0.28)] ring-4 ring-amber-500/15"
                : activeAgent
                  ? "rounded-2xl opacity-50"
                  : "rounded-2xl hover:-translate-y-0.5 hover:shadow-sm"
            }`}
          >
            <div
              className={`rounded-[13px] border p-3.5 transition ${
                isReviewerActive
                  ? "border-transparent bg-gradient-to-b from-amber-50/60 to-white"
                  : latestCritique?.approved
                    ? "border-emerald-200/80 bg-white"
                    : reviewerDone
                      ? "border-rose-200/80 bg-white"
                      : "border-slate-200/80 bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                      isReviewerActive
                        ? "bg-amber-50 text-amber-700"
                        : latestCritique?.approved
                          ? "bg-emerald-50 text-emerald-700"
                          : reviewerDone
                            ? "bg-rose-50 text-rose-700"
                            : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M9 12l2 2 4-4"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#16233B]">
                      Reviewer
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Math &amp; conflict check
                    </div>
                  </div>
                </div>

                {isReviewerActive && activeAgent ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-600" />
                    <LiveElapsed startedAt={activeAgent.startedAt} />
                  </span>
                ) : reviewerDone ? (
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                      latestCritique?.approved
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    ✓ {lastReviewerTime?.toFixed(1) ?? "0.0"}s
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400">Waiting</span>
                )}
              </div>

              {/* Micro-visual: Animated scanner beam across checklist lines */}
              <div className="relative mt-3 space-y-1.5 overflow-hidden rounded-lg bg-slate-50 p-2">
                {isReviewerActive && (
                  <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
                )}
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>Audit</span>
                  <span>
                    {isReviewerActive
                      ? "Scanning..."
                      : latestCritique?.approved
                        ? "Verified"
                        : totalIssuesFixed > 0
                          ? `${totalIssuesFixed} caught`
                          : "Pending"}
                  </span>
                </div>
                <div className="space-y-1">
                  <div
                    className={`h-1.5 w-full rounded-full ${
                      latestCritique?.approved
                        ? "bg-emerald-500"
                        : isReviewerActive
                          ? "bg-amber-300"
                          : "bg-slate-200"
                    }`}
                  />
                  <div
                    className={`h-1.5 w-4/5 rounded-full ${
                      latestCritique?.approved
                        ? "bg-emerald-400"
                        : isReviewerActive
                          ? "bg-amber-200"
                          : "bg-slate-200"
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Self-Correction Return Arc Indicator when Reviewer sends fixes back to Builder */}
        {hadRevisionLoop && (
          <div className="mt-3 flex items-center justify-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3.5 py-1 text-[11px] font-medium text-slate-600">
              <span className="text-amber-600">↺</span>
              <span>
                Reviewer sent{" "}
                <strong className="text-[#16233B]">{totalIssuesFixed}</strong>{" "}
                {totalIssuesFixed === 1 ? "fix" : "fixes"} back to Builder →
                applied in{" "}
                <strong className="text-emerald-700">
                  Draft {Math.max(2, plans.length)}
                </strong>
              </span>
            </div>
          </div>
        )}

        {/* Active Live Card docked inside the visual workflow */}
        {activeAgent && activeInfo && (
          <div className="mt-4">
            <ThinkingCard
              title={activeInfo.label}
              role={activeInfo.role}
              message={sanitizeAgentText(activeAgent.message)}
              startedAt={activeAgent.startedAt}
              accent={
                isBuilderActive
                  ? "emerald"
                  : isReviewerActive
                    ? "amber"
                    : "blue"
              }
            />
          </div>
        )}
      </div>

      {/* Compact Execution Trace below visual graph */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-4">
        <div className="flex items-baseline justify-between border-b border-slate-100 pb-2.5">
          <h3 className="text-sm font-semibold text-[#16233B]">Step Trace</h3>
          <span className="font-mono text-xs text-slate-400">
            {logs.length} steps
          </span>
        </div>

        <ol aria-live="polite" className="mt-3 divide-y divide-slate-100">
          {logs.map((entry, idx) => {
            const info = friendlyAssistantInfo(entry.agent);
            return (
              <li
                key={entry.id}
                style={{ animationDelay: `${Math.min(idx * 40, 200)}ms` }}
                className="animate-fade-slide py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${agentDotClass(
                        entry.agent,
                        entry.flagged
                      )}`}
                    />
                    <span className="font-semibold text-[#16233B]">
                      {info.label}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${agentPillClass(
                        entry.agent,
                        entry.flagged
                      )}`}
                    >
                      {info.role}
                      {entry.round ? ` · Pass ${entry.round}` : ""}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {entry.timestamp}
                  </span>
                </div>
                <p
                  className={`mt-1 pl-4 text-xs leading-relaxed ${
                    entry.flagged ? "text-rose-700" : "text-slate-600"
                  }`}
                >
                  {sanitizeAgentText(entry.message)}
                </p>
                <div className="pl-4">
                  <ReasoningAccordion entry={entry} />
                </div>
              </li>
            );
          })}

          {logs.length === 0 && !activeAgent && (
            <li className="py-6 text-center text-xs text-slate-400">
              Workflow steps will appear here once you build your plan.
            </li>
          )}
        </ol>
      </div>
    </div>
  );
}
