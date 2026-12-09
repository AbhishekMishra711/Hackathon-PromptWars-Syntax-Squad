import { NextResponse } from "next/server";
import { runMastermindAgent } from "@/lib/agents";
import type { EventInput } from "@/types/planner";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { input?: EventInput };
    const input = body?.input;

    if (
      !input ||
      !input.eventType?.trim() ||
      !input.date?.trim() ||
      !input.location?.trim() ||
      !Number.isFinite(input.budget) ||
      input.budget <= 0 ||
      input.budget > 1_000_000_000 ||
      !Number.isFinite(input.guests) ||
      input.guests <= 0 ||
      input.guests > 1_000_000
    ) {
      return NextResponse.json(
        {
          error:
            "Please provide valid eventType, date, location, budget, and guests.",
        },
        { status: 400 }
      );
    }

    const result = await runMastermindAgent(input);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Mastermind failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
