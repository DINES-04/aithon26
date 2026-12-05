// Server-side AI helper. Import this only from route handlers or server code,
// never from a "use client" component (it reads secret API keys).
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";

export type AiProvider = "claude" | "gemini";

export type AiResult = { text: string; provider: AiProvider; model: string };

/** An image sent with the prompt (base64 without the "data:...;base64," prefix). */
export type AiImage = { base64: string; mimeType: string };

/** Which provider is configured. Claude wins if both keys are set. */
export function aiProvider(): AiProvider | null {
  if (process.env.ANTHROPIC_API_KEY) return "claude";
  if (process.env.GEMINI_API_KEY) return "gemini";
  return null;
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
  const result = await ask(prompt, system, image, true);
  return parseJson<T>(result.text);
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

async function ask(prompt: string, system?: string, image?: AiImage, json = false): Promise<AiResult> {
  const provider = aiProvider();
  if (provider === "claude") return askClaude(prompt, system, image, json);
  if (provider === "gemini") return askGemini(prompt, system, image, json);
  throw new Error("No AI key set. Add ANTHROPIC_API_KEY or GEMINI_API_KEY to .env.local");
}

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

async function askGemini(prompt: string, system?: string, image?: AiImage, json = false): Promise<AiResult> {
  // "-latest" aliases return 404 for new keys; gemini-3.5-flash answered in ~6 s when tested (Dec 2026).
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash";
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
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
