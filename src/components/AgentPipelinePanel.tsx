"use client";

import { useEffect, useState } from "react";
import { ThinkingCard } from "@/components/ThinkingCard";
import { formatMoney } from "@/lib/format";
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

function agentAccentClass(agent: AgentName, flagged?: boolean): string {
  if (flagged) return "border-red-200 bg-red-50/35";
  switch (agent) {
    case "Mastermind":
      return "border-blue-200/80 bg-white";
    case "Workhorse":
      return "border-teal-200/80 bg-white";
    case "Devil's Advocate":
      return "border-amber-200/80 bg-white";
    default:
      return "border-slate-200 bg-white";
  }
}

function agentDotClass(agent: AgentName, flagged?: boolean): string {
  if (flagged) return "bg-red-500";
  switch (agent) {
    case "Mastermind":
      return "bg-[#1E4EEB]";
    case "Workhorse":
      return "bg-teal-600";
    case "Devil's Advocate":
      return "bg-amber-500";
    default:
      return "bg-slate-400";
  }
}

function agentRolePillClass(agent: AgentName, flagged?: boolean): string {
  if (flagged) return "bg-red-50 text-red-700";
  switch (agent) {
    case "Mastermind":
      return "bg-blue-50 text-[#1E4EEB]";
    case "Workhorse":
      return "bg-teal-50 text-teal-700";
    case "Devil's Advocate":
      return "bg-amber-50 text-amber-800";
    default:
      return "bg-slate-100 text-slate-600";
  }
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
        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-600 transition hover:border-[#1E4EEB] hover:text-[#1E4EEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30"
      >
        <span>{open ? "▾" : "▸"}</span>
        <span>
          Thought for{" "}
          {entry.durationSeconds !== undefined
            ? `${entry.durationSeconds.toFixed(1)} seconds`
            : "a moment"}
        </span>
      </button>

      {open && (
        <ul className="mt-2 list-disc space-y-1 rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-6 pr-3 text-xs text-slate-700">
          {entry.reasoningSteps.map((step, i) => (
            <li key={i}>{step}</li>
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
  const [expanded, setExpanded] = useState(true);
  const firstCritique = critiques[0] ?? null;
  const latestCritique = critiques[critiques.length - 1] ?? null;
  const latestPlan = plans[plans.length - 1] ?? null;
  const hasRevision = plans.length >= 2 && Boolean(firstCritique?.sendBackToWorkhorse);
  const diff =
    hasRevision && latestPlan ? computePlanDiff(plans[0], latestPlan) : null;
  const allIssues = critiques.flatMap((c) => c.issues);

  if (allIssues.length === 0 && !(diff && hasRevision)) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h3 className="text-sm font-semibold text-[#0F1E3D]">
            Review &amp; Revisions ({plans.length > 1 ? `v1 → v${plans.length}` : "v1"})
          </h3>
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
              latestCritique?.approved
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            {latestCritique?.approved ? "Approved" : `${allIssues.length} flagged`}
          </span>
        </div>

        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="text-xs font-medium text-[#1E4EEB] hover:underline focus-visible:outline-none"
        >
          {expanded ? "Hide details" : "Show details"}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 grid grid-cols-1 gap-5 border-t border-slate-100 pt-3 lg:grid-cols-2">
          <div>
            <div className="text-xs font-medium text-slate-500">
              Changes made
            </div>
            {!diff ? (
              <p className="mt-2 text-xs text-slate-500">
                Waiting for revised plan...
              </p>
            ) : (
              <div className="mt-2 space-y-2 text-xs">
                {diff.budgetChanges.map((b, i) => (
                  <div
                    key={`b-${i}`}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <span className="font-medium text-[#0F1E3D]">
                      {b.category}:{" "}
                    </span>
                    {b.kind === "changed" && (
                      <>
                        <span className="font-mono text-slate-400 line-through">
                          {formatMoney(b.oldAmount ?? 0, currency)}
                        </span>{" "}
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-medium text-[#0F1E3D]">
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
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    {s.kind === "changed" && (
                      <>
                        <div className="font-medium text-[#0F1E3D]">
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
                        <span className="font-medium text-[#0F1E3D]">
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
                      className="rounded-lg border border-slate-200 bg-amber-50/70 px-3 py-2 text-[#0F1E3D]"
                    >
                      {chg}
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div>
            <div className="text-xs font-medium text-red-600">
              Concrete Issues
            </div>
            <ul className="mt-2 space-y-2">
              {allIssues.map((issue, idx) => (
                <li
                  key={`${issue.id}-${idx}`}
                  className="rounded-lg border border-red-200 bg-red-50/50 p-2.5 text-xs"
                >
                  <div className="font-medium text-[#0F1E3D]">
                    {issue.problem}
                  </div>
                  <div className="mt-1 text-slate-600">
                    <span className="font-medium text-red-700">Fix:</span>{" "}
                    {issue.fix}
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
  showDiffSection = true,
}: AgentPipelinePanelProps) {
  const firstPlan = plans[0] ?? null;
  const latestPlan = plans[plans.length - 1] ?? null;
  const currentSpend = latestPlan ? latestPlan.totalAllocated : 0;
  const remaining = budgetLimit - currentSpend;
  const savedVsV1 =
    firstPlan && latestPlan && plans.length > 1
      ? firstPlan.totalAllocated - latestPlan.totalAllocated
      : 0;

  return (
    <div className="space-y-4">
      {/* Live Dynamic Budget Tracker */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="overflow-hidden rounded-xl border border-blue-200 bg-blue-50/40">
          <div className="h-1 w-full bg-[#1E4EEB]" />
          <div className="p-3.5">
            <div className="text-[11px] font-semibold text-[#1E4EEB]">
              Total Budget
            </div>
            <div className="mt-1 font-mono text-base font-bold text-[#0F1E3D]">
              {formatMoney(budgetLimit, currency)}
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-indigo-200 bg-indigo-50/40">
          <div className="h-1 w-full bg-indigo-600" />
          <div className="p-3.5">
            <div className="text-[11px] font-semibold text-indigo-700">
              Current Spend
            </div>
            <div
              className={`mt-1 font-mono text-base font-bold ${
                currentSpend > budgetLimit ? "text-red-600" : "text-indigo-700"
              }`}
            >
              {latestPlan ? (
                <AnimatedCounter value={currentSpend} currency={currency} />
              ) : (
                "—"
              )}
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
              Money Left
            </div>
            <div
              className={`mt-1 font-mono text-base font-bold ${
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
        </div>

        <div className="overflow-hidden rounded-xl border border-amber-200 bg-amber-50/40">
          <div className="h-1 w-full bg-amber-500" />
          <div className="p-3.5">
            <div className="text-[11px] font-semibold text-amber-800">
              {savedVsV1 > 0 ? "Saved vs v1" : "Drafts"}
            </div>
            <div className="mt-1 font-mono text-base font-bold text-amber-900">
              {savedVsV1 > 0 ? (
                <>
                  +<AnimatedCounter value={savedVsV1} currency={currency} />
                </>
              ) : (
                `v${Math.max(1, plans.length)}`
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Concise Agent Thread */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-baseline justify-between border-b border-slate-100 pb-2.5">
          <h3 className="text-sm font-semibold text-[#0F1E3D]">Agent Run</h3>
          <span className="font-mono text-xs text-slate-500">
            {logs.length} updates
          </span>
        </div>

        <ol aria-live="polite" className="mt-3 space-y-2.5">
          {logs.map((entry, idx) => (
            <li
              key={entry.id}
              style={{ animationDelay: `${Math.min(idx * 45, 220)}ms` }}
              className={`animate-fade-slide rounded-xl border p-3.5 ${agentAccentClass(
                entry.agent,
                entry.flagged
              )}`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${agentDotClass(
                      entry.agent,
                      entry.flagged
                    )}`}
                  />
                  <span className="font-semibold text-[#0F1E3D]">
                    {entry.agent}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${agentRolePillClass(
                      entry.agent,
                      entry.flagged
                    )}`}
                  >
                    {entry.role}
                    {entry.round ? ` · Round ${entry.round}` : ""}
                  </span>
                </div>
                <span className="font-mono text-xs text-slate-400">
                  {entry.timestamp}
                </span>
              </div>
              <p
                className={`mt-1.5 line-clamp-2 text-xs leading-relaxed ${
                  entry.flagged ? "text-red-700" : "text-slate-600"
                }`}
              >
                {entry.message}
              </p>
              <ReasoningAccordion entry={entry} />
            </li>
          ))}

          {activeAgent && (
            <li>
              <ThinkingCard
                title={activeAgent.name}
                role={activeAgent.role}
                message={activeAgent.message}
                startedAt={activeAgent.startedAt}
              />
            </li>
          )}
        </ol>
      </div>

      {showDiffSection && (
        <DiffAndIssuesBlock
          plans={plans}
          critiques={critiques}
          currency={currency}
        />
      )}
    </div>
  );
}
