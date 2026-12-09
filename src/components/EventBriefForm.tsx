"use client";

import { useEffect, useState } from "react";
import { ThinkingCard } from "@/components/ThinkingCard";
import type {
  AvLevel,
  CurrencyCode,
  DecorLevel,
  EventInput,
  EventSetting,
  FoodType,
  PhotoLevel,
  SeatingStyle,
} from "@/types/planner";

const MEAL_OPTIONS = ["Breakfast", "Snacks", "Lunch", "Dinner", "Beverages"];

export const DEFAULT_PRESETS: Array<{ label: string; data: EventInput }> = [
  {
    label: "College Fest",
    data: {
      eventType: "College Tech Fest",
      date: "2027-01-24",
      location: "Pune, Shivajinagar",
      budget: 80000,
      guests: 250,
      currency: "INR",
      startTime: "09:30",
      endTime: "17:30",
      durationHours: 8,
      setting: "Indoor",
      venueBooked: true,
      foodType: "Veg",
      mealsNeeded: ["Snacks", "Lunch"],
      seatingStyle: "Theater",
      avAndLivestream: "Full Sound + Stage + Livestream",
      decorationLevel: "Standard",
      photography: "Photo + Video",
      securityNeeded: true,
      volunteersCount: 14,
      parkingNeeded: true,
      accessibilityNeeds: "Step-free auditorium entry and ground-floor washrooms",
      contingencyPercent: 10,
      notes: "Main auditorium plus two side workshop rooms.",
    },
  },
  {
    label: "Workshop",
    data: {
      eventType: "Hands-On Workshop",
      date: "2026-12-20",
      location: "Bengaluru, Indiranagar",
      budget: 25000,
      guests: 60,
      currency: "INR",
      startTime: "10:00",
      endTime: "14:00",
      durationHours: 4,
      setting: "Indoor",
      venueBooked: false,
      foodType: "Veg",
      mealsNeeded: ["Snacks", "Beverages"],
      seatingStyle: "Classroom",
      avAndLivestream: "Basic Mic & Projector",
      decorationLevel: "Minimal",
      photography: "Photo Only",
      securityNeeded: false,
      volunteersCount: 4,
      parkingNeeded: true,
      accessibilityNeeds: "Elevator access and clear aisle space",
      contingencyPercent: 10,
      notes: "Participants bring laptops; need Wi-Fi and power strips.",
    },
  },
  {
    label: "Birthday",
    data: {
      eventType: "Birthday Dinner",
      date: "2026-12-28",
      location: "Mumbai, Bandra West",
      budget: 45000,
      guests: 45,
      currency: "INR",
      startTime: "19:00",
      endTime: "23:00",
      durationHours: 4,
      setting: "Outdoor",
      venueBooked: false,
      foodType: "Mixed",
      mealsNeeded: ["Snacks", "Dinner", "Beverages"],
      seatingStyle: "Roundtable",
      avAndLivestream: "Basic Mic & Projector",
      decorationLevel: "Themed",
      photography: "Photo Only",
      securityNeeded: false,
      volunteersCount: 2,
      parkingNeeded: true,
      accessibilityNeeds: "Step-free terrace access",
      contingencyPercent: 10,
      notes: "Evening dinner with background music and cake cutting.",
    },
  },
];

interface EventBriefFormProps {
  input: EventInput;
  onChange: (next: EventInput) => void;
  onSubmit: () => void;
  onBackToHome: () => void;
  isBusy: boolean;
  errorMsg: string | null;
}

type FieldErrors = Partial<
  Record<"eventType" | "date" | "location" | "budget" | "guests", string>
>;

function calcDurationHours(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 4;
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff > 0 ? Math.round((diff / 60) * 10) / 10 : 4;
}

