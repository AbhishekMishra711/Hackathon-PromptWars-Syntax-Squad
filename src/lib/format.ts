import type { AgentName, CurrencyCode } from "@/types/planner";

/** Map internal agent identifiers to clean, intuitive one-word names. */
export function friendlyAssistantInfo(agent: AgentName): {
  label: string;
  role: string;
} {
  switch (agent) {
    case "Mastermind":
      return { label: "Planner", role: "Scoping" };
    case "Workhorse":
      return { label: "Builder", role: "Drafting" };
    case "Devil's Advocate":
      return { label: "Reviewer", role: "Checking" };
    default:
      return { label: "Eventwise", role: "System" };
  }
}

/** Replace internal codenames inside stored or generated messages with clean labels. */
export function sanitizeAgentText(text: string): string {
  return text
    .replace(/\bMastermind\b/gi, "Planner")
    .replace(/\bWorkhorse\b/gi, "Builder")
    .replace(/\bDevil['’]s Advocate\b/gi, "Reviewer")
    .replace(/\bRound\s+(\d+)/gi, "Pass $1")
    .replace(/\bcontingency buffer\b/gi, "safety buffer");
}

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
