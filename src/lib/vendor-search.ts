import { isSafeHttpUrl } from "@/lib/format";
import { callGeminiJson } from "@/lib/gemini";
import type {
  CurrencyCode,
  VendorCategoryResult,
  VendorIntakeItem,
  VendorSuggestion,
} from "@/types/planner";

interface RawSearchHit {
  title: string;
  url: string;
  snippet: string;
}

const BLOCKED_DOMAINS = [
  "photos.google.com",
  "accounts.google.com",
  "support.google.com",
  "play.google.com",
  "apps.apple.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "linkedin.com",
  "pinterest.",
  "youtube.com",
  "wikipedia.org",
  "quora.com",
  "reddit.com",
  "github.com",
  "amazon.",
  "flipkart.",
  "naukri.com",
  "indeed.",
  "glassdoor.",
];

const BLOCKED_URL_FRAGMENTS = [
  "/login",
  "/signin",
  "/sign-in",
  "/signup",
  "/register",
  "/auth",
  "accounts/login",
];

const BLOCKED_TITLE_RE =
  /\b(sign\s*in|log\s*in|login|google\s*photos|create\s*account|forgot\s*password|wikipedia)\b/i;

export function isRelevantVendorHit(hit: RawSearchHit): boolean {
  if (!isSafeHttpUrl(hit.url) || !hit.title.trim()) return false;
  const lowerUrl = hit.url.toLowerCase();
  if (BLOCKED_DOMAINS.some((d) => lowerUrl.includes(d))) return false;
  if (BLOCKED_URL_FRAGMENTS.some((f) => lowerUrl.includes(f))) return false;
  if (BLOCKED_TITLE_RE.test(hit.title)) return false;
  return true;
}

function extractCityParts(location: string): {
  city: string;
  locality: string;
} {
  const parts = String(location || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    city: parts[0] || location.trim(),
    locality: parts.slice(1).join(" "),
  };
}

function buildVendorQuery(itemName: string, location: string): string {
  const { city, locality } = extractCityParts(location);
  const geo = locality ? `"${city}" ${locality}` : `"${city}"`;
  const lower = itemName.toLowerCase();
  if (/cater|food|snack|meal|lunch|dinner|beverage/.test(lower)) {
    return `event caterers ${geo} price per plate packages`;
  }
  if (/photo|video|media|camera/.test(lower)) {
    return `event photographer videographer ${geo} packages pricing`;
  }
  if (/decor|stage|flower|atmosphere|theme/.test(lower)) {
    return `event stage decoration decorators ${geo} package cost`;
  }
  if (/sound|av|audio|mic|projector|livestream|lighting/.test(lower)) {
    return `sound system DJ projector AV rental events ${geo} price`;
  }
  if (/venue|hall|auditorium|banquet/.test(lower)) {
    return `banquet hall event venue ${geo} booking cost`;
  }
  if (/chair|table|furniture|tent|canopy|seating/.test(lower)) {
    return `event chairs tables tent rental ${geo} price`;
  }
  return `${itemName} event vendors services ${geo} price`;
}

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractDuckDuckGoUrl(rawHref: string): string {
  const cleanHref = rawHref.replace(/&amp;/g, "&").trim();
  if (cleanHref.includes("uddg=")) {
    const match = cleanHref.match(/[?&]uddg=([^&]+)/);
    if (match) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return cleanHref;
      }
    }
  }
  if (cleanHref.startsWith("//")) return `https:${cleanHref}`;
  return cleanHref;
}

function extractBingUrl(rawHref: string): string {
  const clean = rawHref.replace(/&amp;/g, "&").trim();
  try {
    const urlObj = new URL(clean);
    const u = urlObj.searchParams.get("u");
    if (u && u.startsWith("a1")) {
      const b64 = u.slice(2).replace(/-/g, "+").replace(/_/g, "/");
      const decoded = Buffer.from(b64, "base64").toString("utf8");
      if (isSafeHttpUrl(decoded)) return decoded;
    }
    return clean;
  } catch {
    return clean;
  }
}

