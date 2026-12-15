"use client";

import { useEffect, useRef, useState } from "react";

const TOTAL_FRAMES = 60;

function frameSrc(index: number): string {
  const num = String(Math.min(TOTAL_FRAMES, Math.max(1, index + 1))).padStart(
    3,
    "0"
  );
  return `/scrolly/intro/f_${num}.webp`;
}

interface ScrollytellingHeroProps {
  hasExistingPlan: boolean;
  onStartPlanning: () => void;
  onContinuePlan: () => void;
  onSkipToLauncher: () => void;
}

const CHAPTERS = [
  {
    id: "brief",
    min: 0.14,
    max: 0.42,
    tag: "01 · Brief Once",
    title: "Capture every variable in seconds.",
    body: "Set your date, city, guest count, and budget — with automatic location detection and built-in feasibility checks.",
  },
  {
    id: "vendors",
    min: 0.43,
    max: 0.72,
    tag: "02 · Real Local Vendors",
    title: "Sourced options near your venue.",
    body: "Use your own vendors at exact quotes or browse verified local listings with realistic city-calibrated baselines.",
  },
  {
    id: "verify",
    min: 0.73,
    max: 1.01,
    tag: "03 · Verified & Alive",
    title: "Checked in code. Ready to adjust.",
    body: "Three agents refine your run-sheet, save surplus budget, sync to Google/.ics Calendar, and export print-ready Word & PDF.",
  },
];

export function ScrollytellingHero({
  hasExistingPlan,
  onStartPlanning,
  onContinuePlan,
  onSkipToLauncher,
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

  // Preload frame 0 immediately, then warm remaining frames cleanly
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
    // Load key quartiles next, then fill the rest
    const timer = window.setTimeout(() => {
      for (let i = 1; i < TOTAL_FRAMES; i++) {
        loadFrame(i);
      }
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  // Scroll listener + RAF frame scrubbing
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
    };

    updateTargetFromScroll();

    let rafId = 0;
    const renderLoop = () => {
      const diff = targetFrameRef.current - currentFrameRef.current;
      if (Math.abs(diff) > 0.04) {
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
          // Find nearest loaded frame so scrubbing never flashes blank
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
  }, []);

  const activeChapter = CHAPTERS.find(
    (ch) => progress >= ch.min && progress <= ch.max
  );

  const showOpeningCue = progress < 0.1;

  return (
    <section
      ref={runwayRef}
      aria-label="Eventwise interactive introduction"
      className="relative h-[270vh] w-full"
    >
      {/* Sticky full-viewport stage */}
      <div className="sticky top-0 flex h-[calc(100vh-118px)] min-h-[460px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F7F8FA]">
        {/* Top bar: subtle step progress + skip action */}
        <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-5 py-3.5 sm:px-7">
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-200/80 sm:w-40">
              <div
                style={{ width: `${Math.round(progress * 100)}%` }}
                className="h-full rounded-full bg-[#1E4EEB] transition-[width] duration-75"
              />
            </div>
            <span className="font-mono text-[11px] font-medium text-slate-500">
              {String(Math.round(progress * 100)).padStart(2, "0")}%
            </span>
          </div>

          <div className="flex items-center gap-2">
            {hasExistingPlan && (
              <button
                type="button"
                onClick={onContinuePlan}
                className="rounded-lg bg-[#1E4EEB] px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-[#173DC2]"
              >
                Continue your plan
              </button>
            )}
            <button
              type="button"
              onClick={onSkipToLauncher}
              className="rounded-lg border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-600 backdrop-blur-sm transition hover:border-blue-300 hover:text-[#1E4EEB]"
            >
              Skip intro &darr;
            </button>
          </div>
        </div>

        {/* Canvas scrubbed by scroll */}
        <div className="relative flex w-full max-w-4xl items-center justify-center px-4">
          <canvas
            ref={canvasRef}
            width={960}
            height={540}
            aria-label="Eventwise animated logo scroll sequence"
            className="aspect-video w-full max-h-[62vh] rounded-xl object-contain"
            style={{
              maskImage:
                "radial-gradient(ellipse 88% 84% at 50% 50%, #000 72%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 88% 84% at 50% 50%, #000 72%, transparent 100%)",
            }}
          />
        </div>

        {/* Opening state: clean scroll cue at progress 0 */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-6 z-20 flex flex-col items-center gap-1.5 transition-all duration-300 ${
            showOpeningCue
              ? "translate-y-0 opacity-100"
              : "translate-y-3 opacity-0"
          }`}
        >
          <span className="rounded-full border border-slate-200 bg-white/90 px-3.5 py-1 text-xs font-medium text-slate-600 shadow-sm backdrop-blur-sm">
            Scroll down to unfold Eventwise
          </span>
          <span
            aria-hidden="true"
            className="animate-bounce text-sm font-semibold text-[#1E4EEB]"
          >
            &darr;
          </span>
          {loadedCount < 10 && (
            <span className="text-[10px] text-slate-400">
              Loading frames...
            </span>
          )}
        </div>

        {/* Scrollytelling beat overlay as user scrolls */}
        {activeChapter && (
          <div className="animate-fade-slide absolute inset-x-4 bottom-5 z-20 mx-auto max-w-xl rounded-2xl border border-slate-200/90 bg-white/92 px-5 py-4 shadow-sm backdrop-blur-md sm:inset-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E4EEB]">
                {activeChapter.tag}
              </span>
              {activeChapter.id === "verify" && (
                <button
                  type="button"
                  onClick={hasExistingPlan ? onContinuePlan : onStartPlanning}
                  className="rounded-lg bg-[#1E4EEB] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#173DC2]"
                >
                  {hasExistingPlan ? "Go to your plan →" : "Start Planning →"}
                </button>
              )}
            </div>
            <h2 className="mt-1.5 text-base font-semibold text-[#16233B] sm:text-lg">
              {activeChapter.title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {activeChapter.body}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
