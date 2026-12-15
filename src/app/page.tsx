"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_PRESETS,
  EventBriefForm,
} from "@/components/EventBriefForm";
import { HeroShowcase } from "@/components/HeroShowcase";
import { ScrollytellingHero } from "@/components/ScrollytellingHero";
import {
  PlanResultsPanel,
  type WorkspaceSection,
} from "@/components/PlanResultsPanel";
import { VendorIntakePanel } from "@/components/VendorIntakePanel";
import { VendorReviewPanel } from "@/components/VendorReviewPanel";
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

type AppStage = "landing" | "form" | "vendors" | "vendor-review" | "results";

const STORAGE_KEY = "eventwise_workspace_v1";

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
  const [searchResults, setSearchResults] = useState<VendorCategoryResult[]>([]);
  const [vendors, setVendors] = useState<VendorCategoryResult[]>([]);
  const [plans, setPlans] = useState<EventPlan[]>([]);
  const [critiques, setCritiques] = useState<DevilsAdvocateOutput[]>([]);
  const [selectedVersionIndex, setSelectedVersionIndex] = useState(0);
  const [activeSection, setActiveSection] =
    useState<WorkspaceSection>("overview");
  const [prefetchStatus, setPrefetchStatus] = useState<
    "idle" | "loading" | "ready"
  >("idle");
  const prefetchPromiseRef = useRef<Promise<VendorCategoryResult[]> | null>(
    null
  );
  const hydratedRef = useRef(false);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const [savedAtLabel, setSavedAtLabel] = useState<string | null>(null);
  const [scrollyProgress, setScrollyProgress] = useState(0);

  const isInCinematicLanding = stage === "landing" && scrollyProgress < 0.96;

  const hasExistingPlan = plans.length > 0;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          input?: EventInput;
          mastermind?: MastermindOutput | null;
          vendors?: VendorCategoryResult[];
          plans?: EventPlan[];
          critiques?: DevilsAdvocateOutput[];
          logs?: AgentLogEntry[];
          selectedVersionIndex?: number;
          activeSection?: WorkspaceSection;
          savedAt?: string;
        };
        if (parsed?.input && Array.isArray(parsed.plans) && parsed.plans.length > 0) {
          setInput(parsed.input);
          if (parsed.mastermind !== undefined) setMastermind(parsed.mastermind);
          if (Array.isArray(parsed.vendors)) setVendors(parsed.vendors);
          setPlans(parsed.plans);
          if (Array.isArray(parsed.critiques)) setCritiques(parsed.critiques);
          if (Array.isArray(parsed.logs)) setLogs(parsed.logs);
          if (typeof parsed.selectedVersionIndex === "number") {
            setSelectedVersionIndex(
              Math.min(
                Math.max(0, parsed.selectedVersionIndex),
                parsed.plans.length - 1
              )
            );
          }
          if (parsed.activeSection) setActiveSection(parsed.activeSection);
          if (parsed.savedAt) setSavedAtLabel(parsed.savedAt);
        }
      }
    } catch {
      // Ignore corrupt or blocked localStorage
    } finally {
      hydratedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hydratedRef.current || plans.length === 0) return;
    try {
      const timeStr = nowMonoTime();
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          input,
          mastermind,
          vendors,
          plans,
          critiques,
          logs,
          selectedVersionIndex,
          activeSection,
          savedAt: timeStr,
        })
      );
      setSavedAtLabel(timeStr);
    } catch {
      // Ignore quota or private-browsing storage errors
    }
  }, [
    input,
    mastermind,
    vendors,
    plans,
    critiques,
    logs,
    selectedVersionIndex,
    activeSection,
  ]);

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

  // Step 1: Mastermind analyzes brief; form disappears into Step 2 (Vendor Intake)
  const handleSubmitBrief = async () => {
    setErrorMsg(null);
    setIsBusy(true);
    setLogs([]);
    setMastermind(null);
    setVendorIntake(null);
    setSearchResults([]);
    setVendors([]);
    setPlans([]);
    setCritiques([]);
    setSelectedVersionIndex(0);
    setPrefetchStatus("idle");
    prefetchPromiseRef.current = null;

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

      // Background prefetch local vendor searches while the user reviews Step 2
      setPrefetchStatus("loading");
      const bgPromise = postJson<{ results: VendorCategoryResult[] }>(
        "/api/vendors/search",
        {
          items: rentals,
          location: input.location,
          guests: input.guests,
          budget: input.budget,
          currency: input.currency,
        }
      )
        .then((res) => {
          setPrefetchStatus("ready");
          return res.results;
        })
        .catch(() => {
          setPrefetchStatus("idle");
          return [] as VendorCategoryResult[];
        });
      prefetchPromiseRef.current = bgPromise;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not analyze brief.";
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

  const handleAddVendorItem = (itemName: string, category: string) => {
    const newItem: VendorIntakeItem = {
      id: `custom-${Date.now().toString(36)}`,
      itemName,
      category,
      reason: "Added manually by organizer",
      hasOwnVendor: false,
      ownVendorName: "",
      ownVendorPrice: "",
    };
    setVendorIntake((prev) => (prev ? [...prev, newItem] : [newItem]));
  };

  const handleRemoveVendorItem = (id: string) => {
    setVendorIntake((prev) =>
      prev ? prev.filter((item) => item.id !== id) : prev
    );
  };

  // Step 2A -> 2B: Merge prefetched web results with custom/user-entered vendors and show review list
  const handleSearchVendors = async () => {
    if (!vendorIntake) return;
    setErrorMsg(null);
    setIsBusy(true);

    try {
      const searchItems = vendorIntake.filter((v) => !v.hasOwnVendor);
      let searchedResults: VendorCategoryResult[] = [];

      if (searchItems.length > 0) {
        const prefetchedById = new Map<string, VendorCategoryResult>();
        if (prefetchPromiseRef.current) {
          const prefetched = await prefetchPromiseRef.current;
          for (const p of prefetched) {
            prefetchedById.set(p.itemId, p);
          }
        }

        const missingItems = searchItems.filter(
          (item) => !prefetchedById.has(item.id)
        );
        if (missingItems.length > 0) {
          const vendorRes = await postJson<{ results: VendorCategoryResult[] }>(
            "/api/vendors/search",
            {
              items: missingItems,
              location: input.location,
              guests: input.guests,
              budget: input.budget,
              currency: input.currency,
            }
          );
          for (const r of vendorRes.results) {
            prefetchedById.set(r.itemId, r);
          }
        }
        searchedResults = searchItems
          .map((item) => prefetchedById.get(item.id))
          .filter((r): r is VendorCategoryResult => Boolean(r));
      }

      const ownItems = vendorIntake.filter((v) => v.hasOwnVendor);
      let ownResults: VendorCategoryResult[] = [];
      if (ownItems.length > 0) {
        const ownRes = await postJson<{ results: VendorCategoryResult[] }>(
          "/api/vendors/search",
          {
            items: ownItems,
            location: input.location,
            guests: input.guests,
            budget: input.budget,
            currency: input.currency,
          }
        );
        ownResults = ownRes.results;
      }

      const byId = new Map<string, VendorCategoryResult>();
      for (const r of searchedResults) byId.set(r.itemId, r);
      for (const r of ownResults) byId.set(r.itemId, r);

      const merged = vendorIntake
        .map((item) => byId.get(item.id))
        .filter((r): r is VendorCategoryResult => Boolean(r));

      setSearchResults(merged);
      const hasSearchedItems = merged.some((r) => r.mode === "web-search");

      if (hasSearchedItems) {
        setStage("vendor-review");
      } else {
        await runPlanBuild(merged);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not search vendors.";
      setErrorMsg(msg);
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddExtraService = async (params: {
    itemName: string;
    category: string;
    hasOwnVendor: boolean;
    ownVendorName: string;
    ownVendorPrice: number | "";
  }) => {
    const newItem: VendorIntakeItem = {
      id: `extra-${Date.now().toString(36)}`,
      itemName: params.itemName,
      category: params.category,
      reason: "Added during vendor review",
      hasOwnVendor: params.hasOwnVendor,
      ownVendorName: params.ownVendorName,
      ownVendorPrice: params.ownVendorPrice,
    };

    const res = await postJson<{ results: VendorCategoryResult[] }>(
      "/api/vendors/search",
      {
        items: [newItem],
        location: input.location,
        guests: input.guests,
        budget: input.budget,
        currency: input.currency,
      }
    );

    if (res.results.length > 0) {
      setSearchResults((prev) => [...prev, ...res.results]);
    }
  };

  // Step 3: Run Workhorse + Devil's Advocate dynamic revision loop with user-confirmed vendors
  const runPlanBuild = async (confirmedVendors: VendorCategoryResult[]) => {
    if (!mastermind) return;
    setErrorMsg(null);
    setIsBusy(true);
    setVendors(confirmedVendors);
    setVendorIntake(null);
    setStage("results");
    setActiveSection("view-run");

    try {
      const maxSafetyRounds = 4;
      let round = 1;
      let previousPlan: EventPlan | null = null;
      let previousCritique: DevilsAdvocateOutput | null = null;
      let shouldContinue = true;

      while (shouldContinue && round <= maxSafetyRounds) {
        const tWork = Date.now();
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
          vendorResults: confirmedVendors,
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
    const matchedBudget = currentPlan.budgetSplit.find(
      (b) =>
        b.category
          .toLowerCase()
          .includes(targetVendor.category.toLowerCase()) ||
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

  const handleAdjustPlan = async (instruction: string) => {
    const clean = instruction.trim();
    if (!clean || isBusy || plans.length === 0) return;

    const basePlan = plans[selectedVersionIndex] ?? plans[plans.length - 1];
    const nextVersion = (plans[plans.length - 1]?.version ?? plans.length) + 1;

    setIsBusy(true);
    setErrorMsg(null);
    pushLog({
      agent: "System",
      role: "Organizer",
      message: `Adjustment requested: "${clean}"`,
    });

    try {
      const tWork = Date.now();
      setActiveAgent({
        name: "Workhorse",
        role: "Builder",
        message: `Applying adjustment to create v${nextVersion}...`,
        startedAt: tWork,
      });

      const whRes = await postJson<{ output: EventPlan }>(
        "/api/agents/workhorse",
        {
          input,
          mastermind,
          vendorResults: vendors,
          userAdjustment: {
            instruction: clean,
            previousPlan: basePlan,
            version: nextVersion,
          },
        }
      );

      const adjustedPlan = whRes.output;
      setPlans((prev) => {
        const next = [...prev, adjustedPlan];
        setSelectedVersionIndex(next.length - 1);
        return next;
      });

      pushLog({
        agent: "Workhorse",
        role: "Builder",
        round: nextVersion,
        durationSeconds: (Date.now() - tWork) / 1000,
        reasoningSteps: adjustedPlan.reasoningSteps,
        message: adjustedPlan.summary,
      });

      const tDa = Date.now();
      setActiveAgent({
        name: "Devil's Advocate",
        role: "Reviewer",
        message: `Verifying v${nextVersion} schedule timings and budget totals...`,
        startedAt: tDa,
      });

      const pyIssues = await runOptionalVercelPythonCheck(input, adjustedPlan);
      const daRes = await postJson<{ output: DevilsAdvocateOutput }>(
        "/api/agents/devils-advocate",
        {
          input,
          plan: adjustedPlan,
          round: nextVersion,
          pythonIssues: pyIssues,
        }
      );

      const critique = daRes.output;
      setCritiques((prev) => [...prev, critique]);
      pushLog({
        agent: "Devil's Advocate",
        role: "Reviewer",
        round: nextVersion,
        flagged: critique.sendBackToWorkhorse,
        durationSeconds: (Date.now() - tDa) / 1000,
        reasoningSteps: critique.reasoningSteps,
        message: critique.sendBackToWorkhorse
          ? `Flagged ${critique.issues.length} issue(s) after adjustment.`
          : critique.revisionBrief,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not adjust plan.";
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

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F8FAFC] text-[#0F1E3D]">
      {/* Roomy Header: hidden during full-screen adventure, slides in cleanly after */}
      <header
        className={
          stage === "landing"
            ? `fixed inset-x-0 top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md transition-all duration-300 ${
                isInCinematicLanding
                  ? "pointer-events-none -translate-y-full opacity-0"
                  : "translate-y-0 opacity-100"
              }`
            : "shrink-0 border-b border-slate-200 bg-white"
        }
      >
        <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto] items-center gap-4 px-5 py-3.5 sm:px-6 sm:py-4 md:grid-cols-[1fr_auto_1fr]">
          <button
            type="button"
            onClick={() => {
              setStage("landing");
              mainScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="justify-self-start flex items-center gap-3 rounded-xl px-1 py-0.5 text-left transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30"
          >
            <img
              src="/eventwise-logo.svg"
              alt="Eventwise logo"
              className="h-11 w-11 rounded-xl"
            />
            <span className="text-xl font-semibold text-[#16233B] sm:text-2xl">
              Eventwise
            </span>
          </button>

          <nav
            aria-label="Primary"
            className="hidden items-center justify-center gap-6 text-xs font-medium text-slate-600 md:flex"
          >
            <Link href="/about" className="transition hover:text-[#1E4EEB]">
              About Us
            </Link>
            <Link href="/terms" className="transition hover:text-[#1E4EEB]">
              Terms &amp; Conditions
            </Link>
            <Link href="/privacy" className="transition hover:text-[#1E4EEB]">
              Privacy Policy
            </Link>
          </nav>

          <div className="justify-self-end flex items-center gap-3">
            {hasExistingPlan && stage !== "results" && (
              <button
                type="button"
                onClick={() => setStage("results")}
                className="rounded-xl bg-[#1E4EEB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40"
              >
                Go to your plan
              </button>
            )}
            {stage === "landing" && !hasExistingPlan && (
              <button
                type="button"
                onClick={() => setStage("form")}
                className="rounded-xl bg-[#1E4EEB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40"
              >
                Plan an event
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main
        ref={mainScrollRef}
        className={
          stage === "landing"
            ? "min-h-0 w-full flex-1 overflow-y-auto"
            : "mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col overflow-y-auto px-5 py-3.5 sm:py-4"
        }
      >
        {stage === "landing" && (
          <div className="flex flex-col">
            <ScrollytellingHero
              hasExistingPlan={hasExistingPlan}
              onStartPlanning={() => setStage("form")}
              onContinuePlan={() => setStage("results")}
              onProgressChange={setScrollyProgress}
              onSkipToLauncher={() => {
                setScrollyProgress(1);
                document
                  .getElementById("planner-launch")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            />

            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-5 pt-24 pb-8">
              {/* Hero Section sized cleanly with 50/50 split */}
              <section
                id="planner-launch"
                className="grid min-h-[420px] grid-cols-1 items-center gap-6 rounded-2xl border border-slate-200 bg-white px-6 py-6 sm:px-9 sm:py-8 lg:grid-cols-2"
              >
              <div className="space-y-4">
                <span className="inline-block rounded-lg bg-blue-50 px-3 py-1 text-xs font-semibold text-[#1E4EEB]">
                  Event Planning Workspace
                </span>
                <h1 className="text-3xl font-semibold text-[#16233B] sm:text-4xl">
                  Plan, check and finalize your event.
                </h1>
                <p className="max-w-lg text-sm leading-relaxed text-slate-600">
                  Enter your brief once. Eventwise splits the work across three
                  focused reviewers, sources real local vendors for you to
                  confirm, verifies budget totals and timings in code, and
                  exports a clean Word, PDF, or Calendar run-sheet.
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {hasExistingPlan ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setStage("results")}
                        className="rounded-xl bg-[#1E4EEB] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40"
                      >
                        Continue your plan
                      </button>
                      <button
                        type="button"
                        onClick={() => setStage("form")}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-[#0F1E3D] transition hover:border-[#1E4EEB] hover:bg-blue-50 hover:text-[#1E4EEB]"
                      >
                        Start a new event
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setStage("form")}
                        className="rounded-xl bg-[#1E4EEB] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40"
                      >
                        Start Planning
                      </button>
                      {DEFAULT_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => startWithPreset(preset.data)}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-[#1E4EEB] hover:bg-blue-50 hover:text-[#1E4EEB]"
                        >
                          Try {preset.label}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </div>

              <HeroShowcase />
            </section>

            {/* Compact 3-Step Strip with Visual Icons */}
            <section className="grid shrink-0 grid-cols-1 gap-3.5 md:grid-cols-3">
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1E4EEB]">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="2" />
                    <path d="M8 9H16M8 13H14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
                <div>
                  <div className="font-mono text-[11px] font-semibold text-[#1E4EEB]">
                    01 · Brief
                  </div>
                  <div className="text-sm font-semibold text-[#0F1E3D]">
                    Set budget, guests &amp; venue
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Visible defaults before anything runs.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <circle cx="11" cy="11" r="6" stroke="currentColor" strokeWidth="2" />
                    <path d="M16 16L20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
                <div>
                  <div className="font-mono text-[11px] font-semibold text-amber-600">
                    02 · Vendors
                  </div>
                  <div className="text-sm font-semibold text-[#0F1E3D]">
                    Review search results &amp; pick
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Pick real local vendors or add yours.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2" />
                    <path d="M9 12L11 14L15 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div>
                  <div className="font-mono text-[11px] font-semibold text-emerald-700">
                    03 · Verify &amp; Export
                  </div>
                  <div className="text-sm font-semibold text-[#0F1E3D]">
                    Catch flaws &amp; trim waste
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Python checks math; export Word, PDF or .ics.
                  </p>
                </div>
              </div>
            </section>
            </div>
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
              prefetchStatus={prefetchStatus}
              onUpdateItem={handleUpdateVendorItem}
              onAddItem={handleAddVendorItem}
              onRemoveItem={handleRemoveVendorItem}
              onConfirm={handleSearchVendors}
              onBackToBrief={() => setStage("form")}
              isBusy={isBusy}
              errorMsg={errorMsg}
            />
          </div>
        )}

        {stage === "vendor-review" && searchResults.length > 0 && (
          <div className="my-auto py-2">
            <VendorReviewPanel
              results={searchResults}
              location={input.location}
              currency={input.currency}
              onConfirmAll={(confirmed) => void runPlanBuild(confirmed)}
              onAddExtraService={handleAddExtraService}
              onBackToIntake={() => setStage("vendors")}
              isBusy={isBusy}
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
              onAdjustPlan={handleAdjustPlan}
              savedAtLabel={savedAtLabel}
              adjustError={errorMsg}
            />
          </div>
        )}
      </main>

      {/* Footer (hidden during full-screen adventure; visible once scrolled down or inside workspace) */}
      {!isInCinematicLanding && (
        <footer className="shrink-0 border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-xs text-slate-500">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-[#0F1E3D]">Eventwise</span>
              <span>·</span>
              <span>Built for PromptWars x Syntax Squad</span>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/about" className="transition hover:text-[#1E4EEB]">
                About Us
              </Link>
              <Link href="/terms" className="transition hover:text-[#1E4EEB]">
                Terms &amp; Conditions
              </Link>
              <Link href="/privacy" className="transition hover:text-[#1E4EEB]">
                Privacy Policy
              </Link>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
