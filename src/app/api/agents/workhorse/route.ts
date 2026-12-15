import { NextResponse } from "next/server";
import { runWorkhorseAgent } from "@/lib/agents";
import { validateEventInput } from "@/lib/validation";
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
      userAdjustment?: {
        instruction: string;
        previousPlan: EventPlan;
        version: number;
      };
    };

    const hasAdjustment = Boolean(
      body?.userAdjustment?.instruction?.trim() &&
        body?.userAdjustment?.previousPlan
    );

    if (!body?.input || (!body?.mastermind && !hasAdjustment)) {
      return NextResponse.json(
        { error: "Missing input or mastermind payload." },
        { status: 400 }
      );
    }

    const validation = validateEventInput(body.input, {
      allowTimezoneGraceDay: true,
    });
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.errorSummary || "Invalid event parameters." },
        { status: 400 }
      );
    }

    const result = await runWorkhorseAgent(
      body.input,
      body.mastermind ?? null,
      Array.isArray(body.vendorResults) ? body.vendorResults : [],
      body.revisionContext,
      hasAdjustment ? body.userAdjustment : undefined
    );
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Workhorse failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
