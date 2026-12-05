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
    gemini: geminiKeys().length > 0,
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
  const t0 = Date.now();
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
      // One line per AI call for the Vercel logs: who answered and how long it took (never the key).
      console.info(`[ai] ${image ? "photo" : "text"} answered by ${result.provider} ${result.model} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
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

// ---------- Gemini with key and model rotation ----------
// GEMINI_API_KEYS = comma-separated keys, one per teammate, each from their OWN Google account (the free limit is
// per Google Cloud project AND per model: ~20 requests/day/model on the free tier, Dec 2026). GEMINI_API_KEY is
// also used if set. GEMINI_MODELS = models to try in order; each has its own daily allowance.
// flash-lite first: read all 7 sample documents correctly in 2-6 s (3.5-flash took 7-44 s), tested 5 Dec 2026.
// Order: model 1 on every key (taking turns), then model 2 on every key, then the next provider (Groq).
// A key that hits a per-minute limit is skipped for 60 s, a daily limit for 30 min, an invalid key for 10 min.
// Logs show only the key number, never the key.

function geminiKeys(): string[] {
  const all = [process.env.GEMINI_API_KEY, ...(process.env.GEMINI_API_KEYS ?? "").split(",")];
  return [...new Set(all.map((k) => k?.trim() ?? "").filter(Boolean))];
}

function geminiModels(): string[] {
  const list = (process.env.GEMINI_MODELS || process.env.GEMINI_MODEL || "gemini-3.1-flash-lite,gemini-3.5-flash")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return [...new Set(list)];
}

const cooldownUntil = new Map<string, number>(); // "key" or "key|model" -> time; per server instance
let nextKeyIndex = 0;

function errorInfo(err: unknown): { status?: number; text: string } {
  const e = err as { status?: unknown; message?: unknown };
  const text = typeof e?.message === "string" ? e.message : String(err);
  if (typeof e?.status === "number") return { status: e.status, text };
  const m = text.match(/"code":\s*(\d{3})/);
  return { status: m ? Number(m[1]) : undefined, text };
}

async function askGemini(
  prompt: string,
  system?: string,
  image?: AiImage,
  json = false,
  hasBackup = false,
): Promise<AiResult> {
  const keys = geminiKeys();
  const models = geminiModels();
  if (keys.length === 0) throw new Error("No Gemini key set");

  const parts = [
    ...(image ? [{ inlineData: { mimeType: image.mimeType, data: image.base64 } }] : []),
    { text: prompt },
  ];
  const start = nextKeyIndex++ % keys.length; // take turns across keys
  let lastError: unknown = new Error("All Gemini keys are cooling down");

  for (const [mi, model] of models.entries()) {
    const now = Date.now();
    const ready = keys
      .map((key, i) => ({ key, n: i + 1, pos: (i - start + keys.length) % keys.length }))
      .filter(({ key }) => (cooldownUntil.get(key) ?? 0) <= now && (cooldownUntil.get(`${key}|${model}`) ?? 0) <= now)
      .sort((a, b) => a.pos - b.pos);

    for (const [ki, { key, n }] of ready.entries()) {
      const moreToTry = hasBackup || ki < ready.length - 1 || mi < models.length - 1;
      // The SDK retries a 429 up to 5 times with waits up to 60 s: with something else to try, fail fast instead.
      // Gemini usually answers in 5-9 s; when it's slow, move on after 20 s instead of 45 s.
      const ai = new GoogleGenAI({
        apiKey: key,
        httpOptions: { timeout: moreToTry ? 20_000 : TIMEOUT_MS, retryOptions: { attempts: moreToTry ? 1 : 2 } },
      });
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [{ role: "user", parts }],
          config: {
            ...(system ? { systemInstruction: system } : {}),
            ...(json ? { responseMimeType: "application/json" } : {}),
          },
        });
        return { text: response.text ?? "", provider: "gemini", model: `${model} (key #${n})` };
      } catch (err) {
        lastError = err;
        const { status, text } = errorInfo(err);
        if (status === 429) {
          const daily = /PerDay/i.test(text);
          cooldownUntil.set(`${key}|${model}`, Date.now() + (daily ? 30 : 1) * 60_000);
          console.warn(`[ai] Gemini key #${n} hit its ${daily ? "daily" : "per-minute"} limit on ${model}, trying the next key`);
          continue;
        }
        if (status === 400 || status === 401 || status === 403) {
          cooldownUntil.set(key, Date.now() + 10 * 60_000);
          console.warn(`[ai] Gemini key #${n} was rejected (HTTP ${status}), trying the next key`);
          continue;
        }
        // 404 (model retired), 5xx, timeout: the model itself is unavailable or slow; another key won't help.
        console.warn(`[ai] ${model} unavailable (${status ?? "timeout"}), trying the next model`);
        break;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("All Gemini keys failed");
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
