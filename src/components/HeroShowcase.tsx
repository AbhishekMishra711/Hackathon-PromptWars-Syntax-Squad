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
    }, 3500);
    return () => clearInterval(timer);
  }, [paused]);

  return (
    <div
      className="flex flex-col items-center gap-2.5"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Layered Stacked Card Deck */}
      <div className="relative h-[235px] w-full max-w-[390px] sm:h-[270px]">
        {SLIDES.map((slide, idx) => {
          const offset = (idx - activeIdx + SLIDES.length) % SLIDES.length;

          let transformCls =
            "translate-x-0 translate-y-0 scale-100 z-30 opacity-100";
          if (offset === 1) {
            transformCls =
              "translate-x-4 translate-y-2.5 scale-[0.94] z-20 opacity-75 pointer-events-none";
          } else if (offset === 2) {
            transformCls =
              "translate-x-8 translate-y-5 scale-[0.88] z-10 opacity-45 pointer-events-none";
          }

          return (
            <div
              key={slide.id}
              className={`absolute inset-0 overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all duration-500 ease-out ${transformCls}`}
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

      {/* Subtle Slide Selector Dots & Labels */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
        {SLIDES.map((slide, idx) => {
          const isActive = idx === activeIdx;
          return (
            <button
              key={slide.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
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
