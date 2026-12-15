"use client";

import { useEffect, useRef, useState } from "react";

const FRAMES_PER_CHAPTER = 60;
const CHAPTER_FOLDERS = ["intro", "chapter2", "chapter3"] as const;
const TOTAL_FRAMES = FRAMES_PER_CHAPTER * CHAPTER_FOLDERS.length;

function frameSrc(globalIndex: number): string {
  const clamped = Math.min(TOTAL_FRAMES - 1, Math.max(0, globalIndex));
  const chapterIdx = Math.floor(clamped / FRAMES_PER_CHAPTER);
  const localFrame = (clamped % FRAMES_PER_CHAPTER) + 1;
  const folder = CHAPTER_FOLDERS[chapterIdx];
  return `/scrolly/${folder}/f_${String(localFrame).padStart(3, "0")}.webp`;
}

interface ScrollytellingHeroProps {
  hasExistingPlan: boolean;
  onStartPlanning: () => void;
  onContinuePlan: () => void;
  onSkipToLauncher: () => void;
  onProgressChange?: (progress: number) => void;
}

const CHAPTERS = [
  {
    id: "intro",
    min: 0.06,
    max: 0.34,
    pill: "01 Awakening",
    eyebrow: "ACT I · ONE BRIEF",
    title: "One brief. Zero chaos.",
    body: "Capture date, city, guest count, and budget in seconds — with automatic location detection and realistic checks.",
    bg: "#F5F5F5",
  },
  {
    id: "vendors",
    min: 0.35,
    max: 0.67,
    pill: "02 Orchestration",
    eyebrow: "ACT II · AGENTS & VENDORS",
    title: "Real local vendors. Smart budgets.",
    body: "Mastermind maps what you need, Tavily finds local options near your venue, and Workhorse trims extra spend.",
    bg: "#ECE9E3",
  },
  {
    id: "verify",
    min: 0.68,
    max: 1.01,
    pill: "03 Launch Ready",
    eyebrow: "ACT III · VERIFIED & SYNCED",
    title: "Checked in code. Ready for Event Day.",
    body: "Devil's Advocate and Python catch every flaw. Adjust live anytime and export Word, PDF, or Calendar.",
    bg: "#EFECE7",
  },
];

