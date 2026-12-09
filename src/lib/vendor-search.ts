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
    .filter((r) => r.url && r.title)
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
    if (url.startsWith("http") && title) {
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
    const tavilyHits = await searchWithTavily(query);
    if (tavilyHits.length > 0) {
      return { hits: tavilyHits, provider: "Tavily" };
    }
  }
  const ddgHits = await searchWithDuckDuckGo(query);
  return { hits: ddgHits, provider: "DuckDuckGo" };
}

export async function resolveVendorsForItems(params: {
  items: VendorIntakeItem[];
  location: string;
  guests: number;
  currency: CurrencyCode;
}): Promise<VendorCategoryResult[]> {
  const results: VendorCategoryResult[] = [];

  for (const item of params.items) {
    if (item.hasOwnVendor && item.ownVendorName.trim()) {
      const priceNum = Number(item.ownVendorPrice) || 0;
      const symbol = params.currency === "INR" ? "₹" : "$";
      results.push({
        itemId: item.id,
        itemName: item.itemName,
        category: item.category,
        mode: "user-vendor",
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
      });
      continue;
    }

    // Real web search near event location
    const query = `${item.itemName} rental or service near ${params.location} price`;
    const { hits, provider } = await runRealWebSearch(query);

    if (hits.length === 0) {
      results.push({
        itemId: item.id,
        itemName: item.itemName,
        category: item.category,
        mode: "web-search",
        suggestions: [],
        searchNote: `No web results returned for "${item.itemName}" near ${params.location}. Confirm local quotes manually.`,
      });
      continue;
    }

    const systemPrompt = `You extract real vendor options from web search results ONLY.
STRICT RULES:
1. Pick 2 or 3 options ONLY from the provided SEARCH_RESULTS list. NEVER invent a vendor name or URL.
2. "sourceUrl" MUST match one of the exact "url" strings in SEARCH_RESULTS.
3. "priceRange": Copy or tighten ONLY a price/rate actually mentioned in that result's title or snippet (include unit like "per plate" or "per day" if stated). If NO reliable price appears in that result's title/snippet, you MUST write exactly: "price not found, please confirm with the vendor". NEVER invent or guess a price!
4. Set "isEstimate" to true ONLY if the snippet gives an approximate/starting rate that needs confirming for ${params.guests} guests; otherwise false.

Return ONLY valid JSON:
{
  "suggestions": [
    {
      "vendorName": "string",
      "sourceUrl": "string (exact url from SEARCH_RESULTS)",
      "sourceTitle": "string",
      "priceRange": "string",
      "isEstimate": boolean
    }
  ]
}`;

    const userPrompt = `Item needed: ${item.itemName} (${item.category}) for ${params.guests} guests near ${params.location} (${params.currency}).
SEARCH_RESULTS (${provider}):
${hits
  .map(
    (h, idx) =>
      `[${idx + 1}] Title: ${h.title}\nURL: ${h.url}\nSnippet: ${h.snippet || "(no snippet)"}`
  )
  .join("\n\n")}`;

    try {
      const { data } = await callGeminiJson<{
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
        .filter((s) => s && s.vendorName && allowedUrls.has(s.sourceUrl))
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

      // If LLM dropped URLs or returned empty, ground directly from raw hits without inventing prices
      const finalSuggestions: VendorSuggestion[] =
        cleanSuggestions.length > 0
          ? cleanSuggestions
          : hits.slice(0, 2).map((h) => ({
              vendorName: h.title.split("|")[0].split("-")[0].trim() || h.title,
              sourceUrl: h.url,
              sourceTitle: h.title,
              priceRange: "price not found, please confirm with the vendor",
              isEstimate: false,
              isUserProvided: false,
            }));

      results.push({
        itemId: item.id,
        itemName: item.itemName,
        category: item.category,
        mode: "web-search",
        suggestions: finalSuggestions,
        searchNote: `Sourced via ${provider} search for ${params.location}`,
      });
    } catch {
      results.push({
        itemId: item.id,
        itemName: item.itemName,
        category: item.category,
        mode: "web-search",
        suggestions: hits.slice(0, 2).map((h) => ({
          vendorName: h.title.split("|")[0].split("-")[0].trim() || h.title,
          sourceUrl: h.url,
          sourceTitle: h.title,
          priceRange: "price not found, please confirm with the vendor",
          isEstimate: false,
          isUserProvided: false,
        })),
        searchNote: `Sourced via ${provider} search for ${params.location}`,
      });
    }
  }

  return results;
}
