import { NextResponse } from "next/server";
import { runDevilsAdvocateAgent } from "@/lib/agents";
import type { AuditIssue, EventInput, EventPlan } from "@/types/planner";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      input?: EventInput;
      plan?: EventPlan;
      round?: number;
      pythonIssues?: AuditIssue[];
    };

    if (!body?.input || !body?.plan) {
      return NextResponse.json(
        { error: "Missing input or plan payload." },
        { status: 400 }
      );
    }

    const round = typeof body.round === "number" ? body.round : 1;
    const result = await runDevilsAdvocateAgent(
      body.input,
      body.plan,
      round,
      body.pythonIssues
    );
    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Devil's Advocate failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
