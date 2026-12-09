"use client";

import { useState } from "react";
import { AgentPipelinePanel } from "@/components/AgentPipelinePanel";
import { PlanResultsPanel } from "@/components/PlanResultsPanel";
import type {
  AgentLogEntry,
  AgentName,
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
    label: "Workshop",
    data: {
      eventType: "Hands-On Workshop",
      date: "2026-12-20",
      budget: 25000,
      guests: 60,
      currency: "INR",
      notes: "Half-day session, Wi-Fi & power strips, coffee and snacks",
    },
  },
  {
    label: "Birthday",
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

function nowMonoTime() {
  return new Date().toLocaleTimeString("en-GB", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function HomePage() {
  const [input, setInput] = useState<EventInput>(PRESETS[0].data);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeAgent, setActiveAgent] = useState<{
    name: AgentName;
    role: string;
    message: string;
  } | null>(null);

  const [logs, setLogs] = useState<AgentLogEntry[]>([]);
  const [plans, setPlans] = useState<EventPlan[]>([]);
  const [critiques, setCritiques] = useState<DevilsAdvocateOutput[]>([]);
  const [selectedVersionIndex, setSelectedVersionIndex] = useState(0);

  const pushLog = (entry: Omit<AgentLogEntry, "id" | "timestamp">) => {
    setLogs((prev) => [
      ...prev,
      {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: nowMonoTime(),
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
    setPlans([]);
    setCritiques([]);
    setSelectedVersionIndex(0);

    try {
      // 1. Mastermind
      setActiveAgent({
        name: "Mastermind",
        role: "Planner",
        message: "Mastermind is breaking the event into tasks...",
      });

      const mmRes = await postJson<{ output: MastermindOutput }>(
        "/api/agents/mastermind",
        { input }
      );
      pushLog({
        agent: "Mastermind",
        role: "Planner",
        message: mmRes.output.summary,
      });

      // 2. Workhorse v1
      setActiveAgent({
        name: "Workhorse",
        role: "Builder",
        message: "Workhorse is drafting the schedule, budget, and checklist...",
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
        role: "Builder",
        round: 1,
        message: currentPlan.summary,
      });

      // 3. Devil's Advocate Round 1 (max 2 rounds)
      setActiveAgent({
        name: "Devil's Advocate",
        role: "Reviewer",
        message: "Devil's Advocate is checking budget math and schedule overlaps...",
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
        pushLog({
          agent: "Devil's Advocate",
          role: "Reviewer",
          round: 1,
          flagged: true,
          message: `Flagged ${firstCritique.issues.length} issue(s) and sent the draft back to Workhorse.`,
        });

        // 4. Workhorse v2
        setActiveAgent({
          name: "Workhorse",
          role: "Builder",
          message: "Workhorse is revising the plan to fix the flagged issues...",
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
          role: "Builder",
          round: 2,
          message: currentPlan.summary,
        });

        // 5. Devil's Advocate Round 2
        setActiveAgent({
          name: "Devil's Advocate",
          role: "Reviewer",
          message: "Devil's Advocate is verifying the revised run-sheet...",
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
        pushLog({
          agent: "Devil's Advocate",
          role: "Reviewer",
          round: 2,
          flagged: !secondCritique.approved,
          message: secondCritique.revisionBrief,
        });
      } else {
        pushLog({
          agent: "Devil's Advocate",
          role: "Reviewer",
          round: 1,
          message: firstCritique.revisionBrief,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setErrorMsg(msg);
      pushLog({
        agent: "System",
        role: "Run-Sheet",
        flagged: true,
        message: msg,
      });
    } finally {
      setActiveAgent(null);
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
    <div className="min-h-screen bg-[#F6F3EC] text-[#1A1A1A]">
      {/* Clipboard Sheet Header */}
      <header className="border-b border-[#D8D1C3]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-baseline justify-between gap-2 px-5 py-5 sm:px-8">
          <div>
            <h1 className="font-serif text-2xl font-medium tracking-tight text-[#1A1A1A]">
              Event Run-Sheet
            </h1>
            <p className="mt-0.5 text-sm text-[#5C574F]">
              Schedule, budget split, and checklist prepared by Mastermind,
              Workhorse, and Devil&apos;s Advocate.
            </p>
          </div>
          <div className="font-mono text-xs text-[#5C574F]">
            {input.date} · {input.guests} guests
          </div>
        </div>
      </header>

      {/* Asymmetric Left-Aligned Two-Column Layout */}
      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[340px_1fr]">
        {/* Left: Event Form */}
        <aside>
          <div className="rounded-[6px] border border-[#D8D1C3] bg-[#FBF9F4] p-5">
            <h2 className="font-serif text-lg font-medium text-[#1A1A1A]">
              Event Brief
            </h2>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={isRunning}
                  onClick={() => setInput(preset.data)}
                  className="rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2.5 py-1 text-xs text-[#1A1A1A] hover:border-[#1A1A1A] disabled:opacity-50"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleGenerate} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#5C574F]">
                  Event Type
                </label>
                <input
                  type="text"
                  required
                  value={input.eventType}
                  onChange={(e) =>
                    setInput({ ...input, eventType: e.target.value })
                  }
                  className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#5C574F]">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={input.date}
                  onChange={(e) => setInput({ ...input, date: e.target.value })}
                  className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-3 py-2 font-mono text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
                />
              </div>

              <div className="grid grid-cols-[1fr_84px] gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#5C574F]">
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
                    className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-3 py-2 font-mono text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#5C574F]">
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
                    className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-2 font-mono text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
                  >
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#5C574F]">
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
                  className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-3 py-2 font-mono text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#5C574F]">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={input.notes || ""}
                  onChange={(e) =>
                    setInput({ ...input, notes: e.target.value })
                  }
                  className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
                />
              </div>

              {errorMsg && (
                <div className="rounded-[4px] border border-[#D9481C] bg-[#FDF7F5] p-3 text-xs text-[#D9481C]">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isRunning}
                className="w-full rounded-[4px] bg-[#D9481C] px-4 py-2.5 text-sm font-medium text-[#FBF9F4] hover:bg-[#B83B15] disabled:opacity-60"
              >
                {isRunning ? "Preparing Run-Sheet..." : "Draft Run-Sheet"}
              </button>
            </form>
          </div>
        </aside>

        {/* Right: Vertical Agent Thread, Revisions + Issues, and Final Run-Sheet Tabs */}
        <section className="space-y-6">
          <AgentPipelinePanel
            activeAgent={activeAgent}
            logs={logs}
            plans={plans}
            critiques={critiques}
            currency={input.currency}
          />

          {plans.length > 0 && (
            <PlanResultsPanel
              input={input}
              plans={plans}
              selectedVersionIndex={selectedVersionIndex}
              onSelectVersion={setSelectedVersionIndex}
              onToggleChecklist={handleToggleChecklist}
            />
          )}
        </section>
      </main>
    </div>
  );
}
