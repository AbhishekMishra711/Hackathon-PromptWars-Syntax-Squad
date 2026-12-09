import { NextResponse } from "next/server";
import { runWorkhorseAgent } from "@/lib/agents";
import type {
  DevilsAdvocateOutput,
  EventInput,
  EventPlan,
  MastermindOutput,
  VendorCategoryResult,
} from "@/types/planner";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      input?: EventInput;
      mastermind?: MastermindOutput;
      vendorResults?: VendorCategoryResult[];
      revisionContext?: {
        previousPlan: EventPlan;
        critique: DevilsAdvocateOutput;
        version: number;
      };
    };

    if (!body?.input || !body?.mastermind) {
      return NextResponse.json(
        { error: "Missing input or mastermind payload." },
        { status: 400 }
      );
    }

    const result = await runWorkhorseAgent(
      body.input,
      body.mastermind,
      Array.isArray(body.vendorResults) ? body.vendorResults : [],
      body.revisionContext
    );
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Workhorse failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
