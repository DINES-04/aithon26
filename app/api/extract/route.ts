// POST /api/extract  { imageBase64, mimeType, caregiver_note? } -> ExtractResponse   (spec v4, "Records: Add record")
// caregiver_note (C18) is only a hint for provider/type/date; the document always wins (see extractPrompt).
// AI reads one photo of a medical document. It does NOT save: the caregiver's review screen saves.
import { connection } from "next/server";
import { askAIJson } from "@/lib/ai";
import { normalizeExtractResponse } from "@/lib/normalize";
import { EXTRACT_SYSTEM, extractPrompt } from "@/lib/prompts";
import type { ExtractRequest, ExtractResponse } from "@/lib/types";

export const maxDuration = 60;

/** ~6 MB of base64 text (the browser resizes to ~1600px JPEG, well under this). */
const MAX_BASE64_CHARS = 6_000_000;
/** A short hint such as "Neurology follow-up, Dr. Ranganathan"; anything longer is cut. */
const MAX_NOTE_CHARS = 300;

export async function POST(request: Request) {
  await connection();

  let body: Partial<ExtractRequest>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be JSON" }, { status: 400 });
  }

  const { imageBase64, mimeType } = body;
  const note = typeof body.caregiver_note === "string" ? body.caregiver_note.trim().slice(0, MAX_NOTE_CHARS) : "";
  if (typeof imageBase64 !== "string" || typeof mimeType !== "string") {
    return Response.json({ error: "imageBase64 and mimeType must be strings" }, { status: 400 });
  }
  if (!mimeType.startsWith("image/")) {
    return Response.json({ error: "mimeType must be an image type" }, { status: 400 });
  }
  // Accept a data URL too ("data:image/jpeg;base64,...").
  const comma = imageBase64.indexOf(",");
  const base64 = imageBase64.startsWith("data:") && comma > 0 ? imageBase64.slice(comma + 1) : imageBase64;
  if (!base64) return Response.json({ error: "imageBase64 is empty" }, { status: 400 });
  if (base64.length > MAX_BASE64_CHARS) {
    return Response.json({ error: "Image is too large; resize it before upload" }, { status: 413 });
  }

  try {
    const raw = await askAIJson<unknown>(extractPrompt(note || undefined), EXTRACT_SYSTEM, { base64, mimeType });
    return Response.json(normalizeExtractResponse(raw) satisfies ExtractResponse);
  } catch (err) {
    console.error("[api/extract]", err);
    return Response.json({ error: err instanceof Error ? err.message : "Could not read the document" }, { status: 500 });
  }
}
