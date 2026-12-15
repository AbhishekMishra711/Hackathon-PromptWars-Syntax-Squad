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
}

const CHAPTERS = [
  {
    id: "intro",
    min: 0.08,
    max: 0.34,
    pill: "01 Intro",
    tag: "01 · Brief Once",
    title: "Capture every variable in seconds.",
    body: "Enter your date, city, guest count, and budget once — with automatic location detection and realistic feasibility checks.",
  },
  {
    id: "vendors",
    min: 0.35,
    max: 0.67,
    pill: "02 Vendors & Budget",
    tag: "02 · Vendors, Timeline & Budget",
    title: "Sourced local vendors and a verified split.",
    body: "Pick real local providers near your venue or use your own quotes. Workhorse builds a clash-free timeline and saves surplus budget.",
  },
  {
    id: "verify",
    min: 0.68,
    max: 1.01,
    pill: "03 Verify & Calendar",
    tag: "03 · Verified & Calendar Ready",
    title: "Checked in code. Ready to sync.",
    body: "Devil's Advocate and Python catch math or timing flaws, adjust plans live, and export Word, PDF, and Google / .ics Calendar.",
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
    }, 40);

    const t2 = window.setTimeout(() => {
      for (let i = FRAMES_PER_CHAPTER; i < TOTAL_FRAMES; i++) {
        loadFrame(i);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  // Scroll listener + RAF frame scrubbing across all 180 frames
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
  }, []);

  const activeChapter = CHAPTERS.find(
    (ch) => progress >= ch.min && progress <= ch.max
  );

  const showOpeningCue = progress < 0.08;

  return (
    <section
      ref={runwayRef}
      aria-label="Eventwise interactive scrollytelling showcase"
      className="relative h-[380vh] w-full"
    >
      {/* Sticky full-viewport stage */}
      <div className="sticky top-0 flex h-[calc(100vh-118px)] min-h-[460px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F7F8FA]">
        {/* Top bar: progress, active chapter pills, and skip */}
        <div className="absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-7">
          <div className="flex items-center gap-3">
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200/80 sm:w-36">
              <div
                style={{ width: `${Math.round(progress * 100)}%` }}
                className="h-full rounded-full bg-[#1E4EEB] transition-[width] duration-75"
              />
            </div>
            <div className="hidden items-center gap-1.5 sm:flex">
              {CHAPTERS.map((ch) => {
                const isActive = activeChapter?.id === ch.id;
                return (
                  <span
                    key={ch.id}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                      isActive
                        ? "bg-blue-100 text-[#1E4EEB]"
                        : "text-slate-400"
                    }`}
                  >
                    {ch.pill}
                  </span>
                );
              })}
            </div>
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

        {/* Canvas scrubbed smoothly across 3 video chapters */}
        <div className="relative flex w-full max-w-4xl items-center justify-center px-4">
          <canvas
            ref={canvasRef}
            width={960}
            height={540}
            aria-label="Eventwise animated scrollytelling canvas"
            className="aspect-video w-full max-h-[62vh] rounded-xl object-contain"
            style={{
              maskImage:
                "radial-gradient(ellipse 90% 86% at 50% 50%, #000 74%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 90% 86% at 50% 50%, #000 74%, transparent 100%)",
            }}
          />
        </div>

        {/* Opening cue at scroll 0 */}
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
              Preparing scenes...
            </span>
          )}
        </div>

        {/* Chapter caption overlay synced to the active video beat */}
        {activeChapter && (
          <div
            key={activeChapter.id}
            className="animate-fade-slide absolute inset-x-4 bottom-5 z-20 mx-auto max-w-xl rounded-2xl border border-slate-200/90 bg-white/92 px-5 py-4 shadow-sm backdrop-blur-md sm:inset-x-auto"
          >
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
