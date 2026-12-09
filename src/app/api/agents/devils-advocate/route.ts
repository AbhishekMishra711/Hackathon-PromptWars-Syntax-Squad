import { NextResponse } from "next/server";
import { runDevilsAdvocateAgent } from "@/lib/agents";
import type { EventInput, EventPlan, MastermindOutput } from "@/types/planner";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      input?: EventInput;
      mastermind?: MastermindOutput;
      plan?: EventPlan;
      round?: number;
    };

    if (!body?.input || !body?.mastermind || !body?.plan) {
      return NextResponse.json(
        { error: "Missing input, mastermind, or plan payload." },
        { status: 400 }
      );
    }

    const round = typeof body.round === "number" ? body.round : 1;
    const result = await runDevilsAdvocateAgent(
      body.input,
      body.mastermind,
      body.plan,
      round
    );
    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Devil's Advocate failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