export function EventBriefForm({
  input,
  onChange,
  onSubmit,
  onBackToHome,
  isBusy,
  errorMsg,
}: EventBriefFormProps) {
  const [showAdditional, setShowAdditional] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [busyStartedAt, setBusyStartedAt] = useState<number | null>(null);

  useEffect(() => {
    if (isBusy) {
      setBusyStartedAt(Date.now());
    } else {
      setBusyStartedAt(null);
    }
  }, [isBusy]);

  const toggleMeal = (meal: string) => {
    const exists = input.mealsNeeded.includes(meal);
    const nextMeals = exists
      ? input.mealsNeeded.filter((m) => m !== meal)
      : [...input.mealsNeeded, meal];
    onChange({ ...input, mealsNeeded: nextMeals });
  };

  const updateTime = (field: "startTime" | "endTime", val: string) => {
    const next = { ...input, [field]: val };
    next.durationHours = calcDurationHours(next.startTime, next.endTime);
    onChange(next);
  };

  const handleValidateAndSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: FieldErrors = {};

    if (!input.eventType.trim()) {
      errs.eventType = "Enter the type of event.";
    }
    if (!input.date) {
      errs.date = "Select an event date.";
    } else {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const chosen = new Date(input.date);
      if (Number.isNaN(chosen.getTime())) {
        errs.date = "Enter a valid date.";
      } else if (chosen < today) {
        errs.date = "Choose today or a future date.";
      }
    }
    if (!input.location.trim()) {
      errs.location = "Enter a city and venue or area.";
    }
    if (!input.budget || input.budget <= 0) {
      errs.budget = "Budget must be greater than zero.";
    }
    if (!input.guests || input.guests < 1) {
      errs.guests = "Guest count must be at least 1.";
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    onSubmit();
  };

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F1E3D] transition focus:border-[#1E4EEB] focus:outline-none focus:ring-2 focus:ring-[#1E4EEB]/20";

  return (
    <div className="mx-auto w-full max-w-2xl animate-fade-slide rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-[#0F1E3D]">
            Tell us about your event
          </h2>
          <p className="text-xs text-slate-500">
            Step 1 of 3 · Enter the core details or pick a preset
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {DEFAULT_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={isBusy}
              onClick={() => {
                setFieldErrors({});
                onChange(preset.data);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-[#1E4EEB] hover:bg-blue-50 hover:text-[#1E4EEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30 disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <form
        noValidate
        onSubmit={handleValidateAndSubmit}
        className="mt-5 space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="event-type"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Event Type
            </label>
            <input
              id="event-type"
              type="text"
              value={input.eventType}
              onChange={(e) => {
                setFieldErrors((p) => ({ ...p, eventType: undefined }));
                onChange({ ...input, eventType: e.target.value });
              }}
              placeholder="e.g. Tech Workshop, Fest, Dinner"
              className={inputCls}
            />
            {fieldErrors.eventType && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.eventType}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="event-date"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Date
            </label>
            <input
              id="event-date"
              type="date"
              value={input.date}
              onChange={(e) => {
                setFieldErrors((p) => ({ ...p, date: undefined }));
                onChange({ ...input, date: e.target.value });
              }}
              className={`${inputCls} font-mono`}
            />
            {fieldErrors.date && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.date}</p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="event-location"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Event Location (City and Venue or Area)
          </label>
          <input
            id="event-location"
            type="text"
            value={input.location}
            onChange={(e) => {
              setFieldErrors((p) => ({ ...p, location: undefined }));
              onChange({ ...input, location: e.target.value });
            }}
            placeholder="e.g. Pune, FC Road or Bengaluru, Indiranagar"
            className={inputCls}
          />
          {fieldErrors.location && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.location}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_92px_130px]">
          <div>
            <label
              htmlFor="event-budget"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Budget
            </label>
            <input
              id="event-budget"
              type="number"
              value={input.budget || ""}
              onChange={(e) => {
                setFieldErrors((p) => ({ ...p, budget: undefined }));
                onChange({
                  ...input,
                  budget: Math.max(0, Number(e.target.value)),
                });
              }}
              className={`${inputCls} font-mono`}
            />
            {fieldErrors.budget && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.budget}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="event-currency"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Currency
            </label>
            <select
              id="event-currency"
              value={input.currency}
              onChange={(e) =>
                onChange({
                  ...input,
                  currency: e.target.value as CurrencyCode,
                })
              }
              className={`${inputCls} font-mono`}
            >
              <option value="INR">INR</option>
              <option value="USD">USD</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="event-guests"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Guests
            </label>
            <input
              id="event-guests"
              type="number"
              value={input.guests || ""}
              onChange={(e) => {
                setFieldErrors((p) => ({ ...p, guests: undefined }));
                onChange({
                  ...input,
                  guests: Math.max(0, Number(e.target.value)),
                });
              }}
              className={`${inputCls} font-mono`}
            />
            {fieldErrors.guests && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.guests}</p>
            )}
          </div>
        </div>

        {/* Collapsible Additional Options */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70">
          <button
            type="button"
            aria-expanded={showAdditional}
            onClick={() => setShowAdditional((prev) => !prev)}
            className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-[#0F1E3D] transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30"
          >
            <span>Additional Options (defaults applied)</span>
            <span className="font-mono text-[#1E4EEB]">
              {showAdditional ? "Hide" : "Customize"}
            </span>
          </button>

          <div className="border-t border-slate-200 px-3.5 py-2 text-[11px] leading-relaxed text-slate-600">
            <span className="font-mono font-medium text-[#0F1E3D]">
              {input.startTime}–{input.endTime} ({input.durationHours}h)
            </span>{" "}
            · {input.setting} ·{" "}
            {input.venueBooked ? "Venue booked" : "Venue needed"} ·{" "}
            {input.foodType} ({input.mealsNeeded.join(", ") || "No meals"}) ·{" "}
            {input.seatingStyle} · {input.avAndLivestream} ·{" "}
            {input.decorationLevel} decor · {input.photography} ·{" "}
            {input.volunteersCount} staff ·{" "}
            {input.securityNeeded ? "Security" : "No security"} ·{" "}
            {input.parkingNeeded ? "Parking" : "No parking"} ·{" "}
            <span className="font-mono">{input.contingencyPercent}%</span>{" "}
            buffer
          </div>

          {showAdditional && (
            <div className="space-y-3 border-t border-slate-200 bg-white p-3.5 text-xs">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={input.startTime}
                    onChange={(e) => updateTime("startTime", e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs focus:border-[#1E4EEB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={input.endTime}
                    onChange={(e) => updateTime("endTime", e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs focus:border-[#1E4EEB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    Duration (hrs)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={1}
                    value={input.durationHours}
                    onChange={(e) =>
                      onChange({
                        ...input,
                        durationHours: Math.max(1, Number(e.target.value)),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs focus:border-[#1E4EEB] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    Setting
                  </label>
                  <select
                    value={input.setting}
                    onChange={(e) =>
                      onChange({
                        ...input,
                        setting: e.target.value as EventSetting,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs focus:border-[#1E4EEB] focus:outline-none"
                  >
                    <option value="Indoor">Indoor</option>
                    <option value="Outdoor">Outdoor</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    Venue Already Booked?
                  </label>
                  <select
                    value={input.venueBooked ? "yes" : "no"}
                    onChange={(e) =>
                      onChange({
                        ...input,
                        venueBooked: e.target.value === "yes",
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs focus:border-[#1E4EEB] focus:outline-none"
                  >
                    <option value="no">No — need venue</option>
                    <option value="yes">Yes — already booked</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    Food Type
                  </label>
                  <select
                    value={input.foodType}
                    onChange={(e) =>
                      onChange({
                        ...input,
                        foodType: e.target.value as FoodType,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs focus:border-[#1E4EEB] focus:outline-none"
                  >
                    <option value="Veg">Veg</option>
                    <option value="Non-Veg">Non-Veg</option>
                    <option value="Mixed">Mixed</option>
                    <option value="None">None</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    Seating Style
                  </label>
                  <select
                    value={input.seatingStyle}
                    onChange={(e) =>
                      onChange({
                        ...input,
                        seatingStyle: e.target.value as SeatingStyle,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs focus:border-[#1E4EEB] focus:outline-none"
                  >
                    <option value="Theater">Theater</option>
                    <option value="Classroom">Classroom</option>
                    <option value="Roundtable">Roundtable</option>
                    <option value="Standing / Cocktail">
                      Standing / Cocktail
                    </option>
                    <option value="Open Seating">Open Seating</option>
                  </select>
                </div>
              </div>

              <div>
                <span className="mb-1 block text-[11px] text-slate-600">
                  Meals Needed
                </span>
                <div className="flex flex-wrap gap-3">
                  {MEAL_OPTIONS.map((meal) => (
                    <label
                      key={meal}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={input.mealsNeeded.includes(meal)}
                        onChange={() => toggleMeal(meal)}
                        className="accent-[#1E4EEB]"
                      />
                      {meal}
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    AV &amp; Live Stream
                  </label>
                  <select
                    value={input.avAndLivestream}
                    onChange={(e) =>
                      onChange({
                        ...input,
                        avAndLivestream: e.target.value as AvLevel,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs focus:border-[#1E4EEB] focus:outline-none"
                  >
                    <option value="Basic Mic & Projector">
                      Basic Mic &amp; Projector
                    </option>
                    <option value="Full Sound + Stage + Livestream">
                      Full Sound + Stage + Livestream
                    </option>
                    <option value="None">None</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    Decoration Level
                  </label>
                  <select
                    value={input.decorationLevel}
                    onChange={(e) =>
                      onChange({
                        ...input,
                        decorationLevel: e.target.value as DecorLevel,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs focus:border-[#1E4EEB] focus:outline-none"
                  >
                    <option value="Minimal">Minimal</option>
                    <option value="Standard">Standard</option>
                    <option value="Themed">Themed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    Photography
                  </label>
                  <select
                    value={input.photography}
                    onChange={(e) =>
                      onChange({
                        ...input,
                        photography: e.target.value as PhotoLevel,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs focus:border-[#1E4EEB] focus:outline-none"
                  >
                    <option value="None">None</option>
                    <option value="Photo Only">Photo Only</option>
                    <option value="Photo + Video">Photo + Video</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    Staff / Volunteers
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={input.volunteersCount}
                    onChange={(e) =>
                      onChange({
                        ...input,
                        volunteersCount: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs focus:border-[#1E4EEB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">
                    Buffer %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={input.contingencyPercent}
                    onChange={(e) =>
                      onChange({
                        ...input,
                        contingencyPercent: Math.max(
                          0,
                          Math.min(30, Number(e.target.value))
                        ),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs focus:border-[#1E4EEB] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={input.securityNeeded}
                    onChange={(e) =>
                      onChange({ ...input, securityNeeded: e.target.checked })
                    }
                    className="accent-[#1E4EEB]"
                  />
                  Security Needed
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={input.parkingNeeded}
                    onChange={(e) =>
                      onChange({ ...input, parkingNeeded: e.target.checked })
                    }
                    className="accent-[#1E4EEB]"
                  />
                  Parking Needed
                </label>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-600">
                  Accessibility Needs
                </label>
                <input
                  type="text"
                  value={input.accessibilityNeeds}
                  onChange={(e) =>
                    onChange({
                      ...input,
                      accessibilityNeeds: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[#1E4EEB] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-600">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={input.notes}
                  onChange={(e) =>
                    onChange({ ...input, notes: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[#1E4EEB] focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            {errorMsg}
          </div>
        )}

        {isBusy && busyStartedAt && (
          <ThinkingCard
            title="Mastermind"
            role="Planner"
            message={`Analyzing ${input.eventType} requirements and rental items...`}
            startedAt={busyStartedAt}
          />
        )}

        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onBackToHome}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30"
          >
            Back
          </button>

          <button
            type="submit"
            disabled={isBusy}
            className="rounded-lg bg-[#1E4EEB] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40 disabled:opacity-60"
          >
            {isBusy ? "Analyzing brief..." : "Continue to Vendors"}
          </button>
        </div>
      </form>
    </div>
  );
}
