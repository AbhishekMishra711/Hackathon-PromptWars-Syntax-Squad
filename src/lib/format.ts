import type { AgentName, CurrencyCode } from "@/types/planner";

/** Map internal agent identifiers to plain, friendly labels for the UI. */
export function friendlyAssistantInfo(agent: AgentName): {
  label: string;
  role: string;
} {
  switch (agent) {
    case "Mastermind":
      return { label: "Event Planner", role: "Analyzing requirements" };
    case "Workhorse":
      return { label: "Schedule & Budget Builder", role: "Creating draft" };
    case "Devil's Advocate":
      return { label: "Quality Checker", role: "Checking math & timing" };
    default:
      return { label: "Eventwise", role: "Update" };
  }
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
