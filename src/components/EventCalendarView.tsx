"use client";

import { useMemo, useState } from "react";
import {
  buildGoogleCalendarUrl,
  formatDurationBadge,
  getMonthGridCells,
  parseIsoDate,
  resolveChecklistDate,
} from "@/lib/calendar";
import type { EventInput, EventPlan, ScheduleItem } from "@/types/planner";

interface EventCalendarViewProps {
  input: EventInput;
  plan: EventPlan;
  onToggleChecklist: (itemId: string) => void;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const BLOCK_ACCENTS = [
  "border-l-[#1E4EEB] bg-blue-50/40",
  "border-l-amber-500 bg-amber-50/40",
  "border-l-emerald-600 bg-emerald-50/40",
  "border-l-indigo-500 bg-indigo-50/40",
  "border-l-slate-600 bg-slate-50/60",
];

function formatHumanDate(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  return `${parsed.day} ${MONTH_NAMES[parsed.month - 1]} ${parsed.year}`;
}

export function EventCalendarView({
  input,
  plan,
  onToggleChecklist,
}: EventCalendarViewProps) {
  const initialParsed = parseIsoDate(input.date) ?? {
    year: 2027,
    month: 1,
    day: 1,
  };

  const [viewMonth, setViewMonth] = useState<{ year: number; monthIndex: number }>({
    year: initialParsed.year,
    monthIndex: initialParsed.month - 1,
  });
  const [selectedDate, setSelectedDate] = useState<string>(input.date);

  const todayIso = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }, []);

  const cells = useMemo(
    () => getMonthGridCells(viewMonth.year, viewMonth.monthIndex),
    [viewMonth.year, viewMonth.monthIndex]
  );

  // Map checklist items to calendar dates where a date or relative offset is parseable
  const tasksByDate = useMemo(() => {
    const map = new Map<string, typeof plan.checklist>();
    for (const item of plan.checklist) {
      const resolved = resolveChecklistDate(item, input.date);
      if (!resolved) continue;
      const list = map.get(resolved) ?? [];
      list.push(item);
      map.set(resolved, list);
    }
    return map;
  }, [plan.checklist, input.date]);

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(Date.UTC(prev.year, prev.monthIndex + delta, 1));
      return { year: next.getUTCFullYear(), monthIndex: next.getUTCMonth() };
    });
  };

  const jumpToEventDay = () => {
    const p = parseIsoDate(input.date);
    if (p) {
      setViewMonth({ year: p.year, monthIndex: p.month - 1 });
    }
    setSelectedDate(input.date);
  };

  const handleExportFullIcs = async () => {
    const { exportPlanAsIcs } = await import("@/lib/exporters");
    exportPlanAsIcs(input, plan);
  };

  const handleExportSingleBlockIcs = async (item: ScheduleItem) => {
    const { exportPlanAsIcs } = await import("@/lib/exporters");
    exportPlanAsIcs(input, plan, item);
  };

  const fullGoogleCalUrl = useMemo(
    () => buildGoogleCalendarUrl(input, plan),
    [input, plan]
  );

  const isSelectedEventDay = selectedDate === input.date;
  const selectedTasks = tasksByDate.get(selectedDate) ?? [];
  const isViewingEventMonth =
    viewMonth.year === initialParsed.year &&
    viewMonth.monthIndex === initialParsed.month - 1;

  return (
    <div className="animate-fade-slide space-y-5">
      {/* Header & Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0F1E3D]">Calendar</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Browse your event date, run-sheet time blocks, and task deadlines, or
            sync directly to your calendar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(!isSelectedEventDay || !isViewingEventMonth) && (
            <button
              type="button"
              onClick={jumpToEventDay}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0F1E3D] transition hover:border-blue-300 hover:bg-blue-50 hover:text-[#1E4EEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30"
            >
              Jump to Event Day
            </button>
          )}

          <a
            href={fullGoogleCalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-[#1E4EEB] transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18M12 14v4M10 16h4" />
            </svg>
            <span>Add to Google Calendar</span>
          </a>

          <button
            type="button"
            onClick={handleExportFullIcs}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4EEB] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Export .ics</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Calendar + Agenda Layout */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Monthly Calendar Grid */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0F1E3D]">
              {MONTH_NAMES[viewMonth.monthIndex]} {viewMonth.year}
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-[#0F1E3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30"
              >
                &lsaquo;
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-[#0F1E3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30"
              >
                &rsaquo;
              </button>
            </div>
          </div>

          <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-medium text-slate-400">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              const isEventDay = cell.isoDate === input.date;
              const isSelected = cell.isoDate === selectedDate;
              const isToday = cell.isoDate === todayIso;
              const dayTasks = tasksByDate.get(cell.isoDate) ?? [];
              const hasTasks = dayTasks.length > 0;

              let cellStyle =
                "border-transparent text-slate-700 hover:bg-slate-50";
              if (!cell.inCurrentMonth) {
                cellStyle = "border-transparent text-slate-300 hover:bg-slate-50/50";
              }
              if (isToday && !isEventDay) {
                cellStyle =
                  "border-slate-300 bg-slate-50 text-[#0F1E3D] font-semibold";
              }
              if (isEventDay) {
                cellStyle =
                  "border-[#1E4EEB] bg-[#1E4EEB] text-white font-semibold hover:bg-[#173DC2]";
              } else if (isSelected) {
                cellStyle =
                  "border-[#1E4EEB] bg-blue-50 text-[#1E4EEB] font-semibold";
              }

              return (
                <button
                  key={cell.isoDate}
                  type="button"
                  onClick={() => {
                    setSelectedDate(cell.isoDate);
                    const p = parseIsoDate(cell.isoDate);
                    if (p && !cell.inCurrentMonth) {
                      setViewMonth({ year: p.year, monthIndex: p.month - 1 });
                    }
                  }}
                  aria-label={`${formatHumanDate(cell.isoDate)}${
                    isEventDay ? " (Event Day)" : ""
                  }${hasTasks ? `, ${dayTasks.length} tasks` : ""}`}
                  aria-pressed={isSelected}
                  className={`relative flex h-10 flex-col items-center justify-center rounded-xl border font-mono text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40 ${cellStyle} ${
                    isSelected && isEventDay
                      ? "ring-2 ring-[#1E4EEB]/30 ring-offset-1"
                      : ""
                  }`}
                >
                  <span>{cell.dayOfMonth}</span>
                  <span className="mt-0.5 flex h-1.5 items-center gap-0.5">
                    {isEventDay && (
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    )}
                    {!isEventDay && hasTasks && (
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#1E4EEB]" />
              Event Day
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Checklist Deadline
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-slate-300 bg-slate-50" />
              Today
            </span>
          </div>
        </div>

        {/* Right: Selected Day Agenda & Time Blocks */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[#0F1E3D]">
                  {formatHumanDate(selectedDate)}
                </h3>
                {isSelectedEventDay && (
                  <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E4EEB]">
                    Event Day
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {isSelectedEventDay
                  ? `${input.startTime} – ${input.endTime} · ${input.location} · ${plan.schedule.length} scheduled blocks`
                  : selectedTasks.length > 0
                    ? `${selectedTasks.length} milestone task${selectedTasks.length === 1 ? "" : "s"} due`
                    : "No event blocks or deadlines on this date."}
              </p>
            </div>
          </div>

          {isSelectedEventDay ? (
            <div className="space-y-4">
              {/* Time-block schedule list */}
              <div className="space-y-2.5">
                {plan.schedule.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border border-slate-200 border-l-4 p-3 transition hover:border-slate-300 ${
                      BLOCK_ACCENTS[idx % BLOCK_ACCENTS.length]
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#0F1E3D]">
                            {item.startTime} – {item.endTime}
                          </span>
                          <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">
                            {formatDurationBadge(item.startTime, item.endTime)}
                          </span>
                        </div>
                        <div className="text-sm font-medium text-[#0F1E3D]">
                          {item.title}
                        </div>
                        {item.notes && (
                          <p className="text-xs text-slate-600">{item.notes}</p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {item.owner}
                        </span>
                        <a
                          href={buildGoogleCalendarUrl(input, plan, item)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Add "${item.title}" to Google Calendar`}
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-[#1E4EEB] transition hover:border-blue-300 hover:bg-blue-50"
                        >
                          + Google Cal
                        </a>
                        <button
                          type="button"
                          onClick={() => handleExportSingleBlockIcs(item)}
                          title={`Download .ics for "${item.title}"`}
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
                        >
                          .ics
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {selectedTasks.length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                  <div className="mb-2 text-xs font-semibold text-[#0F1E3D]">
                    Day-Of Checklist Items ({selectedTasks.length})
                  </div>
                  <div className="space-y-1.5">
                    {selectedTasks.map((t) => (
                      <label
                        key={t.id}
                        className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs transition hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(t.completed)}
                          onChange={() => onToggleChecklist(t.id)}
                          className="h-3.5 w-3.5 accent-[#1E4EEB]"
                        />
                        <span
                          className={
                            t.completed
                              ? "text-slate-400 line-through"
                              : "text-[#0F1E3D]"
                          }
                        >
                          {t.task}
                        </span>
                        <span className="ml-auto font-mono text-[11px] text-slate-400">
                          {t.owner}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : selectedTasks.length > 0 ? (
            <div className="space-y-2">
              {selectedTasks.map((t) => (
                <label
                  key={t.id}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs transition hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(t.completed)}
                    onChange={() => onToggleChecklist(t.id)}
                    className="h-4 w-4 accent-[#1E4EEB]"
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className={`font-medium ${
                        t.completed
                          ? "text-slate-400 line-through"
                          : "text-[#0F1E3D]"
                      }`}
                    >
                      {t.task}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {t.phase} · {t.owner}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-12 text-center">
              <p className="text-xs text-slate-500">
                Your event is scheduled for{" "}
                <span className="font-mono font-semibold text-[#0F1E3D]">
                  {formatHumanDate(input.date)}
                </span>
                .
              </p>
              <button
                type="button"
                onClick={jumpToEventDay}
                className="mt-3 rounded-lg bg-[#1E4EEB] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#173DC2]"
              >
                Open Event Day Agenda
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
