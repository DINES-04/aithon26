// Browser-side record access for the caregiver screens (demo policies allow the public key).
// /api/extract only READS a photo; saving happens here, after the caregiver checks it.
import { normalizeExtracted } from "./normalize";
import { supabase } from "./supabase";
import type { ExtractResponse, Extracted, Lang, MedicalRecord, RecordType } from "./types";

function client() {
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}

export async function listRecords(): Promise<MedicalRecord[]> {
  const { data, error } = await client()
    .from("records")
    .select("*")
    .order("record_date", { ascending: false, nullsFirst: false });
  if (error) throw new Error(error.message);
  return (data as MedicalRecord[]).map((r) => ({ ...r, extracted: normalizeExtracted(r.extracted) }));
}

export async function getRecord(id: string): Promise<MedicalRecord | null> {
  const { data, error } = await client().from("records").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { ...(data as MedicalRecord), extracted: normalizeExtracted((data as MedicalRecord).extracted) } : null;
}

/** Best-effort photo upload; the record is saved even if this fails. */
export async function uploadPhoto(blob: Blob): Promise<string | null> {
  const path = `${crypto.randomUUID()}.jpg`;
  const { error } = await client().storage.from("records").upload(path, blob, { contentType: "image/jpeg" });
  return error ? null : path;
}

/** Save what the AI read as "ai_read" (not yet checked). Returns the new record id. */
export async function insertAiRead(read: ExtractResponse, photo_path: string | null): Promise<string> {
  const { data, error } = await client()
    .from("records")
    .insert({
      provider: read.provider ?? "",
      type: read.type,
      record_date: read.record_date,
      language: read.language,
      extracted: read.extracted,
      photo_path,
      status: "ai_read",
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export type RecordEdit = { provider: string; type: RecordType; record_date: string | null; language: Lang; extracted: Extracted };

/** The caregiver checked everything: clean it again in code, then mark it confirmed. */
export async function confirmRecord(id: string, edit: RecordEdit): Promise<void> {
  const { error } = await client()
    .from("records")
    .update({ ...edit, provider: edit.provider.trim(), extracted: normalizeExtracted(edit.extracted), status: "confirmed" })
    .eq("id", id);
  if (error) throw new Error(error.message);
}
