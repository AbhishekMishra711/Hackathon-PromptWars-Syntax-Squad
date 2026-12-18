"use client";

import { useEffect, useRef, useState } from "react";

interface ThinkingCardProps {
  title: string;
  role?: string;
  message: string;
  startedAt: number;
  steps?: string[];
  accent?: "blue" | "emerald" | "amber";
  autoScroll?: boolean;
}

const ACCENT_MAP = {
  blue: {
    dot: "bg-[#1E4EEB]",
    pill: "bg-blue-50 text-[#1E4EEB]",
    bar: "from-[#1E4EEB] via-blue-400 to-[#1E4EEB]",
  },
  emerald: {
    dot: "bg-emerald-600",
    pill: "bg-emerald-50 text-emerald-700",
    bar: "from-emerald-600 via-emerald-400 to-emerald-600",
  },
  amber: {
    dot: "bg-amber-600",
    pill: "bg-amber-50 text-amber-800",
    bar: "from-amber-500 via-amber-400 to-amber-500",
  },
};

function getDefaultSteps(title: string): string[] {
  const lower = title.toLowerCase();
  if (lower.includes("planner") || lower.includes("mastermind")) {
    return [
      "Reading guest count, budget, and location constraints",
      "Mapping needed vendors and venue logistics",
      "Preparing action tasks for timeline & budget",
    ];
  }
  if (
    lower.includes("vendor") ||
    lower.includes("discovery") ||
    lower.includes("search")
  ) {
    return [
      "Searching local vendors near your venue",
      "Filtering real listings and city pricing",
      "Preparing baseline cost estimates",
    ];
  }
  if (
    lower.includes("reviewer") ||
    lower.includes("checker") ||
    lower.includes("devil")
  ) {
    return [
      "Verifying budget totals and time gaps in code",
      "Checking meal and guest cost realism",
      "Reviewing for any missed setup or safety buffers",
    ];
  }
  return [
    "Organizing clash-free timeline blocks",
    "Applying vendor quotes and realistic estimates",
    "Balancing categories and building your checklist",
  ];
}

export function ThinkingCard({
  title,
  role,
  message,
  startedAt,
  steps,
  accent = "blue",
  autoScroll = true,
}: ThinkingCardProps) {
  const [elapsed, setElapsed] = useState(0);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const tone = ACCENT_MAP[accent];

  useEffect(() => {
    setElapsed((Date.now() - startedAt) / 1000);
    const id = setInterval(() => {
      setElapsed((Date.now() - startedAt) / 1000);
    }, 100);
    return () => clearInterval(id);
  }, [startedAt]);

  useEffect(() => {
    if (!autoScroll) return;
    const t = window.setTimeout(() => {
      cardRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }, 50);
    return () => window.clearTimeout(t);
  }, [autoScroll, title, startedAt]);

  const activeSteps = steps && steps.length > 0 ? steps : getDefaultSteps(title);
  const currentStepIdx = Math.min(
    activeSteps.length - 1,
    Math.floor(elapsed / 2.2)
  );
  const progressPct = Math.min(
    94,
    Math.max(12, Math.round(((currentStepIdx + 0.65) / activeSteps.length) * 100))
  );

  return (
    <div
      ref={cardRef}
      className="animate-fade-slide thinking-border-wrap -translate-y-0.5 rounded-2xl p-[2.5px] shadow-[0_12px_28px_-10px_rgba(30,78,235,0.22)]"
    >
      <div className="rounded-[13.5px] bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm">
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-55 ${tone.dot}`}
              />
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${tone.dot}`}
              />
            </span>
            <span className="font-semibold text-[#16233B]">{title}</span>
            {role && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${tone.pill}`}
              >
                {role}
              </span>
            )}
          </div>
          <span className="font-mono text-xs font-medium text-slate-500">
            {elapsed.toFixed(1)}s
          </span>
        </div>

        <p className="mt-1.5 text-xs text-slate-600">{message}</p>

        {/* Smooth animated progress track */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            style={{ width: `${progressPct}%` }}
            className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-700 ease-out ${tone.bar}`}
          />
        </div>

        {/* Live step-by-step sub-progress */}
        <ul className="mt-3 space-y-1.5">
          {activeSteps.map((stepText, idx) => {
            const done = idx < currentStepIdx;
            const active = idx === currentStepIdx;
            return (
              <li
                key={idx}
                className={`flex items-center gap-2 text-xs transition-opacity duration-300 ${
                  done
                    ? "text-emerald-700"
                    : active
                      ? "font-medium text-[#16233B]"
                      : "text-slate-400"
                }`}
              >
                {done ? (
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-700">
                    ✓
                  </span>
                ) : active ? (
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                    <span className={`h-2 w-2 animate-pulse rounded-full ${tone.dot}`} />
                  </span>
                ) : (
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                  </span>
                )}
                <span>{stepText}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
