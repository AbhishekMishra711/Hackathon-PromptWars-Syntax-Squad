import type { ChecklistItem, EventInput, EventPlan, ScheduleItem } from "@/types/planner";

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

export function parseIsoDate(dateStr: string): {
  year: number;
  month: number; // 1-12
  day: number;   // 1-31
} | null {
  const match = String(dateStr || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function parseTimeToMinutes(timeStr: string, fallbackMinutes = 9 * 60): number {
  const match = String(timeStr || "").trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return fallbackMinutes;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return fallbackMinutes;
  return hh * 60 + mm;
}

export function formatMinutesLabel(totalMinutes: number): string {
  const mins = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  return `${pad2(Math.floor(mins / 60))}:${pad2(mins % 60)}`;
}

export function formatDurationBadge(startTime: string, endTime: string): string {
  const start = parseTimeToMinutes(startTime, 0);
  let end = parseTimeToMinutes(endTime, start + 30);
  if (end <= start) end += 24 * 60;
  const diff = end - start;
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

function addDaysIso(dateStr: string, deltaDays: number): string {
  const parsed = parseIsoDate(dateStr);
  if (!parsed) return dateStr;
  const dt = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + deltaDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function toCompactDateTime(dateStr: string, timeStr: string, fallbackMin: number): string {
  const parsed = parseIsoDate(dateStr);
  const mins = parseTimeToMinutes(timeStr, fallbackMin);
  const hh = Math.floor(mins / 60);
  const mm = mins % 60;
  const ymd = parsed
    ? `${parsed.year}${pad2(parsed.month)}${pad2(parsed.day)}`
    : "20270101";
  return `${ymd}T${pad2(hh)}${pad2(mm)}00`;
}

function resolveStartEndCompact(
  dateStr: string,
  startTime: string,
  endTime: string
): { start: string; end: string } {
  const startMin = parseTimeToMinutes(startTime, 9 * 60);
  const endMin = parseTimeToMinutes(endTime, startMin + 60);
  const endDate = endMin <= startMin ? addDaysIso(dateStr, 1) : dateStr;
  return {
    start: toCompactDateTime(dateStr, startTime, 9 * 60),
    end: toCompactDateTime(endDate, endTime, (startMin + 60) % (24 * 60)),
  };
}

function escapeIcsText(text: string): string {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function buildIcsStamp(): string {
  const now = new Date();
  return (
    `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}` +
    `T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}Z`
  );
}

/**
 * Generates an RFC 5545 iCalendar (.ics) string containing the main event
 * and individual timed run-sheet blocks for the event day.
 */
export function generateIcsContent(
  input: EventInput,
  plan: EventPlan,
  singleItem?: ScheduleItem
): string {
  const stamp = buildIcsStamp();
  const slug =
    input.eventType
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "eventwise";

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Eventwise//Event Run-Sheet Planner//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(`${input.eventType} — Eventwise`)}`,
  ];

  const appendEvent = (opts: {
    uid: string;
    title: string;
    startTime: string;
    endTime: string;
    description: string;
  }) => {
    const { start, end } = resolveStartEndCompact(
      input.date,
      opts.startTime,
      opts.endTime
    );
    lines.push(
      "BEGIN:VEVENT",
      `UID:${opts.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${escapeIcsText(opts.title)}`,
      `LOCATION:${escapeIcsText(input.location)}`,
      `DESCRIPTION:${escapeIcsText(opts.description)}`,
      "STATUS:CONFIRMED",
      "BEGIN:VALARM",
      "TRIGGER:-PT15M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeIcsText(`Reminder: ${opts.title}`)}`,
      "END:VALARM",
      "END:VEVENT"
    );
  };

  if (singleItem) {
    appendEvent({
      uid: `${slug}-block-${singleItem.id}@eventwise.app`,
      title: `${input.eventType}: ${singleItem.title}`,
      startTime: singleItem.startTime,
      endTime: singleItem.endTime,
      description: `Owner: ${singleItem.owner}\n${singleItem.notes || ""}`.trim(),
    });
  } else {
    const scheduleOverview = plan.schedule
      .map((s) => `${s.startTime}-${s.endTime}: ${s.title} (${s.owner})`)
      .join("\n");
    appendEvent({
      uid: `${slug}-main-v${plan.version}@eventwise.app`,
      title: `${input.eventType} (${input.guests} guests)`,
      startTime: input.startTime,
      endTime: input.endTime,
      description: `${plan.summary}\n\nRun-sheet:\n${scheduleOverview}`.trim(),
    });

    for (const item of plan.schedule) {
      appendEvent({
        uid: `${slug}-block-${item.id}-v${plan.version}@eventwise.app`,
        title: `${item.title} — ${input.eventType}`,
        startTime: item.startTime,
        endTime: item.endTime,
        description: `Owner: ${item.owner}\n${item.notes || ""}`.trim(),
      });
    }
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Builds a pre-filled Google Calendar event creation link for either the
 * entire event or a specific schedule block.
 */
export function buildGoogleCalendarUrl(
  input: EventInput,
  plan?: EventPlan | null,
  singleItem?: ScheduleItem
): string {
  const startTime = singleItem ? singleItem.startTime : input.startTime;
  const endTime = singleItem ? singleItem.endTime : input.endTime;
  const { start, end } = resolveStartEndCompact(input.date, startTime, endTime);

  const title = singleItem
    ? `${input.eventType}: ${singleItem.title}`
    : `${input.eventType} (${input.guests} guests)`;

  const details = singleItem
    ? `Owner: ${singleItem.owner}${singleItem.notes ? `\n${singleItem.notes}` : ""}`
    : [
        plan?.summary || `${input.eventType} for ${input.guests} guests`,
        plan?.schedule?.length
          ? `\nSchedule:\n${plan.schedule
              .slice(0, 8)
              .map((s) => `${s.startTime}-${s.endTime} ${s.title}`)
              .join("\n")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${start}/${end}`,
    location: input.location,
    details,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export interface CalendarGridCell {
  isoDate: string;
  dayOfMonth: number;
  inCurrentMonth: boolean;
}

/**
 * Builds a 35- or 42-cell Monday-first calendar grid for (year, monthIndex 0-11).
 */
export function getMonthGridCells(year: number, monthIndex: number): CalendarGridCell[] {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  // Convert Sun=0..Sat=6 -> Mon=0..Sun=6
  const startWeekday = (firstOfMonth.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const totalCells = startWeekday + daysInMonth > 35 ? 42 : 35;

  const cells: CalendarGridCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const dt = new Date(Date.UTC(year, monthIndex, 1 - startWeekday + i));
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth();
    const d = dt.getUTCDate();
    cells.push({
      isoDate: `${y}-${pad2(m + 1)}-${pad2(d)}`,
      dayOfMonth: d,
      inCurrentMonth: y === year && m === monthIndex,
    });
  }
  return cells;
}

/**
 * Matches checklist deadlines that can be resolved onto a calendar date
 * (supports YYYY-MM-DD or relative formats like "T-7 days", "Day-of").
 */
export function resolveChecklistDate(
  item: ChecklistItem,
  eventDate: string
): string | null {
  const raw = String(item.deadline || "").trim();
  if (parseIsoDate(raw)) return raw;

  const relMatch = raw.match(/^(?:T|D)\s*([+-])\s*(\d+)\s*(?:d|day|days)?$/i);
  if (relMatch) {
    const sign = relMatch[1] === "-" ? -1 : 1;
    const num = Number(relMatch[2]);
    if (Number.isFinite(num)) return addDaysIso(eventDate, sign * num);
  }

  if (item.phase === "Day-Of" || /day[-\s]*of|event\s*day/i.test(raw)) {
    return eventDate;
  }

  return null;
}