async function searchWithTavily(
  query: string,
  cityHint?: string
): Promise<RawSearchHit[]> {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) return [];

  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(7000),
    body: JSON.stringify({
      api_key: apiKey,
      query,
      max_results: 10,
      search_depth: "basic",
    }),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    results?: Array<{ title?: string; url?: string; content?: string }>;
  };

  const cityLower = cityHint?.toLowerCase().trim() || "";
  const cleaned = (data.results || [])
    .map((r) => ({
      title: String(r.title || "").trim(),
      url: String(r.url || "").trim(),
      snippet: String(r.content || "").replace(/\s+/g, " ").trim().slice(0, 650),
    }))
    .filter(isRelevantVendorHit);

  if (cityLower) {
    cleaned.sort((a, b) => {
      const aMatch =
        a.title.toLowerCase().includes(cityLower) ||
        a.url.toLowerCase().includes(cityLower) ||
        a.snippet.toLowerCase().includes(cityLower);
      const bMatch =
        b.title.toLowerCase().includes(cityLower) ||
        b.url.toLowerCase().includes(cityLower) ||
        b.snippet.toLowerCase().includes(cityLower);
      return Number(bMatch) - Number(aMatch);
    });
  }

  return cleaned.slice(0, 7);
}

async function searchWithDuckDuckGo(query: string): Promise<RawSearchHit[]> {
  const res = await fetch(
    `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
    {
      signal: AbortSignal.timeout(6500),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "en-IN,en;q=0.9",
      },
    }
  );
  if (!res.ok) return [];
  const html = await res.text();

  const linkMatches = [
    ...html.matchAll(
      /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g
    ),
  ];
  const snippetMatches = [
    ...html.matchAll(
      /<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g
    ),
  ];

  const hits: RawSearchHit[] = [];
  for (let i = 0; i < Math.min(linkMatches.length, 10); i++) {
    const candidate: RawSearchHit = {
      url: extractDuckDuckGoUrl(linkMatches[i][1]),
      title: decodeHtml(linkMatches[i][2]),
      snippet: snippetMatches[i] ? decodeHtml(snippetMatches[i][1]) : "",
    };
    if (isRelevantVendorHit(candidate)) {
      hits.push(candidate);
      if (hits.length >= 6) break;
    }
  }
  return hits;
}

async function searchWithBing(query: string): Promise<RawSearchHit[]> {
  const res = await fetch(
    `https://www.bing.com/search?q=${encodeURIComponent(query)}`,
    {
      signal: AbortSignal.timeout(6500),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "en-IN,en;q=0.9",
      },
    }
  );
  if (!res.ok) return [];
  const html = await res.text();
  const algos = [
    ...html.matchAll(
      /<li class="b_algo"[\s\S]*?<h2><a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/h2>([\s\S]*?)<\/li>/g
    ),
  ];

  const hits: RawSearchHit[] = [];
  for (const m of algos.slice(0, 10)) {
    const candidate: RawSearchHit = {
      url: extractBingUrl(m[1]),
      title: decodeHtml(m[2]),
      snippet: decodeHtml(m[3]).slice(0, 240),
    };
    if (isRelevantVendorHit(candidate)) {
      hits.push(candidate);
      if (hits.length >= 6) break;
    }
  }
  return hits;
}

function getNominatimSearchTerms(itemName: string): string[] {
  const lower = itemName.toLowerCase();
  if (/cater|food|snack|meal|lunch|dinner|beverage/.test(lower)) {
    return ["catering", "restaurant"];
  }
  if (/photo|video|media|camera/.test(lower)) {
    return ["photo studio", "photography"];
  }
  if (/decor|stage|flower|atmosphere|theme/.test(lower)) {
    return ["florist", "event planner"];
  }
  if (/sound|av|audio|mic|projector|livestream|lighting/.test(lower)) {
    return ["sound electronics", "audio"];
  }
  if (/venue|hall|auditorium|banquet/.test(lower)) {
    return ["banquet hall", "convention"];
  }
  if (/chair|table|furniture|tent|canopy|seating/.test(lower)) {
    return ["furniture rental", "tent"];
  }
  const cleanTerm = itemName
    .replace(/&/g, " ")
    .replace(/services|rental|equipment/gi, "")
    .trim();
  return cleanTerm ? [cleanTerm] : ["event"];
}

