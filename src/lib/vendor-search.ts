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

function extractRealUrl(rawHref: string): string {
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

async function searchWithTavily(query: string): Promise<RawSearchHit[]> {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) return [];

  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(8000),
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
      signal: AbortSignal.timeout(8000),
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
    const url = extractRealUrl(linkMatches[i][1]);
    const title = decodeHtml(linkMatches[i][2]);
    const snippet = snippetMatches[i] ? decodeHtml(snippetMatches[i][1]) : "";
    if (isSafeHttpUrl(url) && title) {
      hits.push({ title, url, snippet });
    }
  }
  return hits;
}

async function runRealWebSearch(query: string): Promise<{
  hits: RawSearchHit[];
  provider: string;
}> {
  if (process.env.TAVILY_API_KEY?.trim()) {
    try {
      const tavilyHits = await searchWithTavily(query);
      if (tavilyHits.length > 0) {
        return { hits: tavilyHits, provider: "Tavily" };
      }
    } catch {
      // Fall back to DuckDuckGo if Tavily fails
    }
  }
  try {
    const ddgHits = await searchWithDuckDuckGo(query);
    return { hits: ddgHits, provider: "DuckDuckGo" };
  } catch {
    return { hits: [], provider: "None" };
  }
}

async function estimateAverageCost(params: {
  itemName: string;
  category: string;
  location: string;
  guests: number;
  currency: CurrencyCode;
}): Promise<number> {
  try {
    const { data } = await callGeminiJson<{ estimatedTotal: number }>({
      systemPrompt:
        "Return a realistic market average total cost (single integer) for this event item based on location and guest count. Return ONLY valid JSON: {\"estimatedTotal\": number}.",
      userPrompt: `Item: ${params.itemName} (${params.category}) for ${params.guests} guests in ${params.location}. Currency: ${params.currency}.`,
      temperature: 0.2,
    });
    const num = Math.round(Number(data.estimatedTotal) || 0);
    return num > 0 ? num : 5000;
  } catch {
    return 5000;
  }
}

export async function resolveVendorsForItems(params: {
  items: VendorIntakeItem[];
  location: string;
  guests: number;
  currency: CurrencyCode;
}): Promise<VendorCategoryResult[]> {
  const symbol = params.currency === "INR" ? "₹" : "$";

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

    const query = `${item.itemName} rental or service near ${params.location} price`;
    const { hits, provider } = await runRealWebSearch(query);

    if (hits.length === 0) {
      const avg = await estimateAverageCost({
        itemName: item.itemName,
        category: item.category,
        location: params.location,
        guests: params.guests,
        currency: params.currency,
      });
      return {
        itemId: item.id,
        itemName: item.itemName,
        category: item.category,
        mode: "web-search",
        estimatedAverage: avg,
        suggestions: [],
        searchNote: `Web search returned no listings near ${params.location}. Using editable market average estimate (${symbol}${avg.toLocaleString("en-IN")}).`,
      };
    }

    const systemPrompt = `You extract real vendor options from web search results ONLY.
STRICT RULES:
1. Pick 2 or 3 options ONLY from SEARCH_RESULTS. NEVER invent a vendor name or URL.
2. "sourceUrl" MUST match one of the exact "url" strings in SEARCH_RESULTS.
3. "priceRange": Extract a tight realistic price range ONLY if a price/rate appears in that result's title or snippet. If NO reliable price appears in that snippet, write: "price not found, please confirm with the vendor".
4. Also provide "estimatedAverage" (single integer in ${params.currency}) representing a realistic total average for ${params.guests} guests in ${params.location} if no confirmed price is listed, so the user has an editable baseline.
5. Set "isEstimate" to true if the price is approximate or unconfirmed.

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

    const userPrompt = `Item: ${item.itemName} (${item.category}) for ${params.guests} guests near ${params.location} (${params.currency}).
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

      const avg = Math.max(0, Math.round(Number(data.estimatedAverage) || 0));

      return {
        itemId: item.id,
        itemName: item.itemName,
        category: item.category,
        mode: "web-search",
        estimatedAverage: avg > 0 ? avg : undefined,
        suggestions: finalSuggestions,
        searchNote: `Sourced via ${provider} search for ${params.location}`,
      };
    } catch {
      const avg = await estimateAverageCost({
        itemName: item.itemName,
        category: item.category,
        location: params.location,
        guests: params.guests,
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
        searchNote: `Sourced via ${provider} search for ${params.location}`,
      };
    }
  };

  return Promise.all(params.items.map(resolveSingle));
}
