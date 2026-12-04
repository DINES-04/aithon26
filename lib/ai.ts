// Server-side AI helper. Import this only from route handlers or server code,
// never from a "use client" component (it reads secret API keys).
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";

export type AiProvider = "claude" | "gemini";

export type AiResult = { text: string; provider: AiProvider; model: string };

/** Which provider is configured. Claude wins if both keys are set. */
export function aiProvider(): AiProvider | null {
  if (process.env.ANTHROPIC_API_KEY) return "claude";
  if (process.env.GEMINI_API_KEY) return "gemini";
  return null;
}

/** Send one prompt and get text back, from whichever provider has a key. */
export async function askAI(prompt: string, system?: string): Promise<AiResult> {
  const provider = aiProvider();
  if (provider === "claude") return askClaude(prompt, system);
  if (provider === "gemini") return askGemini(prompt, system);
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

async function askClaude(prompt: string, system?: string): Promise<AiResult> {
  const model = process.env.CLAUDE_MODEL || "claude-opus-5-5";
  const client = new Anthropic(); // reads ANTHROPIC_API_KEY
  const useFallbacks = FALLBACK_MODELS.has(model);

  const response = await client.beta.messages.create({
    model,
    max_tokens: 16000,
    output_config: { effort: "medium" },
    ...(useFallbacks ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    ...(system ? { system } : {}),
    messages: [{ role: "user", content: prompt }],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Claude declined this request.");
  }
  const text = response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  return { text, provider: "claude", model: response.model };
}

async function askGemini(prompt: string, system?: string): Promise<AiResult> {
  // "-latest" aliases return 404 for new keys; gemini-3.5-flash answered in ~6 s when tested (Dec 2026).
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash";
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    ...(system ? { config: { systemInstruction: system } } : {}),
  });
  return { text: response.text ?? "", provider: "gemini", model };
}
