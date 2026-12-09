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

async function searchWithTavily(query: string): Promise<RawSearchHit[]> {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) return [];

  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(7000),
    body: JSON.stringify({
      api_key: apiKey,
      query,
      max_results: 6,
      search_depth: "basic",
    }),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    results?: Array<{ title?: string; url?: string; content?: string }>;
  };
  return (data.results || [])
    .filter((r) => r.url && r.title && isSafeHttpUrl(String(r.url)))
    .map((r) => ({
      title: String(r.title).trim(),
      url: String(r.url).trim(),
      snippet: String(r.content || "").trim(),
    }));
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
  for (let i = 0; i < Math.min(linkMatches.length, 6); i++) {
    const url = extractDuckDuckGoUrl(linkMatches[i][1]);
    const title = decodeHtml(linkMatches[i][2]);
    const snippet = snippetMatches[i] ? decodeHtml(snippetMatches[i][1]) : "";
    if (isSafeHttpUrl(url) && title) {
      hits.push({ title, url, snippet });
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
  for (const m of algos.slice(0, 6)) {
    const url = extractBingUrl(m[1]);
    const title = decodeHtml(m[2]);
    const snippet = decodeHtml(m[3]).slice(0, 240);
    if (isSafeHttpUrl(url) && title) {
      hits.push({ title, url, snippet });
    }
  }
  return hits;
}

async function searchWithNominatim(
  itemName: string,
  location: string
): Promise<RawSearchHit[]> {
  const cleanTerm = itemName
    .replace(/&/g, " ")
    .replace(/services|rental|equipment/gi, "")
    .trim();
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${cleanTerm} ${location}`)}&format=jsonv2&addressdetails=1&extratags=1&limit=5`,
    {
      signal: AbortSignal.timeout(6500),
      headers: {
        "User-Agent": "EventwisePlanner/1.0 (https://eventwise-ai-xi.vercel.app)",
      },
    }
  );
  if (!res.ok) return [];
  const rows = (await res.json()) as Array<{
    display_name?: string;
    osm_type?: string;
    osm_id?: number;
    type?: string;
    extratags?: Record<string, string>;
  }>;

  return rows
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
    });
}

async function runRealWebSearch(
  itemName: string,
  location: string
): Promise<{
  hits: RawSearchHit[];
  provider: string;
}> {
  const query = `${itemName} services in ${location} pricing`;

  if (process.env.TAVILY_API_KEY?.trim()) {
    try {
      const tavilyHits = await searchWithTavily(query);
      if (tavilyHits.length > 0) {
        return { hits: tavilyHits, provider: "Tavily" };
      }
    } catch {
      // Fall through to keyless search
    }
  }

  // Run DuckDuckGo and Bing in parallel so at least one succeeds on cloud IPs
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

  // OpenStreetMap Nominatim local business fallback (always works from Vercel/AWS)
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

async function estimateAverageCost(params: {
  itemName: string;
  category: string;
  location: string;
  guests: number;
  totalBudget: number;
  currency: CurrencyCode;
}): Promise<number> {
  const safeCap = Math.max(1000, Math.round(params.totalBudget * 0.65));
  try {
    const { data } = await callGeminiJson<{ estimatedTotal: number }>({
      systemPrompt: `Return a realistic market average total cost (single integer in ${params.currency}) for this event item scaled sensibly to a total event budget of ${params.currency} ${params.totalBudget} for ${params.guests} guests. Do NOT exceed ${safeCap}. Return ONLY valid JSON: {"estimatedTotal": number}.`,
      userPrompt: `Item: ${params.itemName} (${params.category}) for ${params.guests} guests in ${params.location}. Total event budget: ${params.currency} ${params.totalBudget}.`,
      temperature: 0.2,
    });
    const num = Math.round(Number(data.estimatedTotal) || 0);
    if (num > 0) {
      return Math.min(num, safeCap);
    }
  } catch {
    // Fallback proportional calculation
  }
  return Math.max(1000, Math.round(params.totalBudget * 0.18));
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
      const priceNum = Number(item.ownVendorPrice) || 0;
      return {
        itemId: item.id,
        itemName: item.itemName,
        category: item.category,
        mode: "user-vendor",
        estimatedAverage: priceNum > 0 ? priceNum : undefined,
        suggestions: [
          {
            vendorName: item.ownVendorName.trim(),
            sourceUrl: "",
            sourceTitle: "Provided by organizer",
            priceRange:
              priceNum > 0
                ? `${symbol}${priceNum.toLocaleString("en-IN")} (confirmed quote)`
                : "price not found, please confirm with the vendor",
            isEstimate: false,
            isUserProvided: true,
          },
        ],
      };
    }

    const { hits, provider } = await runRealWebSearch(
      item.itemName,
      params.location
    );

    if (hits.length === 0) {
      const avg = await estimateAverageCost({
        itemName: item.itemName,
        category: item.category,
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
        searchNote: `No listings returned near ${params.location}. Editable average estimate: ${symbol}${avg.toLocaleString("en-IN")}.`,
      };
    }

    const systemPrompt = `You extract real vendor options from search results ONLY.
STRICT RULES:
1. Pick 2 or 3 options ONLY from SEARCH_RESULTS. NEVER invent a vendor name or URL.
2. "sourceUrl" MUST match one of the exact "url" strings in SEARCH_RESULTS.
3. "priceRange": Extract a tight realistic price range ONLY if a price/rate appears in that result's title or snippet. If NO price appears in that snippet, write: "price not found, please confirm with the vendor".
4. Also provide "estimatedAverage" (single integer in ${params.currency}) scaled sensibly to a total event budget of ${params.currency} ${budgetCap} for ${params.guests} guests in ${params.location}.
5. Set "isEstimate" to true if the price is unconfirmed or approximate.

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
            isSafeHttpUrl(s.sourceUrl)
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

      const finalSuggestions: VendorSuggestion[] =
        cleanSuggestions.length > 0
          ? cleanSuggestions
          : hits.slice(0, 2).map((h) => ({
              vendorName: h.title.split("|")[0].split("-")[0].trim() || h.title,
              sourceUrl: h.url,
              sourceTitle: h.title,
              priceRange: "price not found, please confirm with the vendor",
              isEstimate: true,
              isUserProvided: false,
            }));

      const rawAvg = Math.max(0, Math.round(Number(data.estimatedAverage) || 0));
      const cappedAvg =
        rawAvg > 0 ? Math.min(rawAvg, Math.round(budgetCap * 0.7)) : undefined;

      return {
        itemId: item.id,
        itemName: item.itemName,
        category: item.category,
        mode: "web-search",
        estimatedAverage: cappedAvg,
        suggestions: finalSuggestions,
        searchNote: `Sourced via ${provider} for ${params.location}`,
      };
    } catch {
      const avg = await estimateAverageCost({
        itemName: item.itemName,
        category: item.category,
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
        suggestions: hits.slice(0, 2).map((h) => ({
          vendorName: h.title.split("|")[0].split("-")[0].trim() || h.title,
          sourceUrl: h.url,
          sourceTitle: h.title,
          priceRange: "price not found, please confirm with the vendor",
          isEstimate: true,
          isUserProvided: false,
        })),
        searchNote: `Sourced via ${provider} for ${params.location}`,
      };
    }
  };

  return Promise.all(params.items.map(resolveSingle));
}
