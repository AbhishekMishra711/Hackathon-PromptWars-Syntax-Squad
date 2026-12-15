"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { markIntroSeen } from "@/lib/introState";
import type { EventInput } from "@/types/planner";

const FRAMES_PER_CHAPTER = 60;
const CHAPTER_FOLDERS = [
  "intro",
  "chapter2",
  "chapter4",
  "chapter5",
  "chapter3",
  "chapter6",
] as const;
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
  startAtFinale?: boolean;
  presets: Array<{ label: string; data: EventInput }>;
  onStartPlanning: () => void;
  onContinuePlan: () => void;
  onSelectPreset: (data: EventInput) => void;
  onProgressChange?: (progress: number) => void;
}

const BEATS = [
  {
    id: "intro",
    min: 0.06,
    max: 0.17,
    label: "Enter your event details once.",
  },
  {
    id: "vendors",
    min: 0.18,
    max: 0.32,
    label: "Find real local vendors near you.",
  },
  {
    id: "agents",
    min: 0.33,
    max: 0.47,
    label: "Three assistants plan, check, and fix it.",
  },
  {
    id: "savings",
    min: 0.48,
    max: 0.62,
    label: "Cut extra spend and save money.",
  },
  {
    id: "calendar",
    min: 0.63,
    max: 0.76,
    label: "Save dates straight to your calendar.",
  },
  {
    id: "export",
    min: 0.77,
    max: 0.87,
    label: "Download ready-to-share Word & PDF.",
  },
];

