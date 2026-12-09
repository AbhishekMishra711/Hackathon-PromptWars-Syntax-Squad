"use client";

import { useState } from "react";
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
  onSubmit: (e: React.FormEvent) => void;
  isBusy: boolean;
  errorMsg: string | null;
}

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
  isBusy,
  errorMsg,
}: EventBriefFormProps) {
  const [showAdditional, setShowAdditional] = useState(false);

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

  return (
    <div className="flex h-full flex-col rounded-[6px] border border-[#D8D1C3] bg-[#FBF9F4]">
      <div className="border-b border-[#D8D1C3] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-base font-medium text-[#1A1A1A]">
            Event Brief
          </h2>
          <div className="flex flex-wrap gap-1">
            {DEFAULT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={isBusy}
                onClick={() => onChange(preset.data)}
                className="rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-0.5 text-[11px] text-[#1A1A1A] hover:border-[#1A1A1A] disabled:opacity-50"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <form
        onSubmit={onSubmit}
        className="flex min-h-0 flex-1 flex-col justify-between"
      >
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
          {/* Main Visible Fields */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C574F]">
                Event Type
              </label>
              <input
                type="text"
                required
                value={input.eventType}
                onChange={(e) =>
                  onChange({ ...input, eventType: e.target.value })
                }
                placeholder="e.g. Tech Workshop, Fest, Dinner"
                className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2.5 py-1.5 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C574F]">
                Date
              </label>
              <input
                type="date"
                required
                value={input.date}
                onChange={(e) => onChange({ ...input, date: e.target.value })}
                className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2.5 py-1.5 font-mono text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#5C574F]">
              Event Location (City &amp; Venue or Area)
            </label>
            <input
              type="text"
              required
              value={input.location}
              onChange={(e) => onChange({ ...input, location: e.target.value })}
              placeholder="e.g. Pune, FC Road or Bengaluru, Koramangala"
              className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2.5 py-1.5 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
            />
          </div>

          <div className="grid grid-cols-[1fr_76px_110px] gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C574F]">
                Budget
              </label>
              <input
                type="number"
                min={100}
                required
                value={input.budget}
                onChange={(e) =>
                  onChange({
                    ...input,
                    budget: Math.max(0, Number(e.target.value)),
                  })
                }
                className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2.5 py-1.5 font-mono text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C574F]">
                Currency
              </label>
              <select
                value={input.currency}
                onChange={(e) =>
                  onChange({
                    ...input,
                    currency: e.target.value as CurrencyCode,
                  })
                }
                className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-1.5 py-1.5 font-mono text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
              >
                <option value="INR">INR</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C574F]">
                Guests
              </label>
              <input
                type="number"
                min={1}
                required
                value={input.guests}
                onChange={(e) =>
                  onChange({
                    ...input,
                    guests: Math.max(1, Number(e.target.value)),
                  })
                }
                className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2.5 py-1.5 font-mono text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
              />
            </div>
          </div>

          {/* Collapsible Additional Options with ALL defaults visible */}
          <div className="rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC]">
            <button
              type="button"
              onClick={() => setShowAdditional((prev) => !prev)}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium text-[#1A1A1A]"
            >
              <span>Additional Options</span>
              <span className="font-mono text-[11px] text-[#3E5C76]">
                {showAdditional ? "Hide" : "Edit defaults"}
              </span>
            </button>

            {/* Always-visible preset defaults strip */}
            <div className="border-t border-[#E2DDD1] px-3 py-2 text-[11px] leading-relaxed text-[#5C574F]">
              <span className="font-mono text-[#1A1A1A]">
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
              <div className="space-y-3 border-t border-[#D8D1C3] bg-[#FBF9F4] p-3 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#5C574F]">
                      Start Time
                    </label>
                    <input
                      type="time"
                      value={input.startTime}
                      onChange={(e) => updateTime("startTime", e.target.value)}
                      className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#5C574F]">
                      End Time
                    </label>
                    <input
                      type="time"
                      value={input.endTime}
                      onChange={(e) => updateTime("endTime", e.target.value)}
                      className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#5C574F]">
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
                      className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#5C574F]">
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
                      className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 text-xs"
                    >
                      <option value="Indoor">Indoor</option>
                      <option value="Outdoor">Outdoor</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#5C574F]">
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
                      className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 text-xs"
                    >
                      <option value="no">No — need venue</option>
                      <option value="yes">Yes — already booked</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#5C574F]">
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
                      className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 text-xs"
                    >
                      <option value="Veg">Veg</option>
                      <option value="Non-Veg">Non-Veg</option>
                      <option value="Mixed">Mixed</option>
                      <option value="None">None</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#5C574F]">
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
                      className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 text-xs"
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
                  <label className="mb-1 block text-[11px] text-[#5C574F]">
                    Meals Needed
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {MEAL_OPTIONS.map((meal) => (
                      <label
                        key={meal}
                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[#1A1A1A]"
                      >
                        <input
                          type="checkbox"
                          checked={input.mealsNeeded.includes(meal)}
                          onChange={() => toggleMeal(meal)}
                          className="accent-[#D9481C]"
                        />
                        {meal}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#5C574F]">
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
                      className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 text-xs"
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
                    <label className="mb-1 block text-[11px] text-[#5C574F]">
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
                      className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 text-xs"
                    >
                      <option value="Minimal">Minimal</option>
                      <option value="Standard">Standard</option>
                      <option value="Themed">Themed</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#5C574F]">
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
                      className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 text-xs"
                    >
                      <option value="None">None</option>
                      <option value="Photo Only">Photo Only</option>
                      <option value="Photo + Video">Photo + Video</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#5C574F]">
                      Volunteers / Staff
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
                      className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#5C574F]">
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
                      className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px]">
                    <input
                      type="checkbox"
                      checked={input.securityNeeded}
                      onChange={(e) =>
                        onChange({ ...input, securityNeeded: e.target.checked })
                      }
                      className="accent-[#D9481C]"
                    />
                    Security Needed
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px]">
                    <input
                      type="checkbox"
                      checked={input.parkingNeeded}
                      onChange={(e) =>
                        onChange({ ...input, parkingNeeded: e.target.checked })
                      }
                      className="accent-[#D9481C]"
                    />
                    Parking Needed
                  </label>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-[#5C574F]">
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
                    className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-[#5C574F]">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={input.notes}
                    onChange={(e) =>
                      onChange({ ...input, notes: e.target.value })
                    }
                    className="w-full rounded-[4px] border border-[#D8D1C3] bg-[#F6F3EC] px-2 py-1 text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-[4px] border border-[#D9481C] bg-[#FDF7F5] px-3 py-2 text-xs text-[#D9481C]">
              {errorMsg}
            </div>
          )}
        </div>

        <div className="border-t border-[#D8D1C3] px-4 py-3">
          <button
            type="submit"
            disabled={isBusy}
            className="w-full rounded-[4px] bg-[#D9481C] px-4 py-2 text-sm font-medium text-[#FBF9F4] hover:bg-[#B83B15] disabled:opacity-60"
          >
            {isBusy ? "Working..." : "Draft Run-Sheet"}
          </button>
        </div>
      </form>
    </div>
  );
}
