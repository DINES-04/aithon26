import { askAI } from "@/lib/ai";

export const maxDuration = 60;

// POST /api/ai  body: { "prompt": "...", "system": "optional instructions" }
export async function POST(request: Request) {
  let body: { prompt?: unknown; system?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be JSON" }, { status: 400 });
  }

  const { prompt, system } = body;
  if (typeof prompt !== "string" || !prompt.trim()) {
    return Response.json({ error: "prompt is required" }, { status: 400 });
  }
  if (prompt.length > 20000) {
    return Response.json({ error: "prompt is too long" }, { status: 413 });
  }

  try {
    const result = await askAI(prompt, typeof system === "string" ? system : undefined);
    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "AI request failed";
    console.error("[api/ai]", err);
    return Response.json({ error: message }, { status: 500 });
  }
}