export function ScrollytellingHero({
  hasExistingPlan,
  startAtFinale = false,
  presets,
  onStartPlanning,
  onContinuePlan,
  onSelectPreset,
  onProgressChange,
}: ScrollytellingHeroProps) {
  const runwayRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<Array<HTMLImageElement | null>>(
    Array.from({ length: TOTAL_FRAMES }, () => null)
  );
  const initialFinaleRef = useRef(startAtFinale);
  const targetFrameRef = useRef(initialFinaleRef.current ? TOTAL_FRAMES - 1 : 0);
  const currentFrameRef = useRef(initialFinaleRef.current ? TOTAL_FRAMES - 1 : 0);
  const lastDrawnRef = useRef(-1);

  const [progress, setProgress] = useState(initialFinaleRef.current ? 1 : 0);

  // Staged preload: frame 0 and final frame first, then intro, then early acts, then remaining acts
  useEffect(() => {
    let cancelled = false;
    const preferFinaleOnInit = initialFinaleRef.current;

    const loadFrame = (idx: number) => {
      if (imagesRef.current[idx]) return;
      const img = new Image();
      img.decoding = "async";
      img.src = frameSrc(idx);
      img.onload = () => {
        if (cancelled) return;
        imagesRef.current[idx] = img;
        const shouldDrawInitial = preferFinaleOnInit
          ? idx === TOTAL_FRAMES - 1
          : idx === 0;
        if (shouldDrawInitial && lastDrawnRef.current === -1) {
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext("2d");
          if (canvas && ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            lastDrawnRef.current = idx;
          }
        }
      };
    };

    loadFrame(0);
    loadFrame(TOTAL_FRAMES - 1);
    const t1 = window.setTimeout(() => {
      for (let i = 1; i < FRAMES_PER_CHAPTER; i++) {
        loadFrame(i);
      }
    }, 30);

    const t2 = window.setTimeout(() => {
      for (let i = FRAMES_PER_CHAPTER; i < FRAMES_PER_CHAPTER * 3; i++) {
        loadFrame(i);
      }
    }, 180);

    const t3 = window.setTimeout(() => {
      for (let i = FRAMES_PER_CHAPTER * 3; i < TOTAL_FRAMES - 1; i++) {
        loadFrame(i);
      }
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  useLayoutEffect(() => {
    const runway = runwayRef.current;
    if (!runway) return;
    const scrollParent = runway.closest("main");
    if (!(scrollParent instanceof HTMLElement)) return;

    if (initialFinaleRef.current) {
      const targetTop = Math.max(
        0,
        runway.offsetHeight - scrollParent.clientHeight
      );
      scrollParent.scrollTop = targetTop;
      targetFrameRef.current = TOTAL_FRAMES - 1;
      currentFrameRef.current = TOTAL_FRAMES - 1;
      setProgress(1);
      onProgressChange?.(1);
    } else {
      scrollParent.scrollTop = 0;
    }
  }, [onProgressChange]);

  // Scroll listener + RAF smooth scrubbing across 0% -> 88% (360 frames), then finale 88% -> 100%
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

      const videoProgress = Math.min(1, nextProgress / 0.88);
      targetFrameRef.current = videoProgress * (TOTAL_FRAMES - 1);
      if (nextProgress >= 0.85) {
        markIntroSeen();
      }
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

  const activeBeat = BEATS.find(
    (b) => progress >= b.min && progress <= b.max
  );
  const isOpening = progress < 0.05;

  // Finale smoothly emerges inside the same stage between 0.86 -> 0.97
  const finaleRatio = Math.min(1, Math.max(0, (progress - 0.86) / 0.11));
  const canvasOpacity = 1 - finaleRatio * 0.86;
  const canvasScale = 1 - finaleRatio * 0.08;
  const canvasLiftY = -finaleRatio * 36;

  const handleSkipIntro = () => {
    markIntroSeen();
    const runway = runwayRef.current;
    if (!runway) return;
    const scrollParent = runway.closest("main");
    if (scrollParent instanceof HTMLElement) {
      const targetTop = Math.max(
        0,
        runway.offsetHeight - scrollParent.clientHeight
      );
      scrollParent.scrollTo({ top: targetTop, behavior: "smooth" });
    } else {
      window.scrollTo({
        top: Math.max(
          0,
          runway.offsetTop + runway.offsetHeight - window.innerHeight
        ),
        behavior: "smooth",
      });
    }
  };

  return (
    <section
      ref={runwayRef}
      aria-label="Eventwise interactive scrollytelling"
      className="relative h-[560vh] w-full bg-white"
    >
      {/* Pure white edge-to-edge sticky canvas — zero top chrome during opening */}
      <div className="sticky top-0 flex h-screen w-full flex-col items-center justify-center overflow-hidden bg-white">
        {/* Seamless 2K canvas */}
        <div
          style={{
            opacity: canvasOpacity,
            transform: `translate3d(0, ${canvasLiftY}px, 0) scale(${canvasScale})`,
          }}
          className="relative flex h-full w-full items-center justify-center transition-transform duration-75 will-change-transform"
        >
          <canvas
            ref={canvasRef}
            width={1600}
            height={900}
            aria-label="Eventwise animation"
            className="h-[78vh] w-[92vw] max-w-5xl object-contain"
            style={{
              filter: "brightness(1.06) contrast(1.05)",
              mixBlendMode: "multiply",
              maskImage:
                "radial-gradient(ellipse 52% 48% at 50% 50%, #000 66%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 52% 48% at 50% 50%, #000 66%, transparent 100%)",
            }}
          />
        </div>

        {/* Bottom-right Skip Intro button so users can jump straight to the CTA */}
        <button
          type="button"
          onClick={handleSkipIntro}
          aria-label="Skip intro animation and go to main section"
          className={`absolute bottom-6 right-6 z-30 inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/90 px-4 py-2 text-xs font-medium text-[#16233B] backdrop-blur-md transition-all duration-300 hover:border-[#1E4EEB] hover:text-[#1E4EEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30 ${
            finaleRatio < 0.55
              ? "translate-y-0 opacity-100"
              : "pointer-events-none translate-y-2 opacity-0"
          }`}
        >
          <span>Skip intro</span>
          <span aria-hidden="true">↓</span>
        </button>

        {/* Mouse scroll cue at 0% */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-10 z-20 flex flex-col items-center gap-2 transition-all duration-300 ${
            isOpening
              ? "translate-y-0 opacity-100"
              : "translate-y-3 opacity-0"
          }`}
        >
          <div className="flex h-8 w-5 items-start justify-center rounded-full border border-slate-300 p-1">
            <span className="h-2 w-1 animate-bounce rounded-full bg-[#1E4EEB]" />
          </div>
          <span className="text-xs font-medium text-slate-400">Scroll</span>
        </div>

        {/* Clean single-line beat title during mid-scroll */}
        {activeBeat && finaleRatio < 0.15 && (
          <div
            key={activeBeat.id}
            className="animate-fade-slide pointer-events-none absolute inset-x-0 bottom-10 z-20 flex flex-col items-center px-6 text-center"
          >
            <p className="text-lg font-medium text-[#16233B] sm:text-xl">
              {activeBeat.label}
            </p>
          </div>
        )}

        {/* Unified Scroll Finale: fades in cleanly on the exact same canvas */}
        <div
          style={{
            opacity: finaleRatio,
            transform: `translate3d(0, ${(1 - finaleRatio) * 28}px, 0)`,
          }}
          className={`absolute inset-x-0 z-20 mx-auto flex max-w-2xl flex-col items-center px-6 text-center ${
            finaleRatio > 0.25 ? "pointer-events-auto" : "pointer-events-none"
          }`}
        >
          <h1 className="text-3xl font-semibold text-[#16233B] sm:text-5xl">
            Plan, check and finalize your event.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-500">
            One brief, real local vendors, code-verified math, and instant Word,
            PDF &amp; Calendar exports.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {hasExistingPlan ? (
              <>
                <button
                  type="button"
                  onClick={onContinuePlan}
                  className="rounded-xl bg-[#1E4EEB] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40"
                >
                  Continue your plan
                </button>
                <button
                  type="button"
                  onClick={onStartPlanning}
                  className="rounded-xl border border-slate-200 bg-white/80 px-5 py-3 text-sm font-semibold text-[#16233B] backdrop-blur-md transition hover:border-[#1E4EEB] hover:bg-blue-50 hover:text-[#1E4EEB]"
                >
                  Start a new event
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onStartPlanning}
                  className="rounded-xl bg-[#1E4EEB] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40"
                >
                  Start Planning
                </button>
                {presets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onSelectPreset(preset.data)}
                    className="rounded-xl border border-slate-200 bg-white/80 px-4 py-3 text-xs font-medium text-slate-700 backdrop-blur-md transition hover:border-[#1E4EEB] hover:bg-blue-50 hover:text-[#1E4EEB]"
                  >
                    Try {preset.label}
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
