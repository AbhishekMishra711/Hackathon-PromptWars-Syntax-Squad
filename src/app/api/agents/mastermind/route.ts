import { NextResponse } from "next/server";
import { runMastermindAgent } from "@/lib/agents";
import { validateEventInput } from "@/lib/validation";
import type { EventInput } from "@/types/planner";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { input?: EventInput };
    const input = body?.input;
    const validation = validateEventInput(input, { allowTimezoneGraceDay: true });

    if (!validation.valid || !input) {
      return NextResponse.json(
        {
          error:
            validation.errorSummary ||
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
