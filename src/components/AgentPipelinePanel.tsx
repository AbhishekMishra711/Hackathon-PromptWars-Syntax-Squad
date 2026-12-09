"use client";

import type {
  AgentLogEntry,
  DevilsAdvocateOutput,
  MastermindOutput,
} from "@/types/planner";

export type AgentStageState =
  | "idle"
  | "active"
  | "done"
  | "sent_back"
  | "approved";

interface AgentPipelinePanelProps {
  stages: {
    mastermind: AgentStageState;
    workhorse: AgentStageState;
    devilsAdvocate: AgentStageState;
  };
  logs: AgentLogEntry[];
  mastermind: MastermindOutput | null;
  critiques: DevilsAdvocateOutput[];
}

function stageText(state: AgentStageState) {
  switch (state) {
    case "active":
      return "Working...";
    case "done":
      return "Done";
    case "sent_back":
      return "Sent back";
    case "approved":
      return "Approved";
    default:
      return "Waiting";
  }
}

function stageCardClass(state: AgentStageState) {
  if (state === "active") {
    return "border-blue-600 bg-blue-50/40";
  }
  return "border-neutral-200 bg-white";
}

export function AgentPipelinePanel({
  stages,
  logs,
  mastermind,
  critiques,
}: AgentPipelinePanelProps) {
  const latestCritique = critiques[critiques.length - 1] ?? null;

  return (
    <div className="space-y-4">
      {/* Three Agents */}
      <div className="rounded-lg border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-neutral-900">Agents</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className={`rounded-md border p-3 ${stageCardClass(stages.mastermind)}`}>
            <div className="flex items-center justify-between text-sm font-medium text-neutral-900">
              <span>1. Mastermind</span>
              <span className={stages.mastermind === "active" ? "text-xs text-blue-600" : "text-xs text-neutral-500"}>
                {stageText(stages.mastermind)}
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-600">
              Splits the event into tasks.
            </p>
          </div>

          <div className={`rounded-md border p-3 ${stageCardClass(stages.workhorse)}`}>
            <div className="flex items-center justify-between text-sm font-medium text-neutral-900">
              <span>2. Workhorse</span>
              <span className={stages.workhorse === "active" ? "text-xs text-blue-600" : "text-xs text-neutral-500"}>
                {stageText(stages.workhorse)}
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-600">
              Creates schedule, budget, and checklist.
            </p>
          </div>

          <div className={`rounded-md border p-3 ${stageCardClass(stages.devilsAdvocate)}`}>
            <div className="flex items-center justify-between text-sm font-medium text-neutral-900">
              <span>3. Devil&apos;s Advocate</span>
              <span className={stages.devilsAdvocate === "active" ? "text-xs text-blue-600" : "text-xs text-neutral-500"}>
                {stageText(stages.devilsAdvocate)}
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-600">
              Checks mistakes and sends fixes back.
            </p>
          </div>
        </div>
      </div>

      {/* Agent Updates + Devil's Advocate Issues */}
      {(logs.length > 0 || mastermind || latestCritique) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-neutral-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-neutral-900">
              Agent Messages
            </h3>
            <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="border-b border-neutral-100 pb-2 text-xs last:border-b-0 last:pb-0"
                >
                  <span className="font-medium text-neutral-900">
                    {entry.agent}
                    {entry.round ? ` (Round ${entry.round})` : ""}:
                  </span>{" "}
                  <span className="text-neutral-700">{entry.message}</span>
                </div>
              ))}
            </div>

            {mastermind && mastermind.tasks.length > 0 && (
              <div className="mt-4 border-t border-neutral-200 pt-3">
                <div className="text-xs font-semibold text-neutral-800">
                  Assigned Tasks
                </div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-neutral-600">
                  {mastermind.tasks.map((task) => (
                    <li key={task.id}>{task.title}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="rounded-lg border border-neutral-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-neutral-900">
              Devil&apos;s Advocate Issues
            </h3>
            {critiques.length === 0 ? (
              <p className="mt-3 text-xs text-neutral-500">
                Waiting for draft plan to review.
              </p>
            ) : (
              <div className="mt-3 max-h-72 space-y-4 overflow-y-auto">
                {critiques.map((c, idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="text-xs font-medium text-neutral-700">
                      Round {idx + 1} — {c.approved ? "Approved" : "Sent back to Workhorse"}
                    </div>
                    {c.issues.length === 0 ? (
                      <p className="text-xs text-neutral-600">
                        No issues found.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {c.issues.map((issue) => (
                          <li
                            key={issue.id}
                            className="rounded border border-neutral-200 bg-neutral-50 p-2.5 text-xs"
                          >
                            <div className="text-neutral-900">
                              <span className="font-semibold">Wrong:</span>{" "}
                              {issue.problem}
                            </div>
                            <div className="mt-1 text-neutral-700">
                              <span className="font-semibold text-blue-600">
                                Fix:
                              </span>{" "}
                              {issue.fix}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
