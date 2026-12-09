"use client";

import { computePlanDiff } from "@/lib/plan-diff";
import type {
  AgentLogEntry,
  AgentName,
  CurrencyCode,
  DevilsAdvocateOutput,
  EventPlan,
} from "@/types/planner";

interface AgentPipelinePanelProps {
  activeAgent: { name: AgentName; role: string; message: string } | null;
  logs: AgentLogEntry[];
  plans: EventPlan[];
  critiques: DevilsAdvocateOutput[];
  currency: CurrencyCode;
}

function formatMoney(amount: number, currency: CurrencyCode) {
  const symbol = currency === "INR" ? "₹" : "$";
  return `${symbol}${amount.toLocaleString("en-IN")}`;
}

export function AgentPipelinePanel({
  activeAgent,
  logs,
  plans,
  critiques,
  currency,
}: AgentPipelinePanelProps) {
  const firstCritique = critiques[0] ?? null;
  const latestCritique = critiques[critiques.length - 1] ?? null;
  const hasRevision = plans.length >= 2 && firstCritique?.sendBackToWorkhorse;
  const diff = hasRevision ? computePlanDiff(plans[0], plans[1]) : null;
  const allIssues = critiques.flatMap((c) => c.issues);

  return (
    <div className="space-y-6">
      {/* Vertical Agent Thread */}
      <section className="rounded-[6px] border border-[#D8D1C3] bg-[#FBF9F4] p-5">
        <div className="flex items-baseline justify-between border-b border-[#D8D1C3] pb-3">
          <h2 className="font-serif text-lg font-medium tracking-tight text-[#1A1A1A]">
            Run-Sheet Activity
          </h2>
          <span className="font-mono text-xs text-[#5C574F]">
            {logs.length > 0 ? `${logs.length} updates` : "Standing by"}
          </span>
        </div>

        {logs.length === 0 && !activeAgent ? (
          <p className="mt-4 text-sm text-[#5C574F]">
            Fill in the event details on the left and start the run-sheet to
            follow Mastermind, Workhorse, and Devil&apos;s Advocate here.
          </p>
        ) : (
          <ol className="mt-4 space-y-3">
            {logs.map((entry, idx) => (
              <li
                key={entry.id}
                style={{ animationDelay: `${Math.min(idx * 45, 240)}ms` }}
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
                  className={`mt-1 line-clamp-2 text-sm leading-snug ${
                    entry.flagged ? "text-[#D9481C]" : "text-[#3B3833]"
                  }`}
                >
                  {entry.message}
                </p>
              </li>
            ))}

            {activeAgent && (
              <li className="animate-thread-entry border-l-2 border-[#1A1A1A] pl-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-sm">
                    <span className="font-medium text-[#1A1A1A]">
                      {activeAgent.name}
                    </span>
                    <span className="ml-2 text-xs text-[#5C574F]">
                      {activeAgent.role}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[#5C574F]">
                    Working
                  </span>
                </div>
                <p className="mt-1 text-sm text-[#3B3833]">
                  {activeAgent.message}
                </p>
                <div className="mt-2 space-y-1.5">
                  <div className="skeleton-line h-2.5 w-3/4 rounded-[4px]" />
                  <div className="skeleton-line h-2.5 w-1/2 rounded-[4px]" />
                </div>
              </li>
            )}
          </ol>
        )}
      </section>

      {/* Devil's Advocate Rejection: v1 -> v2 Diff + Concrete Issues Side-by-Side */}
      {(allIssues.length > 0 || (diff && hasRevision)) && (
        <section className="rounded-[6px] border border-[#D8D1C3] bg-[#FBF9F4] p-5">
          <div className="border-b border-[#D8D1C3] pb-3">
            <h2 className="font-serif text-lg font-medium tracking-tight text-[#1A1A1A]">
              Review &amp; Revisions
            </h2>
            <p className="mt-0.5 text-xs text-[#5C574F]">
              {latestCritique?.approved
                ? "Issues caught in Round 1 were fixed in v2."
                : "Concrete flags raised by Devil's Advocate and Python checks."}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            {/* Left: Clear v1 -> v2 Diff */}
            <div>
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#5C574F]">
                Plan Changes (v1 → v2)
              </h3>
              {!diff ? (
                <p className="mt-2 text-sm text-[#5C574F]">
                  Waiting for revised draft (v2)...
                </p>
              ) : (
                <div className="mt-3 space-y-4 text-sm">
                  {diff.budgetChanges.length > 0 && (
                    <div>
                      <div className="mb-1.5 text-xs font-medium text-[#1A1A1A]">
                        Budget Adjustments
                      </div>
                      <ul className="space-y-1.5">
                        {diff.budgetChanges.map((b, i) => (
                          <li
                            key={i}
                            className="rounded-[4px] border border-[#E2DDD1] bg-[#F6F3EC] px-3 py-2 text-xs"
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
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {diff.scheduleChanges.length > 0 && (
                    <div>
                      <div className="mb-1.5 text-xs font-medium text-[#1A1A1A]">
                        Schedule Adjustments
                      </div>
                      <ul className="space-y-1.5">
                        {diff.scheduleChanges.map((s, i) => (
                          <li
                            key={i}
                            className="rounded-[4px] border border-[#E2DDD1] bg-[#F6F3EC] px-3 py-2 text-xs"
                          >
                            {s.kind === "changed" && (
                              <div className="space-y-0.5">
                                <div className="font-medium text-[#1A1A1A]">
                                  {s.newTitle}
                                </div>
                                <div>
                                  <span className="font-mono text-[#5C574F] line-through">
                                    {s.oldTime}
                                  </span>{" "}
                                  <span className="rounded-[3px] bg-[#EFE5D2] px-1.5 py-0.5 font-mono font-medium text-[#1A1A1A]">
                                    {s.newTime}
                                  </span>
                                </div>
                                {s.oldNotes !== s.newNotes && s.newNotes && (
                                  <div className="text-[#3B3833]">
                                    <span className="rounded-[3px] bg-[#EFE5D2] px-1 py-0.5">
                                      {s.newNotes}
                                    </span>
                                  </div>
                                )}
                              </div>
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
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {diff.checklistChanges.length > 0 && (
                    <div>
                      <div className="mb-1.5 text-xs font-medium text-[#1A1A1A]">
                        Checklist Adjustments
                      </div>
                      <ul className="space-y-1.5">
                        {diff.checklistChanges.map((c, i) => (
                          <li
                            key={i}
                            className="rounded-[4px] border border-[#E2DDD1] bg-[#F6F3EC] px-3 py-1.5 text-xs"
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
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {diff.budgetChanges.length === 0 &&
                    diff.scheduleChanges.length === 0 &&
                    diff.checklistChanges.length === 0 &&
                    plans[1]?.changesApplied.length > 0 && (
                      <ul className="space-y-1.5">
                        {plans[1].changesApplied.map((chg, idx) => (
                          <li
                            key={idx}
                            className="rounded-[4px] border border-[#E2DDD1] bg-[#EFE5D2] px-3 py-2 text-xs text-[#1A1A1A]"
                          >
                            {chg}
                          </li>
                        ))}
                      </ul>
                    )}
                </div>
              )}
            </div>

            {/* Right: Concrete Issues List */}
            <div>
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#D9481C]">
                Flagged Issues
              </h3>
              <ul className="mt-3 space-y-2.5">
                {allIssues.map((issue, idx) => (
                  <li
                    key={`${issue.id}-${idx}`}
                    className="rounded-[4px] border border-[#E5C9BF] border-l-2 border-l-[#D9481C] bg-[#FDF7F5] p-3 text-xs"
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
        </section>
      )}
    </div>
  );
}
