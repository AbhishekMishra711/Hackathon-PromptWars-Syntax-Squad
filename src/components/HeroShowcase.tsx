"use client";

import { useEffect, useState } from "react";

const SLIDES = [
  {
    id: "planner",
    label: "Run-Sheet Planner",
    src: "/hero-eventwise.svg",
    alt: "Eventwise schedule timeline, budget split, and verification overview",
  },
  {
    id: "venue",
    label: "Venue & Stage",
    src: "/hero-venue.webp",
    alt: "Bright modern auditorium venue with white seating and blue-amber stage lighting",
  },
  {
    id: "team",
    label: "Team & Setup",
    src: "/hero-team.webp",
    alt: "Event organizing team reviewing checklist beside catering and audio mixer",
  },
];

export function HeroShowcase() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SLIDES.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [paused]);

  const prevIdx = (activeIdx - 1 + SLIDES.length) % SLIDES.length;

  return (
    <div
      className="flex w-full flex-col items-center gap-3"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Half-width layered showcase with silky eased slide + cross-fade */}
      <div className="relative h-[260px] w-full max-w-[540px] sm:h-[320px]">
        {/* Persistent layered backing cards for subtle depth */}
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-4 translate-y-3 rounded-2xl border border-blue-100 bg-blue-50/70 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-2 translate-y-1.5 rounded-2xl border border-slate-200 bg-white/80 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
        />

        {/* Smooth cross-fading & easing slides */}
        <div className="relative h-full w-full overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {SLIDES.map((slide, idx) => {
            const isActive = idx === activeIdx;
            const isPrevious = idx === prevIdx;

            let motionCls =
              "translate-x-8 scale-[0.98] opacity-0 pointer-events-none z-10";
            if (isActive) {
              motionCls =
                "translate-x-0 scale-100 opacity-100 z-20";
            } else if (isPrevious) {
              motionCls =
                "-translate-x-8 scale-[0.98] opacity-0 pointer-events-none z-10";
            }

            return (
              <div
                key={slide.id}
                className={`absolute inset-0 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${motionCls}`}
              >
                <img
                  src={slide.src}
                  alt={slide.alt}
                  className="h-full w-full object-cover"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Slide Pills */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {SLIDES.map((slide, idx) => {
          const isActive = idx === activeIdx;
          return (
            <button
              key={slide.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-all duration-300 ${
                isActive
                  ? "bg-[#1E4EEB] text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-[#1E4EEB] hover:text-[#1E4EEB]"
              }`}
            >
              {slide.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
