import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { lat?: number; lon?: number };
    const lat = Number(body?.lat);
    const lon = Number(body?.lon);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      return NextResponse.json(
        { error: "Invalid GPS coordinates." },
        { status: 400 }
      );
    }

    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(
        lat.toFixed(6)
      )}&lon=${encodeURIComponent(lon.toFixed(6))}&format=jsonv2&addressdetails=1`,
      {
        signal: AbortSignal.timeout(7000),
        headers: {
          "User-Agent": "EventwisePlanner/1.0 (https://eventwise-ai-xi.vercel.app)",
          "Accept-Language": "en",
        },
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: "Location lookup service was unavailable. Please enter your city manually." },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      display_name?: string;
      address?: Record<string, string | undefined>;
    };

    const addr = data.address || {};
    const city =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.municipality ||
      addr.state_district ||
      addr.state ||
      "";
    const area =
      addr.suburb ||
      addr.neighbourhood ||
      addr.city_district ||
      addr.quarter ||
      addr.county ||
      "";

    const formatted =
      city && area && city.toLowerCase() !== area.toLowerCase()
        ? `${city}, ${area}`
        : city || area || String(data.display_name || "").split(",").slice(0, 2).join(", ").trim();

    if (!formatted) {
      return NextResponse.json(
        { error: "Could not resolve city name. Please enter your location manually." },
        { status: 404 }
      );
    }

    return NextResponse.json({ location: formatted });
  } catch {
    return NextResponse.json(
      { error: "Location detection timed out. Please enter your city manually." },
      { status: 500 }
    );
  }
}
