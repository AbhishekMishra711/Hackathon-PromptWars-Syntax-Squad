"use client";

import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Hammer,
  Loader2,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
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
  revisionRound: number;
  logs: AgentLogEntry[];
  mastermind: MastermindOutput | null;
  critiques: DevilsAdvocateOutput[];
}

function stageBadge(state: AgentStageState) {
  switch (state) {
    case "active":
      return "border-indigo-400/60 bg-indigo-500/15 text-indigo-200 shadow-[0_0_24px_-6px_rgba(99,102,241,0.55)]";
    case "done":
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-200";
    case "sent_back":
      return "border-amber-500/50 bg-amber-500/15 text-amber-200";
    case "approved":
      return "border-emerald-400/60 bg-emerald-500/15 text-emerald-200 shadow-[0_0_24px_-6px_rgba(16,185,129,0.45)]";
    default:
      return "border-slate-800 bg-slate-900/70 text-slate-400";
  }
}

function stageLabel(state: AgentStageState) {
  switch (state) {
    case "active":
      return "Working...";
    case "done":
      return "Completed";
    case "sent_back":
      return "Sent Back";
    case "approved":
      return "Approved";
    default:
      return "Standby";
  }
}

export function AgentPipelinePanel({
  stages,
  revisionRound,
  logs,
  mastermind,
  critiques,
}: AgentPipelinePanelProps) {
  const latestCritique = critiques[critiques.length - 1] ?? null;
  const firstCritique = critiques[0] ?? null;

  return (
    <div className="space-y-4">
      {/* Agent Trio Visual Pipeline */}
      <div className="rounded-2xl border border-slate-800/90 bg-slate-950/80 p-4 backdrop-blur">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              The Agent Trio Pipeline
            </h2>
            <p className="text-xs text-slate-400">
              Multi-agent orchestration with live critique &amp; send-back loop
            </p>
          </div>
          {revisionRound > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              <RotateCcw className="h-3.5 w-3.5" />
              Iteration Round {revisionRound}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
          {/* Mastermind */}
          <div
            className={`rounded-xl border p-3.5 transition-all ${stageBadge(stages.mastermind)}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Brain className="h-4 w-4 shrink-0 text-violet-400" />
                <span className="text-sm font-semibold">1. Mastermind</span>
              </div>
              {stages.mastermind === "active" ? (
                <Loader2 className="h-4 w-4 animate-spin text-indigo-300" />
              ) : stages.mastermind === "done" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              ) : null}
            </div>
            <p className="mt-1 text-xs opacity-80">
              Breaks event into tasks &amp; constraints
            </p>
            <div className="mt-2 text-[11px] font-medium uppercase tracking-wide opacity-90">
              {stageLabel(stages.mastermind)}
            </div>
          </div>

          <div className="hidden justify-center md:flex">
            <ArrowRight className="h-4 w-4 text-slate-600" />
          </div>

          {/* Workhorse */}
          <div
            className={`rounded-xl border p-3.5 transition-all ${stageBadge(stages.workhorse)}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Hammer className="h-4 w-4 shrink-0 text-sky-400" />
                <span className="text-sm font-semibold">2. Workhorse</span>
              </div>
              {stages.workhorse === "active" ? (
                <Loader2 className="h-4 w-4 animate-spin text-sky-300" />
              ) : stages.workhorse === "done" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              ) : null}
            </div>
            <p className="mt-1 text-xs opacity-80">
              Builds schedule, budget split &amp; checklist
            </p>
            <div className="mt-2 text-[11px] font-medium uppercase tracking-wide opacity-90">
              {stageLabel(stages.workhorse)}
            </div>
          </div>

          <div className="hidden justify-center md:flex">
            <ArrowRight className="h-4 w-4 text-slate-600" />
          </div>

          {/* Devil's Advocate */}
          <div
            className={`rounded-xl border p-3.5 transition-all ${stageBadge(stages.devilsAdvocate)}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
                <span className="text-sm font-semibold">
                  3. Devil&apos;s Advocate
                </span>
              </div>
              {stages.devilsAdvocate === "active" ? (
                <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
              ) : stages.devilsAdvocate === "approved" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              ) : stages.devilsAdvocate === "sent_back" ? (
                <AlertTriangle className="h-4 w-4 text-amber-400" />
              ) : null}
            </div>
            <p className="mt-1 text-xs opacity-80">
              Audits math, clashes &amp; sends fixes back
            </p>
            <div className="mt-2 text-[11px] font-medium uppercase tracking-wide opacity-90">
              {stageLabel(stages.devilsAdvocate)}
            </div>
          </div>
        </div>

        {/* Send-back Banner */}
        {critiques.length > 0 && firstCritique?.sendBackToWorkhorse && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <RotateCcw className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                <strong>Feedback Loop Triggered:</strong> Devil&apos;s Advocate
                found {firstCritique.issues.length} issue(s) in v1 (Score:{" "}
                {firstCritique.readinessScore}/100) and sent work back to
                Workhorse.
              </span>
            </div>
            {latestCritique?.approved && (
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-300">
                Fixed &amp; Approved ({latestCritique.readinessScore}/100)
              </span>
            )}
          </div>
        )}
      </div>

      {/* War Room Activity + Strategy + Audit */}
      {(logs.length > 0 || mastermind || latestCritique) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Live Agent Log & Mastermind Tasks */}
          <div className="rounded-2xl border border-slate-800/90 bg-slate-950/80 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Live Agent War Room
            </h3>
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-slate-800/80 bg-slate-900/70 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-200">
                      {entry.agent}
                      {entry.round ? ` · Round ${entry.round}` : ""}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {entry.timestamp}
                    </span>
                  </div>
                  <div className="mt-0.5 font-medium text-indigo-300">
                    {entry.action}
                  </div>
                  <p className="mt-0.5 text-slate-400">{entry.detail}</p>
                </div>
              ))}
            </div>

            {mastermind && (
              <div className="mt-4 border-t border-slate-800 pt-3">
                <div className="text-xs font-semibold text-violet-300">
                  Mastermind Task Delegation ({mastermind.tasks.length} steps)
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {mastermind.strategySummary}
                </p>
                <ul className="mt-2 space-y-1.5">
                  {mastermind.tasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-start gap-2 rounded-lg bg-slate-900/60 px-2.5 py-1.5 text-xs"
                    >
                      <span className="mt-0.5 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-violet-300">
                        {task.category}
                      </span>
                      <span className="text-slate-300">{task.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Devil's Advocate Audit Report */}
          <div className="rounded-2xl border border-slate-800/90 bg-slate-950/80 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Devil&apos;s Advocate Audit Report
              </h3>
              {latestCritique && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    latestCritique.approved
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  Score: {latestCritique.readinessScore}/100
                </span>
              )}
            </div>

            {critiques.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                Waiting for Workhorse draft to audit...
              </p>
            ) : (
              <div className="mt-3 max-h-80 space-y-3 overflow-y-auto pr-1">
                {critiques.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-200">
                        Audit Round {idx + 1}
                      </span>
                      <span
                        className={`font-medium ${
                          c.approved ? "text-emerald-400" : "text-amber-400"
                        }`}
                      >
                        {c.approved ? "APPROVED" : "SENT BACK FOR FIXES"} ·{" "}
                        {c.readinessScore}/100
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {c.verdictSummary}
                    </p>
                    {c.issues.length > 0 && (
                      <ul className="mt-2 space-y-1.5">
                        {c.issues.map((issue) => (
                          <li
                            key={issue.id}
                            className="rounded-lg border border-slate-800/80 bg-slate-950/70 p-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  issue.severity === "Critical"
                                    ? "bg-rose-500/20 text-rose-300"
                                    : "bg-amber-500/20 text-amber-300"
                                }`}
                              >
                                {issue.severity}
                              </span>
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                                {issue.area}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {issue.source === "DeterministicCheck"
                                  ? "Code Check"
                                  : "AI Critic"}
                              </span>
                            </div>
                            <p className="mt-1 text-slate-200">
                              {issue.description}
                            </p>
                            <p className="mt-0.5 text-[11px] text-indigo-300">
                              Fix: {issue.fixInstruction}
                            </p>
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
