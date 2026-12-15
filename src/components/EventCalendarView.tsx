"use client";

import { useEffect, useMemo, useState } from "react";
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

function formatShortDate(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  return `${parsed.day} ${MONTH_NAMES[parsed.month - 1].slice(0, 3)}`;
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

  const [viewMonth, setViewMonth] = useState<{
    year: number;
    monthIndex: number;
  }>({
    year: initialParsed.year,
    monthIndex: initialParsed.month - 1,
  });
  const [modalDate, setModalDate] = useState<string | null>(null);

  useEffect(() => {
    if (!modalDate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalDate(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalDate]);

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

  const keyDates = useMemo(() => {
    const allDates = new Set<string>([input.date, ...tasksByDate.keys()]);
    return Array.from(allDates).sort();
  }, [input.date, tasksByDate]);

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(Date.UTC(prev.year, prev.monthIndex + delta, 1));
      return { year: next.getUTCFullYear(), monthIndex: next.getUTCMonth() };
    });
  };

  const openDateDetails = (isoDate: string) => {
    const p = parseIsoDate(isoDate);
    if (p) {
      setViewMonth({ year: p.year, monthIndex: p.month - 1 });
    }
    setModalDate(isoDate);
  };

  const jumpToEventDayMonth = () => {
    const p = parseIsoDate(input.date);
    if (p) {
      setViewMonth({ year: p.year, monthIndex: p.month - 1 });
    }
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

  const isViewingEventMonth =
    viewMonth.year === initialParsed.year &&
    viewMonth.monthIndex === initialParsed.month - 1;

  const modalIsEventDay = modalDate === input.date;
  const modalTasks = modalDate ? tasksByDate.get(modalDate) ?? [] : [];

  return (
    <div className="animate-fade-slide relative space-y-4">
      {/* Header & Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-[#16233B]">Calendar</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            See every key date at a glance. Click any date to open its full
            run-sheet and tasks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

      {/* Key Dates Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium text-slate-500">
          Key dates:
        </span>
        {keyDates.map((iso) => {
          const isEvent = iso === input.date;
          const count = tasksByDate.get(iso)?.length ?? 0;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => openDateDetails(iso)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                isEvent
                  ? "border-blue-200 bg-blue-50 text-[#1E4EEB] hover:bg-blue-100"
                  : "border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100/70"
              }`}
            >
              <span className="font-mono font-semibold">
                {formatShortDate(iso)}
              </span>
              <span>
                {isEvent
                  ? `Event (${plan.schedule.length} sessions)`
                  : `${count} task${count === 1 ? "" : "s"}`}
              </span>
            </button>
          );
        })}
      </div>

      {/* Full-Width Monthly Calendar Grid */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-[#16233B]">
              {MONTH_NAMES[viewMonth.monthIndex]} {viewMonth.year}
            </h3>
            {!isViewingEventMonth && (
              <button
                type="button"
                onClick={jumpToEventDayMonth}
                className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#1E4EEB] hover:bg-blue-100"
              >
                Jump to Event Month
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => shiftMonth(-1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-[#16233B]"
            >
              &lsaquo;
            </button>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => shiftMonth(1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-[#16233B]"
            >
              &rsaquo;
            </button>
          </div>
        </div>

        <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-medium text-slate-500">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="py-1">
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((cell) => {
            const isEventDay = cell.isoDate === input.date;
            const isToday = cell.isoDate === todayIso;
            const dayTasks = tasksByDate.get(cell.isoDate) ?? [];
            const hasActivity = isEventDay || dayTasks.length > 0;

            return (
              <button
                key={cell.isoDate}
                type="button"
                onClick={() => openDateDetails(cell.isoDate)}
                aria-label={`${formatHumanDate(cell.isoDate)}${
                  isEventDay ? `, Event Day (${plan.schedule.length} sessions)` : ""
                }${dayTasks.length > 0 ? `, ${dayTasks.length} tasks` : ""}`}
                className={`group flex min-h-[84px] flex-col items-stretch justify-start rounded-xl border p-2 text-left transition sm:min-h-[96px] ${
                  isEventDay
                    ? "border-[#1E4EEB] bg-blue-50/60 hover:bg-blue-50"
                    : hasActivity
                      ? "border-amber-200/90 bg-amber-50/25 hover:border-amber-300 hover:bg-amber-50/50"
                      : cell.inCurrentMonth
                        ? "border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                        : "border-slate-100 bg-slate-50/40 text-slate-400 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`inline-flex h-6 min-w-[24px] items-center justify-center rounded-md px-1 font-mono text-xs font-semibold ${
                      isEventDay
                        ? "bg-[#1E4EEB] text-white"
                        : isToday
                          ? "bg-slate-800 text-white"
                          : cell.inCurrentMonth
                            ? "text-[#16233B]"
                            : "text-slate-400"
                    }`}
                  >
                    {cell.dayOfMonth}
                  </span>

                  {isToday && (
                    <span className="hidden rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 sm:inline">
                      Today
                    </span>
                  )}
                </div>

                {/* Inline Activity Previews */}
                <div className="mt-1.5 space-y-1 overflow-hidden">
                  {isEventDay && (
                    <div className="rounded-md bg-[#1E4EEB] px-1.5 py-1 text-[10px] font-medium leading-tight text-white">
                      <div className="truncate font-semibold">
                        {input.eventType}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[9px] text-blue-100">
                        {input.startTime}–{input.endTime} · {plan.schedule.length} blocks
                      </div>
                    </div>
                  )}

                  {dayTasks.slice(0, isEventDay ? 1 : 2).map((task) => (
                    <div
                      key={task.id}
                      className={`truncate rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        task.completed
                          ? "bg-emerald-50 text-emerald-700 line-through"
                          : "bg-amber-100/80 text-amber-950"
                      }`}
                      title={task.task}
                    >
                      {task.task}
                    </div>
                  ))}

                  {dayTasks.length > (isEventDay ? 1 : 2) && (
                    <div className="px-1 text-[10px] font-medium text-slate-500">
                      +{dayTasks.length - (isEventDay ? 1 : 2)} more
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating Detail Overlay Modal when clicking any date */}
      {modalDate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Schedule and tasks for ${formatHumanDate(modalDate)}`}
          onClick={() => setModalDate(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-fade-slide flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            {/* Modal Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-[#16233B]">
                    {formatHumanDate(modalDate)}
                  </h3>
                  {modalIsEventDay && (
                    <span className="rounded-md bg-[#1E4EEB] px-2 py-0.5 text-[11px] font-medium text-white">
                      Event Day
                    </span>
                  )}
                  {!modalIsEventDay && modalTasks.length > 0 && (
                    <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                      {modalTasks.length} Deadline{modalTasks.length === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {modalIsEventDay
                    ? `${input.startTime} – ${input.endTime} · ${input.location} · ${input.guests} guests`
                    : modalTasks.length > 0
                      ? `Checklist items scheduled for ${formatShortDate(modalDate)}`
                      : "No scheduled sessions or tasks on this date."}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {modalIsEventDay && (
                  <>
                    <a
                      href={fullGoogleCalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-medium text-[#1E4EEB] hover:bg-blue-100"
                    >
                      + Google Cal
                    </a>
                    <button
                      type="button"
                      onClick={handleExportFullIcs}
                      className="rounded-lg bg-[#1E4EEB] px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-[#173DC2]"
                    >
                      Export .ics
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setModalDate(null)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
              {modalIsEventDay && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#16233B]">
                    Run-Sheet Sessions ({plan.schedule.length})
                  </div>
                  {plan.schedule.map((item, idx) => (
                    <div
                      key={item.id}
                      className={`rounded-xl border border-slate-200 border-l-4 p-3.5 ${
                        BLOCK_ACCENTS[idx % BLOCK_ACCENTS.length]
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-[#16233B]">
                              {item.startTime} – {item.endTime}
                            </span>
                            <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">
                              {formatDurationBadge(item.startTime, item.endTime)}
                            </span>
                            <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              {item.owner}
                            </span>
                          </div>
                          <div className="text-sm font-medium text-[#16233B]">
                            {item.title}
                          </div>
                          {item.notes && (
                            <p className="text-xs leading-relaxed text-slate-600">
                              {item.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <a
                            href={buildGoogleCalendarUrl(input, plan, item)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-[#1E4EEB] hover:border-blue-300 hover:bg-blue-50"
                          >
                            + Google Cal
                          </a>
                          <button
                            type="button"
                            onClick={() => handleExportSingleBlockIcs(item)}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-600 hover:bg-slate-50"
                          >
                            .ics
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {modalTasks.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#16233B]">
                    Checklist Tasks ({modalTasks.length})
                  </div>
                  {modalTasks.map((t) => (
                    <label
                      key={t.id}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs transition hover:bg-slate-50"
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
                              : "text-[#16233B]"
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
              )}

              {!modalIsEventDay && modalTasks.length === 0 && (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-10 text-center">
                  <p className="text-xs text-slate-500">
                    Nothing is scheduled on {formatHumanDate(modalDate)}. Your
                    main event is on{" "}
                    <span className="font-mono font-semibold text-[#16233B]">
                      {formatHumanDate(input.date)}
                    </span>
                    .
                  </p>
                  <button
                    type="button"
                    onClick={() => openDateDetails(input.date)}
                    className="mt-3 rounded-lg bg-[#1E4EEB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#173DC2]"
                  >
                    Open Event Day Details
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
