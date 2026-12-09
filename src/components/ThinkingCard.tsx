"use client";

import { useEffect, useState } from "react";

interface ThinkingCardProps {
  title: string;
  role?: string;
  message: string;
  startedAt: number;
}

export function ThinkingCard({
  title,
  role,
  message,
  startedAt,
}: ThinkingCardProps) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setElapsed((Date.now() - startedAt) / 1000);
    const id = setInterval(() => {
      setElapsed((Date.now() - startedAt) / 1000);
    }, 100);
    return () => clearInterval(id);
  }, [startedAt]);

  return (
    <div className="animate-fade-slide thinking-border-wrap rounded-xl p-[2px]">
      <div className="rounded-[10px] bg-white p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-sm">
            <span className="font-semibold text-[#0F1E3D]">{title}</span>
            {role && <span className="ml-2 text-xs text-slate-500">{role}</span>}
          </div>
          <span className="font-mono text-xs font-medium text-[#1E4EEB]">
            {elapsed.toFixed(1)}s
          </span>
        </div>
        <div className="mt-1 flex items-center gap-2 text-xs font-medium text-[#1E4EEB]">
          <span className="thinking-dots">Thinking</span>
          <span className="font-normal text-slate-600">{message}</span>
        </div>
        <div className="mt-2.5 space-y-1.5">
          <div className="skeleton-line h-2.5 w-3/4 rounded-md" />
          <div className="skeleton-line h-2.5 w-1/2 rounded-md" />
        </div>
      </div>
    </div>
  );
}
