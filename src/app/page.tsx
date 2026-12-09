"use client";

import { useState } from "react";
import { AgentPipelinePanel } from "@/components/AgentPipelinePanel";
import {
  DEFAULT_PRESETS,
  EventBriefForm,
} from "@/components/EventBriefForm";
import { PlanResultsPanel } from "@/components/PlanResultsPanel";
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

function nowMonoTime() {
  return new Date().toLocaleTimeString("en-GB", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function HomePage() {
  const [input, setInput] = useState<EventInput>(DEFAULT_PRESETS[0].data);
  const [viewMode, setViewMode] = useState<"planning" | "results">("planning");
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

  // Step 1: Mastermind analyzes brief and identifies rental/vendor items
  const handleStartPlanning = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsBusy(true);
    setViewMode("planning");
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
        message: "Reviewing event brief, constraints, and required rentals...",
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
                reason: "Food and beverages for guests.",
                hasOwnVendor: false,
                ownVendorName: "",
                ownVendorPrice: "",
              },
              {
                id: "rent-av",
                itemName: "Sound & AV Equipment",
                category: "AV & Sound",
                reason: "Audio and presentation setup.",
                hasOwnVendor: false,
                ownVendorName: "",
                ownVendorPrice: "",
              },
            ];

      setVendorIntake(rentals);
      pushLog({
        agent: "Workhorse",
        role: "Builder",
        message: `Identified ${rentals.length} rental/vendor items. Confirm whether you have your own vendors or want a search near ${input.location}.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Planning failed.";
      setErrorMsg(msg);
      pushLog({
        agent: "System",
        role: "Run-Sheet",
        flagged: true,
        message: msg,
      });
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

  // Step 2: Search missing vendors, run Workhorse v1 -> Devil's Advocate R1 -> Workhorse v2 -> Devil's Advocate R2
  const handleConfirmVendorsAndBuild = async () => {
    if (!mastermind || !vendorIntake) return;
    setErrorMsg(null);
    setIsBusy(true);

    try {
      // 2a. Vendor search for any "Search near location" items
      const searchCount = vendorIntake.filter((v) => !v.hasOwnVendor).length;
      const tSearch = Date.now();
      setActiveAgent({
        name: "Workhorse",
        role: "Builder",
        message:
          searchCount > 0
            ? `Searching real vendors for ${searchCount} item(s) near ${input.location}...`
            : "Recording your confirmed vendor quotes...",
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

      // 2b. Workhorse v1
      const tWh1 = Date.now();
      setActiveAgent({
        name: "Workhorse",
        role: "Builder",
        message: "Drafting the schedule, budget table, and checklist...",
        startedAt: tWh1,
      });

      const wh1Res = await postJson<{ output: EventPlan }>(
        "/api/agents/workhorse",
        {
          input,
          mastermind,
          vendorResults: resolvedVendors,
        }
      );

      let currentPlan = wh1Res.output;
      setPlans([currentPlan]);
      setSelectedVersionIndex(0);
      pushLog({
        agent: "Workhorse",
        role: "Builder",
        round: 1,
        durationSeconds: (Date.now() - tSearch) / 1000,
        reasoningSteps: currentPlan.reasoningSteps,
        message: currentPlan.summary,
      });

      // 2c. Devil's Advocate Round 1 (max 2 rounds)
      const tDa1 = Date.now();
      setActiveAgent({
        name: "Devil's Advocate",
        role: "Reviewer",
        message: "Checking budget sums, schedule overlaps, and logistics...",
        startedAt: tDa1,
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
          durationSeconds: (Date.now() - tDa1) / 1000,
          reasoningSteps: firstCritique.reasoningSteps,
          message: `Found ${firstCritique.issues.length} issue(s) and sent the draft back to Workhorse.`,
        });

        // 2d. Workhorse v2
        const tWh2 = Date.now();
        setActiveAgent({
          name: "Workhorse",
          role: "Builder",
          message: "Revising the run-sheet to fix the flagged issues...",
          startedAt: tWh2,
        });

        const wh2Res = await postJson<{ output: EventPlan }>(
          "/api/agents/workhorse",
          {
            input,
            mastermind,
            vendorResults: resolvedVendors,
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
          durationSeconds: (Date.now() - tWh2) / 1000,
          reasoningSteps: currentPlan.reasoningSteps,
          message: currentPlan.summary,
        });

        // 2e. Devil's Advocate Round 2
        const tDa2 = Date.now();
        setActiveAgent({
          name: "Devil's Advocate",
          role: "Reviewer",
          message: "Verifying the revised schedule and budget...",
          startedAt: tDa2,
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
          durationSeconds: (Date.now() - tDa2) / 1000,
          reasoningSteps: secondCritique.reasoningSteps,
          message: secondCritique.revisionBrief,
        });
      } else {
        pushLog({
          agent: "Devil's Advocate",
          role: "Reviewer",
          round: 1,
          durationSeconds: (Date.now() - tDa1) / 1000,
          reasoningSteps: firstCritique.reasoningSteps,
          message: firstCritique.revisionBrief,
        });
      }

      setViewMode("results");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Build failed.";
      setErrorMsg(msg);
      pushLog({
        agent: "System",
        role: "Run-Sheet",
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

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F6F3EC] text-[#1A1A1A]">
      {/* Fixed Header */}
      <header className="shrink-0 border-b border-[#D8D1C3] bg-[#F6F3EC]">
        <div className="mx-auto flex max-w-7xl items-baseline justify-between gap-4 px-5 py-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-serif text-xl font-medium tracking-tight text-[#1A1A1A]">
              Event Run-Sheet
            </h1>
            <span className="text-xs text-[#5C574F]">
              Mastermind · Workhorse · Devil&apos;s Advocate
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="font-mono text-xs text-[#5C574F]">
              {input.location} · {input.date} · {input.guests} guests
            </div>
            {plans.length > 0 && viewMode === "planning" && (
              <button
                type="button"
                onClick={() => setViewMode("results")}
                className="rounded-[4px] border border-[#D8D1C3] bg-[#FBF9F4] px-2.5 py-1 text-xs font-medium text-[#1A1A1A] hover:border-[#1A1A1A]"
              >
                View Run-Sheet
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Viewport Area (no page scroll; panels scroll internally if needed) */}
      <main className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 px-5 py-4">
        {viewMode === "results" && plans.length > 0 ? (
          <PlanResultsPanel
            input={input}
            plans={plans}
            selectedVersionIndex={selectedVersionIndex}
            onSelectVersion={setSelectedVersionIndex}
            onToggleChecklist={handleToggleChecklist}
            vendors={vendors}
            critiques={critiques}
            logs={logs}
            activeAgent={activeAgent}
            onEditBrief={() => setViewMode("planning")}
          />
        ) : (
          <div className="grid min-h-0 w-full flex-1 grid-cols-1 gap-5 lg:grid-cols-[430px_1fr]">
            {/* Left Fixed-Height Panel: Event Brief Form */}
            <div className="min-h-0">
              <EventBriefForm
                input={input}
                onChange={setInput}
                onSubmit={handleStartPlanning}
                isBusy={isBusy}
                errorMsg={errorMsg}
              />
            </div>

            {/* Right Fixed-Height Panel: Vendor Intake, Agent Activity, or Structured Overview Guide */}
            <div className="min-h-0 space-y-4 overflow-y-auto pr-1">
              {vendorIntake && (
                <VendorIntakePanel
                  items={vendorIntake}
                  location={input.location}
                  currency={input.currency}
                  onUpdateItem={handleUpdateVendorItem}
                  onConfirm={handleConfirmVendorsAndBuild}
                  isBusy={isBusy}
                />
              )}

              {(logs.length > 0 || activeAgent) ? (
                <AgentPipelinePanel
                  activeAgent={activeAgent}
                  logs={logs}
                  plans={plans}
                  critiques={critiques}
                  currency={input.currency}
                  showDiffSection={true}
                />
              ) : (
                <div className="flex h-full flex-col justify-between rounded-[6px] border border-[#D8D1C3] bg-[#FBF9F4] p-5">
                  <div className="space-y-5">
                    <div className="border-b border-[#D8D1C3] pb-3">
                      <h2 className="font-serif text-lg font-medium text-[#1A1A1A]">
                        How This Run-Sheet Is Built
                      </h2>
                      <p className="mt-1 text-xs text-[#5C574F]">
                        Your brief goes through three focused passes before the
                        final run-sheet opens.
                      </p>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div className="rounded-[4px] border border-[#E2DDD1] border-l-2 border-l-[#3E5C76] bg-[#F6F3EC] p-3">
                        <div className="font-medium text-[#1A1A1A]">
                          1. Mastermind · Planner
                        </div>
                        <p className="mt-1 text-[#5C574F]">
                          Breaks down the event parameters, calculates per-guest
                          budget limits, and lists the items that need a vendor.
                        </p>
                      </div>

                      <div className="rounded-[4px] border border-[#E2DDD1] border-l-2 border-l-[#4D7259] bg-[#F6F3EC] p-3">
                        <div className="font-medium text-[#1A1A1A]">
                          2. Workhorse · Builder
                        </div>
                        <p className="mt-1 text-[#5C574F]">
                          Asks whether you already have vendors for each item,
                          runs a real web search near your location for the
                          rest, and builds the schedule, budget, and checklist.
                        </p>
                      </div>

                      <div className="rounded-[4px] border border-[#E2DDD1] border-l-2 border-l-[#D9481C] bg-[#F6F3EC] p-3">
                        <div className="font-medium text-[#1A1A1A]">
                          3. Devil&apos;s Advocate · Reviewer
                        </div>
                        <p className="mt-1 text-[#5C574F]">
                          Verifies budget totals and schedule overlaps in Python
                          code, flags concrete logistics mistakes, and sends
                          issues back to Workhorse to fix.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 rounded-[4px] border border-[#E2DDD1] bg-[#F6F3EC] p-3 text-xs text-[#5C574F]">
                    <div className="font-medium text-[#1A1A1A]">
                      Current Brief Snapshot
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1">
                      <div>
                        Location:{" "}
                        <span className="text-[#1A1A1A]">{input.location}</span>
                      </div>
                      <div>
                        Window:{" "}
                        <span className="font-mono text-[#1A1A1A]">
                          {input.startTime}–{input.endTime}
                        </span>
                      </div>
                      <div>
                        Setting:{" "}
                        <span className="text-[#1A1A1A]">
                          {input.setting} ({input.venueBooked ? "booked" : "unbooked"})
                        </span>
                      </div>
                      <div>
                        Catering:{" "}
                        <span className="text-[#1A1A1A]">
                          {input.foodType} ({input.mealsNeeded.join(", ") || "none"})
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
