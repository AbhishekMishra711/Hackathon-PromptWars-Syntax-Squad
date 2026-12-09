"use client";

import { useState } from "react";
import {
  Calendar,
  Loader2,
  Rocket,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import {
  AgentPipelinePanel,
  type AgentStageState,
} from "@/components/AgentPipelinePanel";
import { PlanResultsPanel } from "@/components/PlanResultsPanel";
import type {
  AgentLogEntry,
  CurrencyCode,
  DevilsAdvocateOutput,
  EventInput,
  EventPlan,
  MastermindOutput,
} from "@/types/planner";

const PRESETS: Array<{ label: string; data: EventInput }> = [
  {
    label: "College Tech Fest",
    data: {
      eventType: "College Tech Fest & Hackathon",
      date: "2027-01-24",
      budget: 80000,
      guests: 250,
      currency: "INR",
      notes: "Main auditorium + 2 workshop rooms, snacks & lunch, AV + live stream",
    },
  },
  {
    label: "AI Hands-On Workshop",
    data: {
      eventType: "Hands-On AI Agents Workshop",
      date: "2026-12-20",
      budget: 25000,
      guests: 60,
      currency: "INR",
      notes: "Half-day bootcamp, Wi-Fi & power strips needed, coffee + snacks",
    },
  },
  {
    label: "Birthday Party",
    data: {
      eventType: "21st Birthday Evening Party",
      date: "2026-12-28",
      budget: 30000,
      guests: 45,
      currency: "INR",
      notes: "Indoor rooftop venue, music/DJ, cake, dinner buffet & games",
    },
  },
];

function nowTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function HomePage() {
  const [input, setInput] = useState<EventInput>(PRESETS[0].data);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [stages, setStages] = useState<{
    mastermind: AgentStageState;
    workhorse: AgentStageState;
    devilsAdvocate: AgentStageState;
  }>({
    mastermind: "idle",
    workhorse: "idle",
    devilsAdvocate: "idle",
  });

  const [revisionRound, setRevisionRound] = useState(0);
  const [logs, setLogs] = useState<AgentLogEntry[]>([]);
  const [mastermind, setMastermind] = useState<MastermindOutput | null>(null);
  const [plans, setPlans] = useState<EventPlan[]>([]);
  const [critiques, setCritiques] = useState<DevilsAdvocateOutput[]>([]);
  const [selectedVersionIndex, setSelectedVersionIndex] = useState(0);

  const pushLog = (entry: Omit<AgentLogEntry, "id" | "timestamp">) => {
    setLogs((prev) => [
      ...prev,
      {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: nowTime(),
      },
    ]);
  };

  async function postJson<T>(url: string, body: unknown): Promise<T> {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || `Request failed (${res.status})`);
    }
    return data as T;
  }

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsRunning(true);
    setLogs([]);
    setMastermind(null);
    setPlans([]);
    setCritiques([]);
    setSelectedVersionIndex(0);
    setRevisionRound(1);

    try {
      // 1. MASTERMIND
      setStages({
        mastermind: "active",
        workhorse: "idle",
        devilsAdvocate: "idle",
      });
      pushLog({
        agent: "Mastermind",
        action: "Analyzing event parameters & assigning tasks...",
        detail: `${input.eventType} for ${input.guests} guests with ${input.currency} ${input.budget.toLocaleString()} budget.`,
        status: "working",
      });

      const mmRes = await postJson<{
        output: MastermindOutput;
        modelUsed: string;
      }>("/api/agents/mastermind", { input });

      setMastermind(mmRes.output);
      setStages({
        mastermind: "done",
        workhorse: "active",
        devilsAdvocate: "idle",
      });
      pushLog({
        agent: "Mastermind",
        action: `Delegated ${mmRes.output.tasks.length} tasks to Workhorse`,
        detail: `${mmRes.output.strategySummary} (${mmRes.modelUsed})`,
        status: "done",
      });

      // 2. WORKHORSE v1
      pushLog({
        agent: "Workhorse",
        action: "Drafting Plan v1 (Schedule, Budget Split, Checklist)...",
        detail: "Executing Mastermind's assigned tasks.",
        status: "working",
        round: 1,
      });

      const wh1Res = await postJson<{ output: EventPlan; modelUsed: string }>(
        "/api/agents/workhorse",
        { input, mastermind: mmRes.output }
      );

      let currentPlan = wh1Res.output;
      setPlans([currentPlan]);
      setSelectedVersionIndex(0);

      pushLog({
        agent: "Workhorse",
        action: "Completed Plan v1",
        detail: `Generated ${currentPlan.schedule.length} schedule blocks, ${currentPlan.budgetSplit.length} budget categories, and ${currentPlan.checklist.length} checklist items.`,
        status: "done",
        round: 1,
      });

      // 3. DEVIL'S ADVOCATE Round 1
      setStages({
        mastermind: "done",
        workhorse: "done",
        devilsAdvocate: "active",
      });
      pushLog({
        agent: "Devil's Advocate",
        action: "Auditing Plan v1 for budget, timing & risk gaps...",
        detail: "Running deterministic math/overlap checks + AI risk audit.",
        status: "working",
        round: 1,
      });

      const da1Res = await postJson<{
        output: DevilsAdvocateOutput;
        modelUsed: string;
      }>("/api/agents/devils-advocate", {
        input,
        mastermind: mmRes.output,
        plan: currentPlan,
        round: 1,
      });

      const firstCritique = da1Res.output;
      setCritiques([firstCritique]);

      if (firstCritique.sendBackToWorkhorse) {
        setStages({
          mastermind: "done",
          workhorse: "active",
          devilsAdvocate: "sent_back",
        });
        pushLog({
          agent: "Devil's Advocate",
          action: `Rejected v1 (Score ${firstCritique.readinessScore}/100) — Sent Back!`,
          detail: `Found ${firstCritique.issues.length} issue(s): ${firstCritique.verdictSummary}`,
          status: "sent_back",
          round: 1,
        });

        // 4. WORKHORSE v2 (Revision Loop)
        setRevisionRound(2);
        pushLog({
          agent: "Workhorse",
          action: "Revising Plan → v2 based on Devil's Advocate feedback...",
          detail: firstCritique.revisionBrief,
          status: "working",
          round: 2,
        });

        const wh2Res = await postJson<{ output: EventPlan; modelUsed: string }>(
          "/api/agents/workhorse",
          {
            input,
            mastermind: mmRes.output,
            revisionContext: {
              previousPlan: currentPlan,
              critique: firstCritique,
              version: 2,
            },
          }
        );

        currentPlan = wh2Res.output;
        setPlans((prev) => [...prev, currentPlan]);
        setSelectedVersionIndex(1);

        pushLog({
          agent: "Workhorse",
          action: "Completed Revised Plan v2",
          detail:
            currentPlan.changesApplied.length > 0
              ? `Applied ${currentPlan.changesApplied.length} fix(es): ${currentPlan.changesApplied[0]}`
              : "Updated schedule, budget, and checklist.",
          status: "done",
          round: 2,
        });

        // 5. DEVIL'S ADVOCATE Round 2
        setStages({
          mastermind: "done",
          workhorse: "done",
          devilsAdvocate: "active",
        });
        pushLog({
          agent: "Devil's Advocate",
          action: "Re-auditing Plan v2...",
          detail: "Verifying all fixes, math constraints, and schedule buffers.",
          status: "working",
          round: 2,
        });

        const da2Res = await postJson<{
          output: DevilsAdvocateOutput;
          modelUsed: string;
        }>("/api/agents/devils-advocate", {
          input,
          mastermind: mmRes.output,
          plan: currentPlan,
          round: 2,
        });

        const secondCritique = da2Res.output;
        setCritiques((prev) => [...prev, secondCritique]);
        setStages({
          mastermind: "done",
          workhorse: "done",
          devilsAdvocate: secondCritique.approved ? "approved" : "sent_back",
        });

        pushLog({
          agent: "Devil's Advocate",
          action: secondCritique.approved
            ? `Approved Plan v2 (Score ${secondCritique.readinessScore}/100)`
            : `Audit Round 2 Score ${secondCritique.readinessScore}/100`,
          detail: secondCritique.verdictSummary,
          status: secondCritique.approved ? "approved" : "done",
          round: 2,
        });
      } else {
        setStages({
          mastermind: "done",
          workhorse: "done",
          devilsAdvocate: "approved",
        });
        pushLog({
          agent: "Devil's Advocate",
          action: `Approved Plan v1 (Score ${firstCritique.readinessScore}/100)`,
          detail: firstCritique.verdictSummary,
          status: "approved",
          round: 1,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Pipeline failed";
      setErrorMsg(msg);
      pushLog({
        agent: "System",
        action: "Pipeline Error",
        detail: msg,
        status: "error",
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleToggleChecklist = (planIdx: number, itemId: string) => {
    setPlans((prev) =>
      prev.map((plan, idx) =>
        idx !== planIdx
          ? plan
          : {
              ...plan,
              checklist: plan.checklist.map((item) =>
                item.id === itemId
                  ? { ...item, completed: !item.completed }
                  : item
              ),
            }
      )
    );
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/35 via-[#07090f] to-[#07090f]">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-950/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                The Agent Trio · AI Event Planner
              </h1>
              <p className="text-xs text-slate-400">
                Mastermind × Workhorse × Devil&apos;s Advocate · PromptWars
              </p>
            </div>
          </div>

          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            3-Agent Self-Correcting Loop Active
          </span>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[360px_1fr]">
        {/* Left Column: Event Input Form */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-800/90 bg-slate-950/85 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              Event Brief
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Enter your event parameters or pick a quick preset below.
            </p>

            {/* Presets */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={isRunning}
                  onClick={() => setInput(preset.data)}
                  className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-indigo-500/60 hover:text-white disabled:opacity-50"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleGenerate} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Event Type
                </label>
                <input
                  type="text"
                  required
                  value={input.eventType}
                  onChange={(e) =>
                    setInput({ ...input, eventType: e.target.value })
                  }
                  placeholder="e.g. College Fest, Workshop, Birthday"
                  className="w-full rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Calendar className="h-3.5 w-3.5 text-indigo-400" />
                  Event Date
                </label>
                <input
                  type="date"
                  required
                  value={input.date}
                  onChange={(e) => setInput({ ...input, date: e.target.value })}
                  className="w-full rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-[1fr_92px] gap-2">
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                    <Wallet className="h-3.5 w-3.5 text-emerald-400" />
                    Total Budget
                  </label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={input.budget}
                    onChange={(e) =>
                      setInput({
                        ...input,
                        budget: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-full rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Currency
                  </label>
                  <select
                    value={input.currency}
                    onChange={(e) =>
                      setInput({
                        ...input,
                        currency: e.target.value as CurrencyCode,
                      })
                    }
                    className="w-full rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 py-2 text-sm text-white outline-none transition focus:border-indigo-500"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Users className="h-3.5 w-3.5 text-sky-400" />
                  Number of Guests
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={input.guests}
                  onChange={(e) =>
                    setInput({
                      ...input,
                      guests: Math.max(1, Number(e.target.value)),
                    })
                  }
                  className="w-full rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Special Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={input.notes || ""}
                  onChange={(e) =>
                    setInput({ ...input, notes: e.target.value })
                  }
                  placeholder="Venue vibe, veg catering, projector/mic needs..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs text-white outline-none transition focus:border-indigo-500"
                />
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isRunning}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isRunning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Agents Collaborating...
                  </>
                ) : (
                  <>
                    <Rocket className="h-4 w-4" />
                    Launch Agent Trio
                  </>
                )}
              </button>
            </form>
          </div>
        </aside>

        {/* Right Column: Live Agent Trio Pipeline + Blueprint Results */}
        <section className="space-y-5">
          <AgentPipelinePanel
            stages={stages}
            revisionRound={revisionRound}
            logs={logs}
            mastermind={mastermind}
            critiques={critiques}
          />

          {plans.length > 0 ? (
            <PlanResultsPanel
              input={input}
              plans={plans}
              selectedVersionIndex={selectedVersionIndex}
              onSelectVersion={setSelectedVersionIndex}
              onToggleChecklist={handleToggleChecklist}
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 p-10 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-indigo-400/70" />
              <h3 className="mt-3 text-sm font-semibold text-slate-200">
                Ready to Plan &amp; Stress-Test Your Event
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
                Click <strong>Launch Agent Trio</strong> to watch Mastermind
                delegate, Workhorse build your schedule, budget &amp; checklist,
                and Devil&apos;s Advocate catch mistakes before finalizing.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
