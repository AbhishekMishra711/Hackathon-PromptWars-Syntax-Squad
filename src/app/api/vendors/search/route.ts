import { NextResponse } from "next/server";
import { resolveVendorsForItems } from "@/lib/vendor-search";
import type { CurrencyCode, VendorIntakeItem } from "@/types/planner";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      items?: VendorIntakeItem[];
      location?: string;
      guests?: number;
      budget?: number;
      currency?: CurrencyCode;
    };

    if (!Array.isArray(body?.items) || !body?.location?.trim()) {
      return NextResponse.json(
        { error: "Please provide rental items and event location." },
        { status: 400 }
      );
    }

    const results = await resolveVendorsForItems({
      items: body.items,
      location: body.location.trim(),
      guests: Number(body.guests) || 50,
      totalBudget: Number(body.budget) || 50000,
      currency: body.currency === "USD" ? "USD" : "INR",
    });

    return NextResponse.json({ results });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Vendor search failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
