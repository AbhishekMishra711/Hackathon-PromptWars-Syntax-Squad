"use client";

import { useEffect, useState } from "react";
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
  currency: CurrencyCode;
  showDiffSection?: boolean;
}

function formatMoney(amount: number, currency: CurrencyCode) {
  const symbol = currency === "INR" ? "₹" : "$";
  return `${symbol}${amount.toLocaleString("en-IN")}`;
}

function LiveThinkingRow({
  activeAgent,
}: {
  activeAgent: NonNullable<AgentPipelinePanelProps["activeAgent"]>;
}) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setElapsed((Date.now() - activeAgent.startedAt) / 1000);
    const id = setInterval(() => {
      setElapsed((Date.now() - activeAgent.startedAt) / 1000);
    }, 100);
    return () => clearInterval(id);
  }, [activeAgent.startedAt]);

  return (
    <li className="animate-thread-entry border-l-2 border-[#3E5C76] pl-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-sm">
          <span className="font-medium text-[#1A1A1A]">
            {activeAgent.name}
          </span>
          <span className="ml-2 text-xs text-[#5C574F]">
            {activeAgent.role}
          </span>
        </div>
        <span className="font-mono text-xs text-[#3E5C76]">
          {elapsed.toFixed(1)}s
        </span>
      </div>
      <div className="mt-1 flex items-center gap-2 text-xs font-medium text-[#3E5C76]">
        <span className="thinking-dots">Thinking</span>
        <span className="font-normal text-[#5C574F]">{activeAgent.message}</span>
      </div>
      <div className="mt-2 space-y-1.5">
        <div className="skeleton-line h-2.5 w-3/4 rounded-[4px]" />
        <div className="skeleton-line h-2.5 w-1/2 rounded-[4px]" />
      </div>
    </li>
  );
}

