// Server-side AI helper. Import this only from route handlers or server code,
// never from a "use client" component (it reads secret API keys).
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";

export type AiProvider = "claude" | "gemini" | "groq";

export type AiResult = { text: string; provider: AiProvider; model: string };

/** An image sent with the prompt (base64 without the "data:...;base64," prefix). */
export type AiImage = { base64: string; mimeType: string };

/**
 * Providers to try, in order, for one request. If one fails (rate limit, timeout, bad JSON) the next is tried.
 * - Photos: Claude, then Gemini (most accurate on Indian documents), then Groq (vision limit is tight).
 * - Text (chat, translation): Claude, then Groq (fast, generous free tier), then Gemini (saves its 5/min for photos).
 */
function providerOrder(hasImage: boolean): AiProvider[] {
  const has: Record<AiProvider, boolean> = {
    claude: !!process.env.ANTHROPIC_API_KEY,
    gemini: !!process.env.GEMINI_API_KEY,
    groq: !!process.env.GROQ_API_KEY,
  };
  const order: AiProvider[] = hasImage ? ["claude", "gemini", "groq"] : ["claude", "groq", "gemini"];
  return order.filter((p) => has[p]);
}

/** First provider used for text requests, or null if no AI key is set. */
export function aiProvider(): AiProvider | null {
  return providerOrder(false)[0] ?? null;
}

/** Send one prompt and get text back, from whichever provider has a key. */
export async function askAI(prompt: string, system?: string): Promise<AiResult> {
  return ask(prompt, system);
}

/** Same as askAI, with one image (e.g. a photo of a prescription). */
export async function askAIWithImage(
  prompt: string,
  system: string | undefined,
  base64: string,
  mimeType: string,
): Promise<AiResult> {
  return ask(prompt, system, { base64: stripDataUrl(base64), mimeType });
}

/**
 * Ask for JSON and parse it. Tolerates ```json fences around the answer.
 * Throws if the model's reply isn't valid JSON.
 */
export async function askAIJson<T>(prompt: string, system?: string, image?: AiImage): Promise<T> {
  let parsed: T | undefined;
  await ask(prompt, system, image && { ...image, base64: stripDataUrl(image.base64) }, true, (text) => {
    parsed = parseJson<T>(text); // throws -> next provider is tried
  });
  return parsed as T;
}

export function parseJson<T>(text: string): T {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // Fall back to the outermost {...} block if the model added prose.
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1)) as T;
    throw new Error("AI did not return valid JSON");
  }
}

function stripDataUrl(base64: string): string {
  const comma = base64.indexOf(",");
  return base64.startsWith("data:") && comma > 0 ? base64.slice(comma + 1) : base64;
}

async function ask(
  prompt: string,
  system?: string,
  image?: AiImage,
  json = false,
  check?: (text: string) => void,
): Promise<AiResult> {
  const order = providerOrder(!!image);
  if (order.length === 0) throw new Error("No AI key set. Add GEMINI_API_KEY or GROQ_API_KEY (or ANTHROPIC_API_KEY) to .env.local");
  let lastError: unknown;
  for (const [i, provider] of order.entries()) {
    const hasBackup = i < order.length - 1;
    try {
      const result =
        provider === "claude"
          ? await askClaude(prompt, system, image, json)
          : provider === "gemini"
            ? await askGemini(prompt, system, image, json, hasBackup)
            : await askGroq(prompt, system, image, json);
      check?.(result.text);
      return result;
    } catch (err) {
      lastError = err;
      if (hasBackup) console.warn(`[ai] ${provider} failed, trying ${order[i + 1]}:`, err instanceof Error ? err.message.slice(0, 160) : err);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("AI request failed");
}

const TIMEOUT_MS = 45_000;

// Models that accept server-side refusal fallbacks ("default" routing).
const FALLBACK_MODELS = new Set([
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
  "claude-fable-5-1",
  "claude-fable-5-2",
]);

type ClaudeImageType = "image/jpeg" | "image/png" | "image/gif" | "image/webp";

async function askClaude(prompt: string, system?: string, image?: AiImage, json = false): Promise<AiResult> {
  const model = process.env.CLAUDE_MODEL || "claude-opus-5-5";
  const client = new Anthropic(); // reads ANTHROPIC_API_KEY
  const useFallbacks = FALLBACK_MODELS.has(model);
  const text = json ? `${prompt}\n\nReply with JSON only, no prose.` : prompt;

  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (image) {
    content.push({
      type: "image",
      source: { type: "base64", media_type: image.mimeType as ClaudeImageType, data: image.base64 },
    });
  }
  content.push({ type: "text", text });

  const response = await client.beta.messages.create({
    model,
    max_tokens: 16000,
    output_config: { effort: "medium" },
    ...(useFallbacks ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    ...(system ? { system } : {}),
    messages: [{ role: "user", content }],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Claude declined this request.");
  }
  const out = response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  return { text: out, provider: "claude", model: response.model };
}

async function askGemini(
  prompt: string,
  system?: string,
  image?: AiImage,
  json = false,
  hasBackup = false,
): Promise<AiResult> {
  // "-latest" aliases return 404 for new keys; gemini-3.5-flash answered in ~6 s when tested (Dec 2026).
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash";
  // The SDK retries a 429 up to 5 times with waits up to 60 s. With a backup provider, fail fast instead.
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    // Gemini usually answers in 7-9 s; when it's slow, hand over to the backup after 20 s instead of 45 s.
    httpOptions: { timeout: hasBackup ? 20_000 : TIMEOUT_MS, retryOptions: { attempts: hasBackup ? 1 : 2 } },
  });
  const parts = [
    ...(image ? [{ inlineData: { mimeType: image.mimeType, data: image.base64 } }] : []),
    { text: prompt },
  ];
  const response = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts }],
    config: {
      ...(system ? { systemInstruction: system } : {}),
      ...(json ? { responseMimeType: "application/json" } : {}),
    },
  });
  return { text: response.text ?? "", provider: "gemini", model };
}

// Groq: OpenAI-compatible API, free tier (~30 requests/min per model). Text model for chat; vision model for photos.
async function askGroq(prompt: string, system?: string, image?: AiImage, json = false): Promise<AiResult> {
  const model = image
    ? process.env.GROQ_VISION_MODEL || "qwen/qwen3.8-27b"
    : process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  const text = json ? `${prompt}\n\nReply with JSON only, no prose.` : prompt;
  const content = image
    ? [
        { type: "text", text },
        { type: "image_url", image_url: { url: `data:${image.mimeType};base64,${image.base64}` } },
      ]
    : text;
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content }],
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Groq ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return { text: data.choices?.[0]?.message?.content ?? "", provider: "groq", model };
}
