const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";

// Ordered from fastest/most reliable free models to fallbacks
const MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
  "gemini-flash-latest",
];

interface GeminiCallOptions {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function callGeminiJson<T>({
  systemPrompt,
  userPrompt,
  temperature = 0.4,
}: GeminiCallOptions): Promise<{ data: T; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "Missing GEMINI_API_KEY in environment. Add it to .env.local or Vercel Environment Variables."
    );
  }

  let lastError = "Unknown Gemini error";

  for (const model of MODEL_CANDIDATES) {
    try {
      const res = await fetch(
        `${GEMINI_BASE}/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(18000),
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemPrompt }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: userPrompt }],
              },
            ],
            generationConfig: {
              temperature,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!res.ok) {
        const errBody = await res.text();
        lastError = `${model} (${res.status}): ${errBody.slice(0, 240).replace(/key=[^&\s]+/gi, "key=REDACTED")}`;
        // Retry on 404, 429, 500, 503 with next model candidate
        if ([404, 429, 500, 503].includes(res.status)) {
          continue;
        }
        throw new Error(lastError);
      }

      const payload = await res.json();
      const textPart = payload?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? "")
        .join("")
        .trim();

      if (!textPart) {
        lastError = `${model} returned empty candidate text`;
        continue;
      }

      const parsed = JSON.parse(stripJsonFences(textPart)) as T;
      return { data: parsed, modelUsed: model };
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      lastError = rawMsg.replace(/key=[^&\s]+/gi, "key=REDACTED");
    }
  }

  if (lastError.includes("429")) {
    throw new Error(
      "AI rate limit reached right now. Wait a few seconds and click retry."
    );
  }
  throw new Error(`Could not reach the planner service (${lastError}).`);
}
