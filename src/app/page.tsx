"use client";

import { useState } from "react";
import {
  DEFAULT_PRESETS,
  EventBriefForm,
} from "@/components/EventBriefForm";
import {
  PlanResultsPanel,
  type WorkspaceSection,
} from "@/components/PlanResultsPanel";
import { VendorIntakePanel } from "@/components/VendorIntakePanel";
import type {
  AgentLogEntry,
  AgentName,
  AuditIssue,
  DevilsAdvocateOutput,
  EventInput,
  EventPlan,
  MastermindOutput,
  VendorCategoryResult,
  VendorIntakeItem,
} from "@/types/planner";

type AppStage = "landing" | "form" | "vendors" | "results";

function nowMonoTime() {
  return new Date().toLocaleTimeString("en-GB", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function HomePage() {
  const [stage, setStage] = useState<AppStage>("landing");
  const [input, setInput] = useState<EventInput>(DEFAULT_PRESETS[0].data);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeAgent, setActiveAgent] = useState<{
    name: AgentName;
    role: string;
    message: string;
    startedAt: number;
  } | null>(null);

  const [logs, setLogs] = useState<AgentLogEntry[]>([]);
  const [mastermind, setMastermind] = useState<MastermindOutput | null>(null);
  const [vendorIntake, setVendorIntake] = useState<VendorIntakeItem[] | null>(
    null
  );
  const [vendors, setVendors] = useState<VendorCategoryResult[]>([]);
  const [plans, setPlans] = useState<EventPlan[]>([]);
  const [critiques, setCritiques] = useState<DevilsAdvocateOutput[]>([]);
  const [selectedVersionIndex, setSelectedVersionIndex] = useState(0);
  const [activeSection, setActiveSection] =
    useState<WorkspaceSection>("overview");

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

  // Step 1: Mastermind analyzes brief, form disappears cleanly into Step 2 (Vendor Intake)
  const handleSubmitBrief = async () => {
    setErrorMsg(null);
    setIsBusy(true);
    setLogs([]);
    setMastermind(null);
    setVendorIntake(null);
    setVendors([]);
    setPlans([]);
    setCritiques([]);
    setSelectedVersionIndex(0);

    const t0 = Date.now();
    try {
      setActiveAgent({
        name: "Mastermind",
        role: "Planner",
        message: "Breaking down tasks and listing required rentals...",
        startedAt: t0,
      });

      const mmRes = await postJson<{ output: MastermindOutput }>(
        "/api/agents/mastermind",
        { input }
      );
      const durationSeconds = (Date.now() - t0) / 1000;
      setMastermind(mmRes.output);
      pushLog({
        agent: "Mastermind",
        role: "Planner",
        durationSeconds,
        reasoningSteps: mmRes.output.reasoningSteps,
        message: mmRes.output.summary,
      });

      const rentals: VendorIntakeItem[] =
        mmRes.output.requiredRentals.length > 0
          ? mmRes.output.requiredRentals.map((r) => ({
              id: r.id,
              itemName: r.itemName,
              category: r.category,
              reason: r.reason,
              hasOwnVendor: false,
              ownVendorName: "",
              ownVendorPrice: "",
            }))
          : [
              {
                id: "rent-catering",
                itemName: "Catering & Refreshments",
                category: "Catering",
                reason: "Food and drinks for guests.",
                hasOwnVendor: false,
                ownVendorName: "",
                ownVendorPrice: "",
              },
              {
                id: "rent-av",
                itemName: "Sound & AV Equipment",
                category: "AV & Sound",
                reason: "Audio and presentation gear.",
                hasOwnVendor: false,
                ownVendorName: "",
                ownVendorPrice: "",
              },
            ];

      setVendorIntake(rentals);
      setStage("vendors");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not analyze brief.";
      setErrorMsg(msg);
    } finally {
      setActiveAgent(null);
      setIsBusy(false);
    }
  };

  const handleUpdateVendorItem = (
    id: string,
    patch: Partial<VendorIntakeItem>
  ) => {
    setVendorIntake((prev) =>
      prev
        ? prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
        : prev
    );
  };

  // Step 2 -> 3: Search vendors + Dynamic revision loop (no hardcoded 2-round limit)
  const handleConfirmVendorsAndBuild = async () => {
    if (!mastermind || !vendorIntake) return;
    setErrorMsg(null);
    setIsBusy(true);

    try {
      const searchCount = vendorIntake.filter((v) => !v.hasOwnVendor).length;
      const tSearch = Date.now();
      setStage("results");
      setActiveSection("view-run");
      setActiveAgent({
        name: "Workhorse",
        role: "Builder",
        message:
          searchCount > 0
            ? `Searching real vendors for ${searchCount} item(s) near ${input.location}...`
            : "Recording your vendor quotes...",
        startedAt: tSearch,
      });

      const vendorRes = await postJson<{ results: VendorCategoryResult[] }>(
        "/api/vendors/search",
        {
          items: vendorIntake,
          location: input.location,
          guests: input.guests,
          currency: input.currency,
        }
      );
      const resolvedVendors = vendorRes.results;
      setVendors(resolvedVendors);
      setVendorIntake(null);

      // Dynamic multi-round loop governed by Devil's Advocate approval
      const maxSafetyRounds = 4;
      let round = 1;
      let previousPlan: EventPlan | null = null;
      let previousCritique: DevilsAdvocateOutput | null = null;
      let shouldContinue = true;

      while (shouldContinue && round <= maxSafetyRounds) {
        const tWork = round === 1 ? tSearch : Date.now();
        setActiveAgent({
          name: "Workhorse",
          role: "Builder",
          message:
            round === 1
              ? "Drafting the schedule, budget table, and checklist..."
              : `Revising draft v${round} to resolve flagged issues and trim extra spend...`,
          startedAt: tWork,
        });

        const whRes: { output: EventPlan } = await postJson<{
          output: EventPlan;
        }>("/api/agents/workhorse", {
          input,
          mastermind,
          vendorResults: resolvedVendors,
          revisionContext:
            previousPlan && previousCritique
              ? {
                  previousPlan,
                  critique: previousCritique,
                  version: round,
                }
              : undefined,
        });

        const currentPlan: EventPlan = whRes.output;
        previousPlan = currentPlan;
        setPlans((prev) => {
          const next = [...prev, currentPlan];
          setSelectedVersionIndex(next.length - 1);
          return next;
        });

        pushLog({
          agent: "Workhorse",
          role: "Builder",
          round,
          durationSeconds: (Date.now() - tWork) / 1000,
          reasoningSteps: currentPlan.reasoningSteps,
          message: currentPlan.summary,
        });

        const tDa = Date.now();
        setActiveAgent({
          name: "Devil's Advocate",
          role: "Reviewer",
          message: `Checking Round ${round} budget totals, overlaps, and logistics...`,
          startedAt: tDa,
        });

        const pyIssues = await runOptionalVercelPythonCheck(input, currentPlan);
        const daRes = await postJson<{ output: DevilsAdvocateOutput }>(
          "/api/agents/devils-advocate",
          {
            input,
            plan: currentPlan,
            round,
            pythonIssues: pyIssues,
          }
        );

        const critique = daRes.output;
        previousCritique = critique;
        setCritiques((prev) => [...prev, critique]);

        pushLog({
          agent: "Devil's Advocate",
          role: "Reviewer",
          round,
          flagged: critique.sendBackToWorkhorse,
          durationSeconds: (Date.now() - tDa) / 1000,
          reasoningSteps: critique.reasoningSteps,
          message: critique.sendBackToWorkhorse
            ? `Flagged ${critique.issues.length} issue(s) and sent back for Round ${round + 1}.`
            : critique.revisionBrief,
        });

        shouldContinue = critique.sendBackToWorkhorse && !critique.approved;
        round += 1;
      }

      setActiveSection("overview");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not build plan.";
      setErrorMsg(msg);
      pushLog({
        agent: "System",
        role: "Eventwise",
        flagged: true,
        message: msg,
      });
    } finally {
      setActiveAgent(null);
      setIsBusy(false);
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

  const handleUpdateBudgetAmount = (
    planIdx: number,
    budgetItemId: string,
    newAmount: number
  ) => {
    setPlans((prev) =>
      prev.map((plan, idx) => {
        if (idx !== planIdx) return plan;
        const nextSplit = plan.budgetSplit.map((b) =>
          b.id === budgetItemId
            ? {
                ...b,
                allocatedAmount: newAmount,
                percentage:
                  input.budget > 0
                    ? Math.round((newAmount / input.budget) * 1000) / 10
                    : 0,
              }
            : b
        );
        const nextTotal = nextSplit.reduce(
          (sum, b) => sum + b.allocatedAmount,
          0
        );
        return {
          ...plan,
          budgetSplit: nextSplit,
          totalAllocated: nextTotal,
        };
      })
    );
  };

  const handleUpdateVendorEstimate = (itemId: string, newAmount: number) => {
    const targetVendor = vendors.find((v) => v.itemId === itemId);
    setVendors((prev) =>
      prev.map((v) =>
        v.itemId === itemId ? { ...v, estimatedAverage: newAmount } : v
      )
    );
    if (!targetVendor || plans.length === 0) return;

    const currentPlan = plans[selectedVersionIndex];
    if (!currentPlan) return;
    const matchedBudget = currentPlan.budgetSplit.find((b) =>
      b.category.toLowerCase().includes(targetVendor.category.toLowerCase()) ||
      targetVendor.category.toLowerCase().includes(b.category.toLowerCase())
    );
    if (matchedBudget) {
      handleUpdateBudgetAmount(selectedVersionIndex, matchedBudget.id, newAmount);
    }
  };

  const startWithPreset = (presetData: EventInput) => {
    setInput(presetData);
    setErrorMsg(null);
    setStage("form");
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F8FAFC] text-[#0F1E3D]">
      {/* Header */}
      <header className="shrink-0 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3">
          <button
            type="button"
            onClick={() => setStage("landing")}
            className="flex items-center gap-2.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30"
          >
            <img
              src="/eventwise-logo.svg"
              alt="Eventwise logo"
              className="h-8 w-8 rounded-lg"
            />
            <span className="text-lg font-bold tracking-tight text-[#0F1E3D]">
              Eventwise
            </span>
          </button>

          <nav aria-label="Primary" className="flex items-center gap-3">
            {plans.length > 0 && stage !== "results" && (
              <button
                type="button"
                onClick={() => setStage("results")}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0F1E3D] transition hover:border-[#1E4EEB] hover:text-[#1E4EEB]"
              >
                View Run-Sheet
              </button>
            )}
            {stage === "landing" && (
              <button
                type="button"
                onClick={() => setStage("form")}
                className="rounded-lg bg-[#1E4EEB] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40"
              >
                Plan an Event
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content Area (fits viewport; panels scroll internally if needed) */}
      <main className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col overflow-y-auto px-5 py-5">
        {stage === "landing" && (
          <div className="flex min-h-full flex-col justify-between gap-6">
            {/* Hero Section */}
            <section className="grid grid-cols-1 items-center gap-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 lg:grid-cols-[1.05fr_0.95fr]">
              <div className="space-y-5">
                <span className="inline-block rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-[#1E4EEB]">
                  Event Planning Workspace
                </span>
                <h1 className="text-3xl font-bold tracking-tight text-[#0F1E3D] sm:text-4xl">
                  Plan, check and finalize your event.
                </h1>
                <p className="max-w-lg text-sm leading-relaxed text-slate-600">
                  Enter your brief once. Eventwise splits the work across three
                  focused reviewers, sources real local vendors, verifies budget
                  totals and timings in code, and exports a clean Word or PDF
                  run-sheet.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setStage("form")}
                    className="rounded-xl bg-[#1E4EEB] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40"
                  >
                    Start Planning
                  </button>
                  {DEFAULT_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => startWithPreset(preset.data)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700 transition hover:border-[#1E4EEB] hover:bg-blue-50 hover:text-[#1E4EEB]"
                    >
                      Try {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-center">
                <img
                  src="/hero-eventwise.svg"
                  alt="Eventwise schedule, budget, and checklist overview"
                  className="w-full max-w-md rounded-xl border border-slate-100"
                />
              </div>
            </section>

            {/* Compact 3-Step Strip */}
            <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="font-mono text-xs font-semibold text-[#1E4EEB]">
                  01 · Brief
                </div>
                <div className="mt-1 text-sm font-semibold text-[#0F1E3D]">
                  Set budget, guests &amp; venue
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  All assumptions and defaults stay visible before anything runs.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="font-mono text-xs font-semibold text-amber-600">
                  02 · Vendors
                </div>
                <div className="mt-1 text-sm font-semibold text-[#0F1E3D]">
                  Use yours or search locally
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Bring confirmed quotes or run real web searches with source
                  links.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="font-mono text-xs font-semibold text-emerald-700">
                  03 · Verify &amp; Export
                </div>
                <div className="mt-1 text-sm font-semibold text-[#0F1E3D]">
                  Catch flaws &amp; trim waste
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Code validates sums and overlaps; export clean Word or PDF.
                </p>
              </div>
            </section>
          </div>
        )}

        {stage === "form" && (
          <div className="my-auto py-2">
            <EventBriefForm
              input={input}
              onChange={setInput}
              onSubmit={handleSubmitBrief}
              onBackToHome={() => setStage("landing")}
              isBusy={isBusy}
              errorMsg={errorMsg}
            />
          </div>
        )}

        {stage === "vendors" && vendorIntake && (
          <div className="my-auto py-2">
            <VendorIntakePanel
              items={vendorIntake}
              location={input.location}
              currency={input.currency}
              onUpdateItem={handleUpdateVendorItem}
              onConfirm={handleConfirmVendorsAndBuild}
              onBackToBrief={() => setStage("form")}
              isBusy={isBusy}
              errorMsg={errorMsg}
            />
          </div>
        )}

        {stage === "results" && (
          <div className="flex min-h-0 flex-1">
            <PlanResultsPanel
              input={input}
              plans={plans}
              selectedVersionIndex={selectedVersionIndex}
              onSelectVersion={setSelectedVersionIndex}
              onToggleChecklist={handleToggleChecklist}
              onUpdateBudgetAmount={handleUpdateBudgetAmount}
              onUpdateVendorEstimate={handleUpdateVendorEstimate}
              vendors={vendors}
              critiques={critiques}
              logs={logs}
              activeAgent={activeAgent}
              activeSection={activeSection}
              onChangeSection={setActiveSection}
              isBusy={isBusy}
              onEditBrief={() => setStage("form")}
            />
          </div>
        )}
      </main>

      {/* Clean Small Footer */}
      <footer className="shrink-0 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-2.5 text-xs text-slate-500">
          <span className="font-semibold text-[#0F1E3D]">Eventwise</span>
          <span>Built for PromptWars x Syntax Squad</span>
        </div>
      </footer>
    </div>
  );
}