function ReasoningAccordion({ entry }: { entry: AgentLogEntry }) {
  const [open, setOpen] = useState(false);

  if (!entry.reasoningSteps || entry.reasoningSteps.length === 0) {
    return null;
  }

  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#E2DDD1] bg-[#F6F3EC] px-2 py-0.5 font-mono text-[11px] text-[#5C574F] hover:border-[#1A1A1A] hover:text-[#1A1A1A]"
      >
        <span>{open ? "v" : ">"}</span>
        <span>
          Thought for{" "}
          {entry.durationSeconds !== undefined
            ? `${entry.durationSeconds.toFixed(1)} seconds`
            : "a moment"}
        </span>
      </button>

      {open && (
        <ul className="mt-2 list-disc space-y-1 rounded-[4px] border border-[#E2DDD1] bg-[#F6F3EC] py-2 pl-6 pr-3 text-xs text-[#3B3833]">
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
  const firstCritique = critiques[0] ?? null;
  const latestCritique = critiques[critiques.length - 1] ?? null;
  const hasRevision = plans.length >= 2 && firstCritique?.sendBackToWorkhorse;
  const diff = hasRevision ? computePlanDiff(plans[0], plans[1]) : null;
  const allIssues = critiques.flatMap((c) => c.issues);

  if (allIssues.length === 0 && !(diff && hasRevision)) {
    return null;
  }

  return (
    <div className="rounded-[6px] border border-[#D8D1C3] bg-[#FBF9F4] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#D8D1C3] pb-2.5">
        <h3 className="font-serif text-base font-medium text-[#1A1A1A]">
          Review &amp; Revisions (v1 → v2)
        </h3>
        <span
          className={`rounded-[4px] px-2 py-0.5 text-[11px] font-medium ${
            latestCritique?.approved
              ? "bg-[#EBF2ED] text-[#4D7259]"
              : "bg-[#FDF1ED] text-[#D9481C]"
          }`}
        >
          {latestCritique?.approved ? "Fixed in v2" : "Open issues"}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-[#5C574F]">
            Plan Changes (v1 → v2)
          </div>
          {!diff ? (
            <p className="mt-2 text-xs text-[#5C574F]">
              Waiting for revised plan (v2).
            </p>
          ) : (
            <div className="mt-2 space-y-2.5 text-xs">
              {diff.budgetChanges.map((b, i) => (
                <div
                  key={`b-${i}`}
                  className="rounded-[4px] border border-[#E2DDD1] bg-[#F6F3EC] px-3 py-2"
                >
                  <span className="font-medium text-[#1A1A1A]">
                    {b.category}:{" "}
                  </span>
                  {b.kind === "changed" && (
                    <>
                      <span className="font-mono text-[#5C574F] line-through">
                        {formatMoney(b.oldAmount ?? 0, currency)}
                      </span>{" "}
                      <span className="rounded-[3px] bg-[#EFE5D2] px-1.5 py-0.5 font-mono font-medium text-[#1A1A1A]">
                        {formatMoney(b.newAmount ?? 0, currency)}
                      </span>
                    </>
                  )}
                  {b.kind === "added" && (
                    <span className="rounded-[3px] bg-[#EFE5D2] px-1.5 py-0.5 font-mono font-medium text-[#1A1A1A]">
                      + {formatMoney(b.newAmount ?? 0, currency)}
                    </span>
                  )}
                  {b.kind === "removed" && (
                    <span className="font-mono text-[#5C574F] line-through">
                      {formatMoney(b.oldAmount ?? 0, currency)} (removed)
                    </span>
                  )}
                </div>
              ))}

              {diff.scheduleChanges.map((s, i) => (
                <div
                  key={`s-${i}`}
                  className="rounded-[4px] border border-[#E2DDD1] bg-[#F6F3EC] px-3 py-2"
                >
                  {s.kind === "changed" && (
                    <>
                      <div className="font-medium text-[#1A1A1A]">
                        {s.newTitle}
                      </div>
                      <div className="mt-0.5">
                        <span className="font-mono text-[#5C574F] line-through">
                          {s.oldTime}
                        </span>{" "}
                        <span className="rounded-[3px] bg-[#EFE5D2] px-1.5 py-0.5 font-mono font-medium text-[#1A1A1A]">
                          {s.newTime}
                        </span>
                      </div>
                    </>
                  )}
                  {s.kind === "added" && (
                    <div>
                      <span className="rounded-[3px] bg-[#EFE5D2] px-1.5 py-0.5 font-mono font-medium text-[#1A1A1A]">
                        + {s.newTime}
                      </span>{" "}
                      <span className="font-medium text-[#1A1A1A]">
                        {s.newTitle}
                      </span>
                    </div>
                  )}
                  {s.kind === "removed" && (
                    <div className="text-[#5C574F] line-through">
                      <span className="font-mono">{s.oldTime}</span>{" "}
                      {s.oldTitle}
                    </div>
                  )}
                </div>
              ))}

              {diff.checklistChanges.map((c, i) => (
                <div
                  key={`c-${i}`}
                  className="rounded-[4px] border border-[#E2DDD1] bg-[#F6F3EC] px-3 py-1.5"
                >
                  {c.kind === "added" ? (
                    <span className="rounded-[3px] bg-[#EFE5D2] px-1 py-0.5 text-[#1A1A1A]">
                      + {c.task}
                    </span>
                  ) : (
                    <span className="text-[#5C574F] line-through">
                      {c.task}
                    </span>
                  )}
                </div>
              ))}

              {diff.budgetChanges.length === 0 &&
                diff.scheduleChanges.length === 0 &&
                diff.checklistChanges.length === 0 &&
                plans[1]?.changesApplied.map((chg, idx) => (
                  <div
                    key={`ca-${idx}`}
                    className="rounded-[4px] border border-[#E2DDD1] bg-[#EFE5D2] px-3 py-2 text-[#1A1A1A]"
                  >
                    {chg}
                  </div>
                ))}
            </div>
          )}
        </div>

        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-[#D9481C]">
            Flagged Issues
          </div>
          <ul className="mt-2 space-y-2">
            {allIssues.map((issue, idx) => (
              <li
                key={`${issue.id}-${idx}`}
                className="rounded-[4px] border border-[#E5C9BF] border-l-2 border-l-[#D9481C] bg-[#FDF7F5] p-2.5 text-xs"
              >
                <div className="font-medium text-[#1A1A1A]">
                  {issue.problem}
                </div>
                <div className="mt-1 text-[#5C574F]">
                  <span className="font-medium text-[#D9481C]">Fix:</span>{" "}
                  {issue.fix}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function AgentPipelinePanel({
  activeAgent,
  logs,
  plans,
  critiques,
  currency,
  showDiffSection = true,
}: AgentPipelinePanelProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-[6px] border border-[#D8D1C3] bg-[#FBF9F4] p-4">
        <div className="flex items-baseline justify-between border-b border-[#D8D1C3] pb-2.5">
          <h2 className="font-serif text-base font-medium text-[#1A1A1A]">
            Agent Activity
          </h2>
          <span className="font-mono text-xs text-[#5C574F]">
            {logs.length > 0 ? `${logs.length} updates` : "Ready"}
          </span>
        </div>

        {logs.length === 0 && !activeAgent ? (
          <p className="mt-3 text-xs text-[#5C574F]">
            Submit the brief on the left to start planning.
          </p>
        ) : (
          <ol className="mt-3 space-y-3">
            {logs.map((entry, idx) => (
              <li
                key={entry.id}
                style={{ animationDelay: `${Math.min(idx * 45, 220)}ms` }}
                className={`animate-thread-entry border-l-2 pl-3.5 ${
                  entry.flagged ? "border-[#D9481C]" : "border-[#D8D1C3]"
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-sm">
                    <span className="font-medium text-[#1A1A1A]">
                      {entry.agent}
                    </span>
                    <span className="ml-2 text-xs text-[#5C574F]">
                      {entry.role}
                      {entry.round ? ` · Round ${entry.round}` : ""}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[#5C574F]">
                    {entry.timestamp}
                  </span>
                </div>
                <p
                  className={`mt-1 line-clamp-2 text-xs leading-relaxed ${
                    entry.flagged ? "text-[#D9481C]" : "text-[#3B3833]"
                  }`}
                >
                  {entry.message}
                </p>
                <ReasoningAccordion entry={entry} />
              </li>
            ))}

            {activeAgent && <LiveThinkingRow activeAgent={activeAgent} />}
          </ol>
        )}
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
