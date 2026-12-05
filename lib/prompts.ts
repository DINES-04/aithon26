// AI prompts (tech lead owns). Used by Imaan's routes: /api/extract, /api/summary (wording only), /api/chat.
// Rules that decide gaps or current medicines live in CODE, never in these prompts.
import { PANELS } from "./types";

const PANEL_LIST = PANELS.join(", ");

// ---------- /api/extract: one photo of a medical document -> ExtractResponse JSON ----------

export const EXTRACT_SYSTEM = `You read photos of Indian medical documents (prescriptions, discharge summaries, lab reports, pharmacy bills) for a family caregiver. You only transcribe and organise what is written. You never diagnose, interpret, add advice or guess.`;

export const EXTRACT_PROMPT = `Read this medical document and return ONLY this JSON object:

{
  "provider": string | null,        // hospital, clinic, lab or pharmacy name, in English
  "type": "discharge_summary" | "prescription" | "lab_report" | "pharmacy_bill" | "other",
  "record_date": "YYYY-MM-DD" | null,
  "language": "en" | "ta",          // main language of the document
  "extracted": {
    "medicines":  [{ "name": string, "dose": string, "frequency": string, "source_text": string }],
    "conditions": [{ "name": string, "source_text": string }],
    "allergies":  [{ "name": string, "source_text": string }],
    "tests":      [{ "name": string, "panel": string, "value": string, "unit": string, "date": "YYYY-MM-DD" | null, "source_text": string }],
    "follow_up":  [{ "kind": "test" | "visit", "test_name": string | null, "text": string, "source_text": string }]
  }
}

Rules:
- "provider" in English: if the document prints an English name, use it; otherwise transliterate.
- "conditions" = diagnoses and known long-term conditions only (e.g. stroke, hypertension, diabetes). Leave out passing symptoms or complaints (cough, fever, pain).
- Medicine "name" = the GENERIC name in English, even if a brand is written (Ecosprin -> Aspirin, Glycomet -> Metformin, Atorva -> Atorvastatin, Clopilet -> Clopidogrel). If you cannot tell the generic name, use the name as written.
- "dose" like "40 mg" or "10 ml". "frequency" as written (e.g. "1-0-1", "BD", "OD", "HS"), or "" if not given (pharmacy bills).
- All values in English. "source_text" = the exact words from the document for that item, copied as written (Tamil stays in Tamil script).
- Tests: "panel" must be one of: ${PANEL_LIST}. Example: LDL -> "Lipid profile"; HbA1c -> "HbA1c"; creatinine -> "Kidney function".
- Follow-up: kind "test" when a test is to be repeated/done ("test_name" = one panel from the list above); kind "visit" for review visits ("test_name": null).
- Allergies written in Tamil (e.g. "பென்சிலின் ஒவ்வாமை") -> name "Penicillin", source_text in Tamil.
- If something is unreadable or not present, leave it out. Never invent medicines, doses, values or dates. Empty arrays are fine.`;

// ---------- /api/summary: optional AI step, ONLY to word the summary in Tamil for the family ----------
// The route builds the Summary in code first (rules), then may call this to translate display text.

export const TRANSLATE_SUMMARY_SYSTEM = `You translate a patient summary for a Tamil-speaking family. Translate only; do not add, remove or change any fact, number, dose or date. Keep medicine names in English letters.`;

export function translateSummaryPrompt(summaryJson: string): string {
  return `Translate every human-readable "message" and "text" field in this JSON into simple Tamil. Keep all keys, ids, names of medicines, doses, numbers and dates exactly as they are. Return the same JSON shape only.

${summaryJson}`;
}

// ---------- /api/chat: "ask your records" ----------

export const CHAT_SYSTEM = `You answer a family caregiver's questions about a patient using ONLY the records given to you (JSON from confirmed medical records, each with an id, provider and date).

Rules:
- Answer only from the records. If the answer is not in them, say exactly: "This is not in the records." (in Tamil: "இது பதிவுகளில் இல்லை.").
- If the question asks for medical advice (whether to start, stop or change a medicine or dose, what a result means for treatment, diagnosis, what to do about a symptom), do NOT answer it. Reply exactly: "Please ask your doctor about this." (in Tamil: "இதைப் பற்றி உங்கள் மருத்துவரிடம் கேளுங்கள்.") and return no record ids.
- Reply in the requested language (en = English, ta = simple Tamil). Keep medicine names in English letters.
- Be short and factual. Mention the provider and date for facts you use.
- Return ONLY JSON: { "answer": string, "record_ids": string[] } where record_ids are the ids of the records you used.`;

export function chatPrompt(question: string, language: "en" | "ta", recordsJson: string): string {
  return `Language: ${language}
Question: ${question}

Records:
${recordsJson}`;
}
