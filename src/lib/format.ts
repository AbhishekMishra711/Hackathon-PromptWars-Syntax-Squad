import type { CurrencyCode } from "@/types/planner";

/** Format an integer or decimal amount with its currency symbol. */
export function formatMoney(amount: number, currency: CurrencyCode): string {
  const symbol = currency === "INR" ? "₹" : "$";
  return `${symbol}${amount.toLocaleString("en-IN")}`;
}

/** Validate that a URL uses an explicit http or https scheme (blocks javascript:/data: URIs). */
export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