async function searchWithNominatim(
  itemName: string,
  location: string
): Promise<RawSearchHit[]> {
  const headers = {
    "User-Agent": "EventwisePlanner/1.0 (https://eventwise-ai-xi.vercel.app)",
  };

  // Geocode city/locality first so results stay bounded around the event location.
  let viewboxParam = "";
  try {
    const geoRes = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location)}&format=jsonv2&limit=1`,
      { signal: AbortSignal.timeout(4500), headers }
    );
    if (geoRes.ok) {
      const geoRows = (await geoRes.json()) as Array<{ lat?: string; lon?: string }>;
      const lat = Number(geoRows[0]?.lat);
      const lon = Number(geoRows[0]?.lon);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        const delta = 0.08;
        viewboxParam = `&viewbox=${lon - delta},${lat + delta},${lon + delta},${lat - delta}&bounded=1`;
      }
    }
  } catch {
    // Fall back to location-suffixed query if geocoding fails
  }

  for (const term of getNominatimSearchTerms(itemName)) {
    const q = viewboxParam ? term : `${term} ${location}`;
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}${viewboxParam}&format=jsonv2&addressdetails=1&extratags=1&limit=5`,
      { signal: AbortSignal.timeout(5500), headers }
    );
    if (!res.ok) continue;
    const rows = (await res.json()) as Array<{
      display_name?: string;
      osm_type?: string;
      osm_id?: number;
      type?: string;
      extratags?: Record<string, string>;
    }>;

    const mapped = rows
      .filter((r) => r.display_name)
      .slice(0, 4)
      .map((r) => {
        const nameParts = String(r.display_name).split(",");
        const shortName = nameParts[0]?.trim() || String(r.display_name);
        const area = nameParts.slice(1, 3).join(",").trim();
        const rawSite =
          r.extratags?.website || r.extratags?.["contact:website"] || "";
        const fallbackUrl =
          r.osm_type && r.osm_id
            ? `https://www.openstreetmap.org/${r.osm_type}/${r.osm_id}`
            : "https://www.openstreetmap.org";
        const url = isSafeHttpUrl(rawSite) ? rawSite : fallbackUrl;
        return {
          title: shortName,
          url,
          snippet: area
            ? `Local listing (${r.type || "business"}) in ${area}`
            : String(r.display_name),
        };
      })
      .filter(isRelevantVendorHit);

    if (mapped.length > 0) return mapped;
  }

  return [];
}

async function runRealWebSearch(
  itemName: string,
  location: string
): Promise<{
  hits: RawSearchHit[];
  provider: string;
}> {
  const { city, locality } = extractCityParts(location);
  const query = buildVendorQuery(itemName, location);

  if (process.env.TAVILY_API_KEY?.trim()) {
    try {
      let tavilyHits = await searchWithTavily(query, city);
      if (tavilyHits.length < 2 && locality) {
        const broaderHits = await searchWithTavily(
          buildVendorQuery(itemName, city),
          city
        );
        const seen = new Set(tavilyHits.map((h) => h.url));
        tavilyHits = [
          ...tavilyHits,
          ...broaderHits.filter((h) => !seen.has(h.url)),
        ].slice(0, 7);
      }
      if (tavilyHits.length > 0) {
        return { hits: tavilyHits, provider: "Tavily" };
      }
    } catch {
      // Fall through to keyless search
    }
  }

  const [ddgRes, bingRes] = await Promise.allSettled([
    searchWithDuckDuckGo(query),
    searchWithBing(query),
  ]);

  if (ddgRes.status === "fulfilled" && ddgRes.value.length > 0) {
    return { hits: ddgRes.value, provider: "DuckDuckGo" };
  }
  if (bingRes.status === "fulfilled" && bingRes.value.length > 0) {
    return { hits: bingRes.value, provider: "Bing" };
  }

  try {
    const osmHits = await searchWithNominatim(itemName, location);
    if (osmHits.length > 0) {
      return { hits: osmHits, provider: "OpenStreetMap" };
    }
  } catch {
    // Ignore
  }

  return { hits: [], provider: "None" };
}

