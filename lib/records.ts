// Server-side record reads (spec v4). Used by /api/summary, /api/share and /api/chat.
// Summary and chat use CONFIRMED records only; ai_read records are listed as "not yet checked".
import { normalizeExtracted } from "./normalize";
import { supabase } from "./supabase";
import type { MedicalRecord, RecordStatus } from "./types";

async function recordsWithStatus(status: RecordStatus): Promise<MedicalRecord[]> {
  if (!supabase) throw new Error("Supabase is not configured (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)");
  const { data, error } = await supabase
    .from("records")
    .select("*")
    .eq("status", status)
    .order("record_date", { ascending: true, nullsFirst: true });
  if (error) throw new Error(`Could not read records: ${error.message}`);
  // Clean on read too, so a hand-edited or half-filled row can't break the rules.
  return (data as MedicalRecord[]).map((r) => ({ ...r, extracted: normalizeExtracted(r.extracted) }));
}

/** Confirmed records, oldest first. The only source for the summary, the share and the chatbot. */
export function getConfirmedRecords(): Promise<MedicalRecord[]> {
  return recordsWithStatus("confirmed");
}

/** ai_read records (AI has read them, caregiver hasn't confirmed yet): for "not yet checked". */
export function getUncheckedRecords(): Promise<MedicalRecord[]> {
  return recordsWithStatus("ai_read");
}
