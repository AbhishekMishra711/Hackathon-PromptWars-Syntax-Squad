import type { CurrencyCode, EventInput } from "@/types/planner";

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, "0");
}

export function getTodayIsoLocal(now = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function getFutureIsoDate(daysAhead: number, now = new Date()): string {
  const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead);
  return getTodayIsoLocal(dt);
}

export function getYesterdayIsoUtc(now = new Date()): string {
  const dt = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1)
  );
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function isValidIsoDateString(dateStr: string): boolean {
  const match = String(dateStr || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export interface EventValidationResult {
  valid: boolean;
  fieldErrors: Partial<
    Record<"eventType" | "date" | "location" | "budget" | "guests" | "feasibility", string>
  >;
  errorSummary: string | null;
  minimumRecommendedBudget?: number;
}

export function computeMinimumRealisticBudget(
  input: Pick<EventInput, "guests" | "currency" | "foodType" | "mealsNeeded" | "venueBooked">
): {
  minTotal: number;
  perGuestFloor: number;
  reasonHint: string;
} {
  const guests = Math.max(1, Math.round(Number(input.guests) || 1));
  const currency: CurrencyCode = input.currency === "USD" ? "USD" : "INR";
  const baseTotalFloor = currency === "INR" ? 1500 : 30;

  const meals = Array.isArray(input.mealsNeeded) ? input.mealsNeeded : [];
  const hasFood = input.foodType !== "None" && meals.length > 0;
  const hasMainMeal =
    meals.includes("Lunch") || meals.includes("Dinner") || meals.length >= 2;

  let perGuestFloor = 0;
  let reasonHint = "basic venue, AV, and logistics";

  if (hasFood) {
    if (hasMainMeal) {
      perGuestFloor = currency === "INR" ? 180 : 6;
      reasonHint = `meals (${meals.join(", ")}) and core logistics`;
    } else {
      perGuestFloor = currency === "INR" ? 90 : 3;
      reasonHint = `light refreshments (${meals.join(", ")}) and setup`;
    }
  } else if (guests >= 20) {
    perGuestFloor = currency === "INR" ? 40 : 1.5;
    reasonHint = input.venueBooked
      ? "basic seating, AV, and event operations"
      : "venue space, seating, and basic operations";
  }

  const minTotal = Math.max(baseTotalFloor, Math.round(guests * perGuestFloor));
  return { minTotal, perGuestFloor, reasonHint };
}

export function validateEventInput(
  raw: Partial<EventInput> | undefined | null,
  options?: { allowTimezoneGraceDay?: boolean; todayIso?: string }
): EventValidationResult {
  const fieldErrors: EventValidationResult["fieldErrors"] = {};
  if (!raw) {
    return {
      valid: false,
      fieldErrors: { feasibility: "Missing event details." },
      errorSummary: "Please enter event details before continuing.",
    };
  }

  if (!String(raw.eventType || "").trim()) {
    fieldErrors.eventType = "Enter the type of event.";
  }

  const dateStr = String(raw.date || "").trim();
  const minDate = options?.todayIso
    ? options.todayIso
    : options?.allowTimezoneGraceDay
      ? getYesterdayIsoUtc()
      : getTodayIsoLocal();

  if (!dateStr) {
    fieldErrors.date = "Select an event date.";
  } else if (!isValidIsoDateString(dateStr)) {
    fieldErrors.date = "Enter a valid date (YYYY-MM-DD).";
  } else if (dateStr < minDate) {
    fieldErrors.date = "Past dates cannot be booked. Choose today or a future date.";
  }

  if (!String(raw.location || "").trim()) {
    fieldErrors.location = "Enter a city and venue or area, or use Detect Location.";
  }

  const guests = Number(raw.guests);
  if (!Number.isFinite(guests) || guests < 1 || guests > 100_000) {
    fieldErrors.guests = "Guest count must be between 1 and 100,000.";
  }

  const budget = Number(raw.budget);
  if (!Number.isFinite(budget) || budget <= 0 || budget > 1_000_000_000) {
    fieldErrors.budget = "Budget must be greater than zero.";
  }

  // Realistic minimum feasibility guard (e.g., refuse INR 100 for 100 guests)
  let minimumRecommendedBudget: number | undefined;
  if (!fieldErrors.budget && !fieldErrors.guests) {
    const currency: CurrencyCode = raw.currency === "USD" ? "USD" : "INR";
    const symbol = currency === "INR" ? "₹" : "$";
    const { minTotal, perGuestFloor, reasonHint } = computeMinimumRealisticBudget({
      guests,
      currency,
      foodType: raw.foodType ?? "Veg",
      mealsNeeded: Array.isArray(raw.mealsNeeded) ? raw.mealsNeeded : [],
      venueBooked: Boolean(raw.venueBooked),
    });
    minimumRecommendedBudget = minTotal;

    if (budget < minTotal) {
      const actualPerGuest = Math.max(0, Math.round(budget / Math.max(1, guests)));
      const msg =
        `Not feasible: ${symbol}${budget.toLocaleString("en-IN")} for ${guests} guests is only ${symbol}${actualPerGuest}/guest. ` +
        `Covering ${reasonHint} realistically requires at least ${symbol}${minTotal.toLocaleString("en-IN")}` +
        (perGuestFloor > 0 ? ` (~${symbol}${perGuestFloor}/guest)` : "") +
        `. Please raise the budget, lower the guest count, or remove meals.`;
      fieldErrors.budget = `Minimum realistic budget is ${symbol}${minTotal.toLocaleString("en-IN")}.`;
      fieldErrors.feasibility = msg;
    }
  }

  const firstError =
    fieldErrors.feasibility ||
    fieldErrors.date ||
    fieldErrors.eventType ||
    fieldErrors.location ||
    fieldErrors.budget ||
    fieldErrors.guests ||
    null;

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    errorSummary: firstError,
    minimumRecommendedBudget,
  };
}