export function getCategoryBudgetBand(
  itemName: string,
  category: string,
  totalBudget: number,
  reason = ""
): {
  defaultAmount: number;
  maxCap: number;
  label: string;
} {
  const combined = `${itemName} ${category} ${reason}`.toLowerCase();
  let defaultShare = 0.09;
  let maxShare = 0.16;
  let label = "event service";

  if (/cater|food|snack|meal|lunch|dinner|beverage/.test(combined)) {
    defaultShare = 0.44;
    maxShare = 0.58;
    label = "catering";
  } else if (/venue|hall|auditorium|banquet/.test(combined)) {
    defaultShare = 0.24;
    maxShare = 0.36;
    label = "venue";
  } else if (/decor|stage|flower|atmosphere|theme/.test(combined)) {
    if (/minimal|simple|basic/.test(combined)) {
      defaultShare = 0.06;
      maxShare = 0.1;
      label = "minimal decor";
    } else if (/themed|grand|luxury/.test(combined)) {
      defaultShare = 0.15;
      maxShare = 0.24;
      label = "themed decor";
    } else {
      defaultShare = 0.1;
      maxShare = 0.16;
      label = "standard decor";
    }
  } else if (/photo|video|media|camera|drone/.test(combined)) {
    if (/photo\s*only/.test(combined)) {
      defaultShare = 0.08;
      maxShare = 0.14;
    } else {
      defaultShare = 0.13;
      maxShare = 0.2;
    }
    label = "photography & media";
  } else if (/sound|av|audio|mic|projector|livestream|lighting|led/.test(combined)) {
    if (/basic|mic/.test(combined)) {
      defaultShare = 0.08;
      maxShare = 0.14;
    } else {
      defaultShare = 0.14;
      maxShare = 0.22;
    }
    label = "AV & sound";
  } else if (/chair|table|furniture|tent|canopy|seating/.test(combined)) {
    defaultShare = 0.1;
    maxShare = 0.16;
    label = "seating & furniture";
  } else if (/security|guard|parking|staff|volunteer|clean/.test(combined)) {
    defaultShare = 0.06;
    maxShare = 0.12;
    label = "logistics & staffing";
  }

  return {
    defaultAmount: Math.max(500, Math.round(totalBudget * defaultShare)),
    maxCap: Math.max(1500, Math.round(totalBudget * maxShare)),
    label,
  };
}

async function estimateAverageCost(params: {
  itemName: string;
  category: string;
  reason?: string;
  location: string;
  guests: number;
  totalBudget: number;
  currency: CurrencyCode;
}): Promise<number> {
  const band = getCategoryBudgetBand(
    params.itemName,
    params.category,
    params.totalBudget,
    params.reason
  );
  try {
    const { data } = await callGeminiJson<{ estimatedTotal: number }>({
      systemPrompt: `Estimate a realistic city average cost (single integer in ${params.currency}) for ${band.label} ("${params.itemName}") in ${params.location} for ${params.guests} guests.
This is ONLY ONE category inside a total event budget of ${params.currency} ${params.totalBudget}, so keep it proportional to ${params.itemName} (~${params.currency} ${band.defaultAmount} typical, NEVER exceeding ${params.currency} ${band.maxCap}).
Return ONLY valid JSON: {"estimatedTotal": number}.`,
      userPrompt: `Resource: ${params.itemName} (${params.category}) | Notes: ${params.reason || "Standard"} | City: ${params.location} | Guests: ${params.guests} | Total Budget: ${params.currency} ${params.totalBudget}.`,
      temperature: 0.2,
    });
    const num = Math.round(Number(data.estimatedTotal) || 0);
    if (num > 0) {
      return Math.min(num, band.maxCap);
    }
  } catch {
    // Fallback proportional calculation
  }
  return band.defaultAmount;
}

