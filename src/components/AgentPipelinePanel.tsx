"use client";

import { useEffect, useState } from "react";
import { ThinkingCard } from "@/components/ThinkingCard";
import { formatMoney, friendlyAssistantInfo } from "@/lib/format";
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

function agentDotClass(agent: AgentName, flagged?: boolean): string {
  if (flagged) return "bg-red-500";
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

function agentRolePillClass(agent: AgentName, flagged?: boolean): string {
  if (flagged) return "bg-red-50 text-red-700";
  switch (agent) {
    case "Mastermind":
      return "bg-blue-50 text-[#1E4EEB]";
    case "Workhorse":
      return "bg-emerald-50 text-emerald-700";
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
    <div className="mt-2.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-[#1E4EEB] hover:text-[#1E4EEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30"
      >
        <span>{open ? "▾" : "▸"}</span>
        <span>
          {open ? "Hide reasoning" : "See how this was decided"}
          {entry.durationSeconds !== undefined
            ? ` · ${entry.durationSeconds.toFixed(1)}s`
            : ""}
        </span>
      </button>

      {open && (
        <ul className="mt-2 list-disc space-y-1 rounded-xl border border-slate-200/80 bg-slate-50/70 py-2.5 pl-6 pr-3 text-xs text-slate-700">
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
  const latestCritique = critiques[critiques.length - 1] ?? null;
  // Collapsed cleanly by default once approved so Overview stays uncluttered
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
            Changes &amp; Quality Check{" "}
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
                      {chg}
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500">
              Things caught &amp; fixed
            </div>
            <ul className="mt-2 space-y-2">
              {allIssues.map((issue, idx) => (
                <li
                  key={`${issue.id}-${idx}`}
                  className="rounded-lg border border-red-200/70 bg-red-50/40 p-2.5 text-xs"
                >
                  <div className="font-medium text-[#16233B]">
                    {issue.problem}
                  </div>
                  <div className="mt-1 text-slate-600">
                    <span className="font-medium text-emerald-700">Fixed:</span>{" "}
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

  const hasPlannerDone = logs.some((l) => l.agent === "Mastermind");
  const hasBuilderDone = logs.some((l) => l.agent === "Workhorse");
  const hasCheckerDone = logs.some((l) => l.agent === "Devil's Advocate");

  const stages = [
    {
      label: "1. Requirements",
      done: hasPlannerDone && activeAgent?.name !== "Mastermind",
      active: activeAgent?.name === "Mastermind",
    },
    {
      label: "2. Schedule & Budget",
      done: hasBuilderDone && activeAgent?.name !== "Workhorse",
      active: activeAgent?.name === "Workhorse",
    },
    {
      label: "3. Quality Check",
      done: hasCheckerDone && activeAgent?.name !== "Devil's Advocate",
      active: activeAgent?.name === "Devil's Advocate",
    },
  ];

  const activeInfo = activeAgent
    ? friendlyAssistantInfo(activeAgent.name)
    : null;

  return (
    <div className="space-y-4">
      {/* Live Dynamic Budget Tracker — clean minimalist cards */}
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
            {savedVsV1 > 0 ? "Saved vs Draft 1" : "Plan Draft"}
          </div>
          <div className="mt-1 font-mono text-base font-semibold text-[#16233B]">
            {savedVsV1 > 0 ? (
              <>
                +<AnimatedCounter value={savedVsV1} currency={currency} />
              </>
            ) : (
              `Draft ${Math.max(1, plans.length)}`
            )}
          </div>
        </div>
      </div>

      {/* Live 3-Stage Stepper */}
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200/80 bg-white p-2.5">
        {stages.map((st) => (
          <div
            key={st.label}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
              st.active
                ? "bg-blue-50 text-[#1E4EEB]"
                : st.done
                  ? "bg-emerald-50/70 text-emerald-700"
                  : "text-slate-400"
            }`}
          >
            {st.done ? (
              <span className="text-[11px] font-bold">✓</span>
            ) : st.active ? (
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#1E4EEB]" />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
            )}
            <span className="truncate">{st.label}</span>
          </div>
        ))}
      </div>

      {/* Live Progress Feed */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-4">
        <div className="flex items-baseline justify-between border-b border-slate-100 pb-2.5">
          <h3 className="text-sm font-semibold text-[#16233B]">
            Live AI Progress
          </h3>
          <span className="font-mono text-xs text-slate-400">
            {logs.length} steps
          </span>
        </div>

        <ol aria-live="polite" className="mt-3 space-y-2.5">
          {logs.map((entry, idx) => {
            const info = friendlyAssistantInfo(entry.agent);
            return (
              <li
                key={entry.id}
                style={{ animationDelay: `${Math.min(idx * 45, 220)}ms` }}
                className={`animate-fade-slide rounded-xl border p-3.5 ${
                  entry.flagged
                    ? "border-red-200/80 bg-red-50/30"
                    : "border-slate-200/80 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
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
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${agentRolePillClass(
                        entry.agent,
                        entry.flagged
                      )}`}
                    >
                      {info.role}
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
            );
          })}

          {activeAgent && activeInfo && (
            <li>
              <ThinkingCard
                title={activeInfo.label}
                role={activeInfo.role}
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