export function ScrollytellingHero({
  hasExistingPlan,
  onStartPlanning,
  onContinuePlan,
  onSkipToLauncher,
  onProgressChange,
}: ScrollytellingHeroProps) {
  const runwayRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<Array<HTMLImageElement | null>>(
    Array.from({ length: TOTAL_FRAMES }, () => null)
  );
  const targetFrameRef = useRef(0);
  const currentFrameRef = useRef(0);
  const lastDrawnRef = useRef(-1);

  const [progress, setProgress] = useState(0);
  const [loadedCount, setLoadedCount] = useState(0);

  // Preload frame 0 immediately, then chapter 1, then chapters 2 & 3
  useEffect(() => {
    let cancelled = false;

    const loadFrame = (idx: number) => {
      const img = new Image();
      img.decoding = "async";
      img.src = frameSrc(idx);
      img.onload = () => {
        if (cancelled) return;
        imagesRef.current[idx] = img;
        setLoadedCount((c) => c + 1);
        if (idx === 0 && lastDrawnRef.current === -1) {
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext("2d");
          if (canvas && ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            lastDrawnRef.current = 0;
          }
        }
      };
    };

    loadFrame(0);
    const t1 = window.setTimeout(() => {
      for (let i = 1; i < FRAMES_PER_CHAPTER; i++) {
        loadFrame(i);
      }
    }, 30);

    const t2 = window.setTimeout(() => {
      for (let i = FRAMES_PER_CHAPTER; i < TOTAL_FRAMES; i++) {
        loadFrame(i);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  // Scroll listener + RAF smooth frame scrubbing across all 180 frames
  useEffect(() => {
    const runway = runwayRef.current;
    if (!runway) return;

    const scrollParent = runway.closest("main") || window;

    const updateTargetFromScroll = () => {
      const rect = runway.getBoundingClientRect();
      const parentRect =
        scrollParent instanceof HTMLElement
          ? scrollParent.getBoundingClientRect()
          : { top: 0, height: window.innerHeight };

      const viewportH = parentRect.height || window.innerHeight;
      const scrollable = Math.max(1, rect.height - viewportH);
      const scrolledPastTop = parentRect.top - rect.top;
      const nextProgress = Math.min(
        1,
        Math.max(0, scrolledPastTop / scrollable)
      );

      targetFrameRef.current = nextProgress * (TOTAL_FRAMES - 1);
      setProgress(nextProgress);
      onProgressChange?.(nextProgress);
    };

    updateTargetFromScroll();

    let rafId = 0;
    const renderLoop = () => {
      const diff = targetFrameRef.current - currentFrameRef.current;
      if (Math.abs(diff) > 0.05) {
        currentFrameRef.current += diff * 0.24;
      } else {
        currentFrameRef.current = targetFrameRef.current;
      }

      const frameIdx = Math.min(
        TOTAL_FRAMES - 1,
        Math.max(0, Math.round(currentFrameRef.current))
      );

      if (frameIdx !== lastDrawnRef.current) {
        const img = imagesRef.current[frameIdx];
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (img && canvas && ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          lastDrawnRef.current = frameIdx;
        } else if (canvas && ctx) {
          for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
            const fallback =
              imagesRef.current[frameIdx - offset] ||
              imagesRef.current[frameIdx + offset];
            if (fallback) {
              ctx.drawImage(fallback, 0, 0, canvas.width, canvas.height);
              break;
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);
    scrollParent.addEventListener("scroll", updateTargetFromScroll, {
      passive: true,
    });
    window.addEventListener("resize", updateTargetFromScroll, {
      passive: true,
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      scrollParent.removeEventListener("scroll", updateTargetFromScroll);
      window.removeEventListener("resize", updateTargetFromScroll);
    };
  }, [onProgressChange]);

  const activeChapter = CHAPTERS.find(
    (ch) => progress >= ch.min && progress <= ch.max
  );

  const stageBg = activeChapter?.bg ?? "#F5F5F5";
  const isOpening = progress < 0.06;

  return (
    <section
      ref={runwayRef}
      aria-label="Eventwise full-screen scrollytelling experience"
      className="relative h-[400vh] w-full"
    >
      {/* Full-screen edge-to-edge sticky stage */}
      <div
        style={{ backgroundColor: stageBg }}
        className="sticky top-0 flex h-screen w-full flex-col items-center justify-center overflow-hidden transition-colors duration-500"
      >
        {/* Minimal floating top HUD (only brand badge + skip/continue) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 px-6 py-5 sm:px-10">
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-black/5 bg-white/75 px-3.5 py-1.5 shadow-sm backdrop-blur-md">
            <img
              src="/eventwise-logo.svg"
              alt="Eventwise"
              className="h-5 w-5"
            />
            <span className="text-xs font-semibold text-[#16233B]">
              Eventwise
            </span>
            <span className="hidden h-3 w-px bg-slate-300 sm:inline-block" />
            <div className="hidden items-center gap-1.5 sm:flex">
              {CHAPTERS.map((ch) => {
                const isActive = activeChapter?.id === ch.id;
                return (
                  <span
                    key={ch.id}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition ${
                      isActive
                        ? "bg-[#1E4EEB] text-white"
                        : "text-slate-400"
                    }`}
                  >
                    {ch.pill}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            {hasExistingPlan && (
              <button
                type="button"
                onClick={onContinuePlan}
                className="rounded-full bg-[#1E4EEB] px-4 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-[#173DC2]"
              >
                Go to your plan
              </button>
            )}
            <button
              type="button"
              onClick={onSkipToLauncher}
              className="rounded-full border border-black/10 bg-white/80 px-4 py-1.5 text-xs font-medium text-[#16233B] shadow-sm backdrop-blur-md transition hover:border-[#1E4EEB] hover:text-[#1E4EEB]"
            >
              Skip to planner &darr;
            </button>
          </div>
        </div>

        {/* Full-bleed radial-feathered canvas (zero visible box border) */}
        <div className="relative flex h-full w-full items-center justify-center">
          <canvas
            ref={canvasRef}
            width={960}
            height={540}
            aria-label="Eventwise animated adventure sequence"
            className="h-[78vh] w-[94vw] max-w-6xl object-contain"
            style={{
              maskImage:
                "radial-gradient(ellipse 74% 72% at 50% 50%, #000 58%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 74% 72% at 50% 50%, #000 58%, transparent 100%)",
            }}
          />
        </div>

        {/* Opening screen cue at 0% scroll */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-10 z-20 flex flex-col items-center gap-2 px-4 text-center transition-all duration-500 ${
            isOpening
              ? "translate-y-0 opacity-100"
              : "translate-y-4 opacity-0"
          }`}
        >
          <p className="text-sm font-medium tracking-wide text-slate-600">
            Scroll slowly to unfold Eventwise
          </p>
          <div className="flex h-8 w-5 items-start justify-center rounded-full border border-slate-400/70 p-1">
            <span className="h-2 w-1 animate-bounce rounded-full bg-[#1E4EEB]" />
          </div>
          {loadedCount < 15 && (
            <span className="text-[11px] text-slate-400">
              Loading visual sequence...
            </span>
          )}
        </div>

        {/* Cinematic floating chapter narrative (no boxy card edges) */}
        {activeChapter && (
          <div
            key={activeChapter.id}
            className="animate-fade-slide pointer-events-none absolute inset-x-0 bottom-8 z-20 mx-auto flex max-w-2xl flex-col items-center px-6 text-center"
          >
            <span className="rounded-full bg-white/80 px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#1E4EEB] shadow-sm backdrop-blur-md">
              {activeChapter.eyebrow}
            </span>
            <h2 className="mt-2.5 text-2xl font-semibold text-[#16233B] drop-shadow-sm sm:text-3xl">
              {activeChapter.title}
            </h2>
            <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-slate-600 sm:text-sm">
              {activeChapter.body}
            </p>

            {activeChapter.id === "verify" && (
              <div className="pointer-events-auto mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={hasExistingPlan ? onContinuePlan : onStartPlanning}
                  className="rounded-full bg-[#1E4EEB] px-6 py-2.5 text-xs font-semibold text-white shadow-md transition hover:bg-[#173DC2]"
                >
                  {hasExistingPlan ? "Continue your plan →" : "Start Planning →"}
                </button>
                <button
                  type="button"
                  onClick={onSkipToLauncher}
                  className="rounded-full border border-slate-300 bg-white/85 px-5 py-2.5 text-xs font-medium text-[#16233B] backdrop-blur-md transition hover:border-[#1E4EEB] hover:text-[#1E4EEB]"
                >
                  Try Presets &darr;
                </button>
              </div>
            )}
          </div>
        )}

        {/* Bottom hairline scroll progress rail */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-1 bg-black/5">
          <div
            style={{ width: `${Math.round(progress * 100)}%` }}
            className="h-full bg-[#1E4EEB] transition-[width] duration-75"
          />
        </div>
      </div>
    </section>
  );
}