export async function resolveVendorsForItems(params: {
  items: VendorIntakeItem[];
  location: string;
  guests: number;
  totalBudget?: number;
  currency: CurrencyCode;
}): Promise<VendorCategoryResult[]> {
  const symbol = params.currency === "INR" ? "₹" : "$";
  const budgetCap = Math.max(5000, Number(params.totalBudget) || 50000);

  const resolveSingle = async (
    item: VendorIntakeItem
  ): Promise<VendorCategoryResult> => {
    if (item.hasOwnVendor && item.ownVendorName.trim()) {
      const rawPrice = item.ownVendorPrice;
      const hasExplicitPrice =
        rawPrice !== "" &&
        rawPrice !== null &&
        rawPrice !== undefined &&
        Number.isFinite(Number(rawPrice)) &&
        Number(rawPrice) >= 0;
      const priceNum = hasExplicitPrice ? Math.round(Number(rawPrice)) : 0;

      return {
        itemId: item.id,
        itemName: item.itemName,
        category: item.category,
        mode: "user-vendor",
        estimatedAverage: hasExplicitPrice ? priceNum : undefined,
        suggestions: [
          {
            vendorName: item.ownVendorName.trim(),
            sourceUrl: "",
            sourceTitle: "Provided by organizer",
            priceRange: hasExplicitPrice
              ? priceNum === 0
                ? `${symbol}0 (in-house / no extra cost)`
                : `${symbol}${priceNum.toLocaleString("en-IN")} (confirmed quote)`
              : "price not entered, please confirm with the vendor",
            isEstimate: !hasExplicitPrice,
            isUserProvided: true,
          },
        ],
      };
    }

    const { hits, provider } = await runRealWebSearch(
      item.itemName,
      params.location
    );

    const band = getCategoryBudgetBand(
      item.itemName,
      item.category,
      budgetCap,
      item.reason
    );

    if (hits.length === 0) {
      const avg = await estimateAverageCost({
        itemName: item.itemName,
        category: item.category,
        reason: item.reason,
        location: params.location,
        guests: params.guests,
        totalBudget: budgetCap,
        currency: params.currency,
      });
      return {
        itemId: item.id,
        itemName: item.itemName,
        category: item.category,
        mode: "web-search",
        estimatedAverage: avg,
        suggestions: [],
        searchNote: `Could not find verified ${item.itemName} listings near ${params.location}. Average estimate for ${params.location}: ${symbol}${avg.toLocaleString("en-IN")}.`,
      };
    }

    const systemPrompt = `You extract ONLY genuine local event vendor options from search results.
STRICT RULES:
1. GEOGRAPHY & RELEVANCE: The event is in "${params.location}". Pick 2 or 3 options ONLY from SEARCH_RESULTS that serve "${params.location}" and are relevant to "${item.itemName}" (${item.category}). REJECT any result belonging to a clearly different city (e.g., Bengaluru/HSR/Delhi when the event is in Pune), job postings, login pages, Google Photos, or off-topic pages.
2. "sourceUrl" MUST match one of the exact "url" strings in SEARCH_RESULTS. If a snippet lists a specific local vendor name with rates in "${params.location}", you may use that vendor name alongside the source's exact "url".
3. "priceRange": Extract a tight realistic price range ONLY if a price/rate appears in that result's title or snippet. If NO price appears in that snippet, write: "price not found, please confirm with the vendor".
4. ACCURATE PROPORTIONAL "estimatedAverage": Provide a single realistic positive integer in ${params.currency} specifically for "${item.itemName}" (${band.label}) for ${params.guests} guests in ${params.location}. This item is ONLY ONE part of a ${params.currency} ${budgetCap} total event budget (typical share ~${params.currency} ${band.defaultAmount}, hard ceiling ${params.currency} ${band.maxCap}). For minimal decor or photography, keep it realistic for this budget — NEVER quote luxury/full-wedding rates!
5. Set "isEstimate" to true if the price is per-plate/unconfirmed or approximate.

Return ONLY valid JSON:
{
  "estimatedAverage": number,
  "suggestions": [
    {
      "vendorName": "string",
      "sourceUrl": "string",
      "sourceTitle": "string",
      "priceRange": "string",
      "isEstimate": boolean
    }
  ]
}`;

    const userPrompt = `Item: ${item.itemName} (${item.category}) for ${params.guests} guests near ${params.location} (Total budget: ${params.currency} ${budgetCap}).
SEARCH_RESULTS (${provider}):
${hits
  .map(
    (h, idx) =>
      `[${idx + 1}] Title: ${h.title}\nURL: ${h.url}\nSnippet: ${h.snippet || "(no snippet)"}`
  )
  .join("\n\n")}`;

    try {
      const { data } = await callGeminiJson<{
        estimatedAverage?: number;
        suggestions: Array<{
          vendorName: string;
          sourceUrl: string;
          sourceTitle: string;
          priceRange: string;
          isEstimate: boolean;
        }>;
      }>({
        systemPrompt,
        userPrompt,
        temperature: 0.1,
      });

      const allowedUrls = new Set(hits.map((h) => h.url));
      const cleanSuggestions: VendorSuggestion[] = (data.suggestions || [])
        .filter(
          (s) =>
            s &&
            s.vendorName &&
            allowedUrls.has(s.sourceUrl) &&
            isRelevantVendorHit({
              title: s.vendorName,
              url: s.sourceUrl,
              snippet: "",
            })
        )
        .slice(0, 3)
        .map((s) => ({
          vendorName: s.vendorName.trim(),
          sourceUrl: s.sourceUrl,
          sourceTitle: s.sourceTitle || s.vendorName,
          priceRange:
            s.priceRange?.trim() ||
            "price not found, please confirm with the vendor",
          isEstimate: Boolean(s.isEstimate),
          isUserProvided: false,
        }));

      const rawAvg = Math.max(0, Math.round(Number(data.estimatedAverage) || 0));
      const estimatedAvg =
        rawAvg > 0
          ? Math.min(rawAvg, band.maxCap)
          : await estimateAverageCost({
              itemName: item.itemName,
              category: item.category,
              reason: item.reason,
              location: params.location,
              guests: params.guests,
              totalBudget: budgetCap,
              currency: params.currency,
            });

      return {
        itemId: item.id,
        itemName: item.itemName,
        category: item.category,
        mode: "web-search",
        estimatedAverage: estimatedAvg,
        suggestions: cleanSuggestions,
        searchNote:
          cleanSuggestions.length > 0
            ? `Sourced via ${provider} for ${params.location}`
            : `Could not find verified ${item.itemName} listings near ${params.location}. Average estimate for ${params.location}: ${symbol}${estimatedAvg.toLocaleString("en-IN")}.`,
      };
    } catch {
      const avg = await estimateAverageCost({
        itemName: item.itemName,
        category: item.category,
        reason: item.reason,
        location: params.location,
        guests: params.guests,
        totalBudget: budgetCap,
        currency: params.currency,
      });
      return {
        itemId: item.id,
        itemName: item.itemName,
        category: item.category,
        mode: "web-search",
        estimatedAverage: avg,
        suggestions: [],
        searchNote: `Could not find verified ${item.itemName} listings near ${params.location}. Average estimate for ${params.location}: ${symbol}${avg.toLocaleString("en-IN")}.`,
      };
    }
  };

  return Promise.all(params.items.map(resolveSingle));
}
