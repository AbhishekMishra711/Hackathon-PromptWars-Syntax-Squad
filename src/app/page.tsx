"use client";

import { useState } from "react";
import { AgentPipelinePanel, type AgentStageState } from "@/components/AgentPipelinePanel";
import { PlanResultsPanel } from "@/components/PlanResultsPanel";
import type {
  AgentLogEntry,
  AuditIssue,
  CurrencyCode,
  DevilsAdvocateOutput,
  EventInput,
  EventPlan,
  MastermindOutput,
} from "@/types/planner";

const PRESETS: Array<{ label: string; data: EventInput }> = [
  {
    label: "College Fest",
    data: {
      eventType: "College Tech Fest",
      date: "2027-01-24",
      budget: 80000,
      guests: 250,
      currency: "INR",
      notes: "Auditorium + workshop rooms, snacks & lunch, AV setup",
    },
  },
  {
    label: "AI Workshop",
    data: {
      eventType: "AI Agents Workshop",
      date: "2026-12-20",
      budget: 25000,
      guests: 60,
      currency: "INR",
      notes: "Half-day session, Wi-Fi & power strips, coffee and snacks",
    },
  },
  {
    label: "Birthday Party",
    data: {
      eventType: "Birthday Party",
      date: "2026-12-28",
      budget: 30000,
      guests: 45,
      currency: "INR",
      notes: "Evening rooftop venue, music, cake, dinner buffet",
    },
  },
];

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

  const [logs, setLogs] = useState<AgentLogEntry[]>([]);
  const [mastermind, setMastermind] = useState<MastermindOutput | null>(null);
  const [plans, setPlans] = useState<EventPlan[]>([]);
  const [critiques, setCritiques] = useState<DevilsAdvocateOutput[]>([]);
  const [selectedVersionIndex, setSelectedVersionIndex] = useState(0);

  const pushLog = (entry: Omit<AgentLogEntry, "id">) => {
    setLogs((prev) => [
      ...prev,
      {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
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

  // On Vercel, /api/py_validate hits api/py_validate.py directly.
  // Locally in next dev, /api/py_validate is 404 so devils-advocate executes python/validate_plan.py on the server.
  async function runOptionalVercelPythonCheck(
    eventInput: EventInput,
    plan: EventPlan
  ): Promise<AuditIssue[] | undefined> {
    try {
      const res = await fetch("/api/py_validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: eventInput, plan }),
      });
      if (!res.ok) return undefined;
      const data = (await res.json()) as { issues?: AuditIssue[] };
      return Array.isArray(data.issues) ? data.issues : undefined;
    } catch {
      return undefined;
    }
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

    try {
      // 1. Mastermind
      setStages({
        mastermind: "active",
        workhorse: "idle",
        devilsAdvocate: "idle",
      });
      pushLog({
        agent: "Mastermind",
        message: "Breaking event into tasks for Workhorse.",
      });

      const mmRes = await postJson<{ output: MastermindOutput }>(
        "/api/agents/mastermind",
        { input }
      );
      setMastermind(mmRes.output);
      pushLog({
        agent: "Mastermind",
        message: mmRes.output.summary,
      });

      // 2. Workhorse v1
      setStages({
        mastermind: "done",
        workhorse: "active",
        devilsAdvocate: "idle",
      });
      pushLog({
        agent: "Workhorse",
        round: 1,
        message: "Creating initial schedule, budget split, and checklist.",
      });

      const wh1Res = await postJson<{ output: EventPlan }>(
        "/api/agents/workhorse",
        { input, mastermind: mmRes.output }
      );
      let currentPlan = wh1Res.output;
      setPlans([currentPlan]);
      setSelectedVersionIndex(0);
      pushLog({
        agent: "Workhorse",
        round: 1,
        message: currentPlan.summary,
      });

      // 3. Devil's Advocate Round 1
      setStages({
        mastermind: "done",
        workhorse: "done",
        devilsAdvocate: "active",
      });
      pushLog({
        agent: "Devil's Advocate",
        round: 1,
        message: "Verifying budget sum, schedule overlaps, and logistics.",
      });

      const pyIssues1 = await runOptionalVercelPythonCheck(input, currentPlan);
      const da1Res = await postJson<{ output: DevilsAdvocateOutput }>(
        "/api/agents/devils-advocate",
        {
          input,
          plan: currentPlan,
          round: 1,
          pythonIssues: pyIssues1,
        }
      );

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
          round: 1,
          message: `Found ${firstCritique.issues.length} issue(s); sent back to Workhorse.`,
        });

        // 4. Workhorse v2
        pushLog({
          agent: "Workhorse",
          round: 2,
          message: "Fixing flagged issues in the plan.",
        });

        const wh2Res = await postJson<{ output: EventPlan }>(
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
          round: 2,
          message: currentPlan.summary,
        });

        // 5. Devil's Advocate Round 2
        setStages({
          mastermind: "done",
          workhorse: "done",
          devilsAdvocate: "active",
        });
        const pyIssues2 = await runOptionalVercelPythonCheck(input, currentPlan);
        const da2Res = await postJson<{ output: DevilsAdvocateOutput }>(
          "/api/agents/devils-advocate",
          {
            input,
            plan: currentPlan,
            round: 2,
            pythonIssues: pyIssues2,
          }
        );

        const secondCritique = da2Res.output;
        setCritiques((prev) => [...prev, secondCritique]);
        setStages({
          mastermind: "done",
          workhorse: "done",
          devilsAdvocate: secondCritique.approved ? "approved" : "sent_back",
        });
        pushLog({
          agent: "Devil's Advocate",
          round: 2,
          message: secondCritique.revisionBrief,
        });
      } else {
        setStages({
          mastermind: "done",
          workhorse: "done",
          devilsAdvocate: "approved",
        });
        pushLog({
          agent: "Devil's Advocate",
          round: 1,
          message: firstCritique.revisionBrief,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setErrorMsg(msg);
      pushLog({
        agent: "System",
        message: msg,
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
    <div className="min-h-screen bg-slate-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div>
            <h1 className="text-lg font-semibold text-neutral-900">
              AI Event Planner
            </h1>
            <p className="text-xs text-neutral-500">
              Mastermind, Workhorse, and Devil&apos;s Advocate
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[320px_1fr]">
        {/* Left: Input Form */}
        <aside>
          <div className="rounded-lg border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-neutral-900">
              Event Details
            </h2>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={isRunning}
                  onClick={() => setInput(preset.data)}
                  className="rounded border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs text-neutral-700 hover:border-neutral-300 disabled:opacity-50"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleGenerate} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  Event Type
                </label>
                <input
                  type="text"
                  required
                  value={input.eventType}
                  onChange={(e) =>
                    setInput({ ...input, eventType: e.target.value })
                  }
                  className="w-full rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-900 outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={input.date}
                  onChange={(e) => setInput({ ...input, date: e.target.value })}
                  className="w-full rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-900 outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-[1fr_88px] gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">
                    Budget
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
                    className="w-full rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-900 outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">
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
                    className="w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm text-neutral-900 outline-none focus:border-blue-600"
                  >
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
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
                  className="w-full rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-900 outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={input.notes || ""}
                  onChange={(e) =>
                    setInput({ ...input, notes: e.target.value })
                  }
                  className="w-full rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-900 outline-none focus:border-blue-600"
                />
              </div>

              {errorMsg && (
                <div className="rounded-md border border-neutral-300 bg-neutral-100 p-2.5 text-xs text-neutral-800">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isRunning}
                className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {isRunning ? "Generating Plan..." : "Generate Event Plan"}
              </button>
            </form>
          </div>
        </aside>

        {/* Right: Agents + Plan Output */}
        <section className="space-y-5">
          <AgentPipelinePanel
            stages={stages}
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
            <div className="rounded-lg border border-dashed border-neutral-300 bg-white p-8 text-center text-xs text-neutral-500">
              Enter your event details and click{" "}
              <span className="font-medium text-neutral-800">
                Generate Event Plan
              </span>{" "}
              to start.
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
