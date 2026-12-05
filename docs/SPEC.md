# AITHON26 – UNIFIED PLAN (Healthcare: Medical History Across Providers) · Team Tentellect

> One source of truth for the team and every Claude session. Work on the `sprint` branch.
> Fixes applied on top of v2: env var name is `NEXT_PUBLIC_SUPABASE_ANON_KEY`; medicines are extracted as **generic** names; doses are compared normalised; doctor view shows "SYNTHETIC DATA"; SQL drops the old `notes` table.

## WHY WE WIN
5 teams picked Healthcare. Most will show "upload records → AI summary → QR". The brief says *an upload screen alone does not demonstrate the full task.*
Our position: **ready before, trusted during.** The caregiver prepares calmly beforehand and every fact is **cited to its source record**.
**Pitch hook:** *"In an emergency you can't organise a file. So we make sure it's already organised, and every fact can be checked."*
**First judge question, answered:** "Eka, DRiefcase and ABHA apps store records. We turn them into a checked, visit-specific summary a doctor can trust in 30 seconds, in Tamil for the family and English for the doctor."

## PRODUCT
A caregiver's app to collect a patient's paper records from different hospitals/clinics, prepare the right history for any visit, ask questions in Tamil or English, and share a 1-page summary with the doctor by QR.
All demo data is SYNTHETIC. No diagnosis or treatment advice – ever.

## DEMO STORY
Lakshmi takes her father Ramesh (68, stroke survivor, diabetic) to a new neurologist. Records: Govt hospital discharge summary, clinic prescriptions, lab report. Then: switch to "Emergency", ask the chatbot in Tamil, doctor scans QR.

**Demo beats (90 seconds):**
1. Records list: 5 records from 3+ providers, already confirmed.
2. Add the Tamil clinic prescription by photo → AI reads it → Lakshmi confirms.
3. Visit summary (New specialist): one clean medicine list, each item cited; **gap flags** appear (dose mismatch, missing follow-up test).
4. Switch to **Emergency**: the allergy that was only in the Tamil record now shows at the top. (Before step 2 the summary flagged "no allergy recorded anywhere".)
5. Ask in Tamil: "அப்பா என்ன மாத்திரை சாப்பிடுகிறார்?" ("What tablets does Appa take?") → answer with sources. Ask "Should he stop the statin?" → "Please ask your doctor."
6. Doctor scans the QR → English one-pager → tap a fact to see provider, date and source text.

## CORE
0. **Landing** – no login; one demo caregiver + one patient (Ramesh's name, age, blood group, emergency contact hard-coded in `lib/patient.ts`)
1. **Records** – pre-loaded from 3 providers + Add record: photo → AI reads (English or Tamil doc) → caregiver checks & saves
   - Resize the photo in the browser to ~1600px JPEG before upload (Vercel rejects bodies over 4.5 MB).
2. **Visit summary** – choose visit type (New specialist / Emergency / Follow-up); medicines, conditions, allergies, key tests, each cited to its source; gaps flagged
   - Built from **confirmed** records only. Any `ai_read` record is listed as "not yet checked".
   - Gaps are computed **in code** by the SUMMARY RULES below.
   - **Emergency order:** allergies → high-attention medicines (hard-coded list) → all current medicines → conditions → last discharge → key tests → emergency contact. Ordering of recorded facts, not advice.
3. **Share** – QR (`qrcode` npm package) + link that expires in 24h. The share stores a self-contained **English** summary snapshot.
4. **Doctor view** – `/d/[code]`, read-only, English. Shows "SYNTHETIC DATA" and the expiry time; shows "Link expired" after 24h.
   - Each item shows provider + date; tap shows `source_text`. All of it comes from the snapshot.

## EXTRAS (after the core works)
5. Tamil / English switch on caregiver screens (all screen text in one file: `lib/strings.ts`); summary for family in Tamil
6. "Ask your records" chatbot – answers only from **confirmed** records, shows the source, refuses medical advice
7. (optional) Voice input in Tamil for the chatbot

## NOT BUILDING
Login, multiple patients, access log, ABHA import, record photos in the doctor view (pitch as next steps)

## BUILT TO EXTEND
Core = **records → extracted facts (with source) → visit-type templates → shares**. A new visit type = a new template. A new language = a strings file. ABHA / lab emails = another way records arrive. Nothing gets rebuilt.

## DATA (Supabase) – Imaan pastes into SQL Editor
```sql
drop table if exists public.notes;  -- old starter demo table

create table public.records (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  type text not null,                    -- discharge_summary | prescription | lab_report | pharmacy_bill | other
  record_date date,
  photo_path text,                       -- path in storage bucket 'records'
  language text not null default 'en' check (language in ('en','ta')),
  extracted jsonb not null default '{}', -- {medicines, conditions, allergies, tests, follow_up}
  status text not null default 'ai_read' check (status in ('ai_read','confirmed')),
  created_at timestamptz not null default now()
);

create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,             -- generated in /api/share
  visit_type text not null check (visit_type in ('new_specialist','emergency','follow_up')),
  summary jsonb not null,                -- self-contained English snapshot
  expires_at timestamptz not null default now() + interval '24 hours',
  created_at timestamptz not null default now()
);

alter table public.records enable row level security;
alter table public.share_links enable row level security;

-- Demo only (no login, synthetic data): the publishable key can read/write records.
create policy "demo read records"   on public.records for select to anon, authenticated using (true);
create policy "demo add records"    on public.records for insert to anon, authenticated with check (true);
create policy "demo update records" on public.records for update to anon, authenticated using (true) with check (true);

-- Anyone can create a share, but nobody can list shares.
create policy "demo create share" on public.share_links for insert to anon, authenticated with check (true);

-- Doctor view reads ONE unexpired share by code, nothing else.
create or replace function public.get_share(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('visit_type', visit_type, 'summary', summary, 'expires_at', expires_at)
  from public.share_links where code = p_code and expires_at > now();
$$;
grant execute on function public.get_share(text) to anon, authenticated;

-- Storage bucket for record photos
insert into storage.buckets (id, name, public) values ('records', 'records', false)
on conflict (id) do nothing;
create policy "demo upload record photos" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'records');
create policy "demo read record photos" on storage.objects for select to anon, authenticated
  using (bucket_id = 'records');
```
- Without login, "private" storage isn't private: with these demo policies anyone with the publishable key can read the photos. OK for synthetic data; production = login + signed URLs.
- `share_links` has no select policy, so in `/api/share` insert **without** `.select()` (use the code you generated).

## Extracted JSON (locked in `lib/types.ts`)
```json
{
  "medicines":  [{ "name": "Atorvastatin", "dose": "40 mg", "frequency": "0-0-1", "source_text": "..." }],
  "conditions": [{ "name": "Ischemic stroke", "source_text": "..." }],
  "allergies":  [{ "name": "Penicillin (rash)", "source_text": "..." }],
  "tests":      [{ "name": "LDL", "panel": "Lipid profile", "value": "142", "unit": "mg/dL", "date": "2026-09-10", "source_text": "..." }],
  "follow_up":  [{ "kind": "test", "test_name": "Lipid profile", "text": "Repeat lipid profile after 6 weeks", "source_text": "..." },
                 { "kind": "visit", "test_name": null, "text": "Review in neurology OPD after 6 weeks", "source_text": "..." }]
}
```
- Values in English; `source_text` copied as written (Tamil stays Tamil).
- **Medicine `name` is the generic name in English** (e.g. Ecosprin → Aspirin, Glycomet → Metformin), so rules match across hospitals.
- `follow_up.kind` = `"test"` | `"visit"`; `test_name` only for tests.
- `tests.panel` and `follow_up.test_name` use **one fixed panel list**: `Lipid profile`, `HbA1c`, `Blood sugar`, `CBC`, `Kidney function`, `Liver function`, `Thyroid`, `Urine routine`, `Other`.

## SUMMARY RULES (code in `/api/summary`, not AI)
1. **Current medicine:** per generic medicine name, the latest dated record of type `prescription` or `discharge_summary` defines the current dose. Older ones = history.
2. **Dose mismatch:** flag only when a record dated **after** that latest prescription (e.g. a pharmacy bill) shows a **different dose** of the same medicine. Compare doses normalised (lowercase, spaces removed: "40 mg" = "40mg"). A normal change between prescriptions (Metformin 500 → 1000 mg) is **not** flagged.
3. **Missing follow-up test:** for each `follow_up` with `kind = "test"`, flag if no `lab_report` dated after that record has a test with `panel = test_name`. Visit follow-ups are listed, not flagged.
4. **No allergy recorded:** flag if no confirmed record has any allergy.
5. **High-attention medicines:** hard-coded list in `lib/high-attention.ts`, used for Emergency ordering only: Clopidogrel, Aspirin, Ticagrelor, Prasugrel, Warfarin, Acenocoumarol, Apixaban, Rivaroxaban, Dabigatran, Heparin, Enoxaparin, any Insulin.
6. **Not yet checked:** list `ai_read` records by provider/date; exclude their contents from the summary.

## APIs (`app/api/*/route.ts`, each calls `await connection()`)
- `POST /api/extract` `{ imageBase64, mimeType }` → extracted fields + provider/type/date (uses `askAIWithImage` in `lib/ai.ts`; strict JSON, never guess, unreadable → leave out, fixed panel list, generic medicine names)
- `POST /api/summary` `{ visit_type, language }` → `{ medicines, conditions, allergies, key_tests, follow_ups, gaps, not_yet_checked }`; every item carries `record_id`, `provider`, `record_date`, `source_text`; gaps carry the items they compare
- `POST /api/share` `{ visit_type }` → `{ code, url }`; saves a self-contained English snapshot (provider, date, `source_text` on every item); expires in 24h
- `POST /api/chat` `{ question, language }` → `{ answer, record_ids }`; only confirmed records; otherwise "Not in the records"; medical-advice questions get a fixed "please ask your doctor" reply
- `/d/[code]` – page (`app/d/[code]/page.tsx`); calls `supabase.rpc('get_share', { p_code })`

Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`). Set on Vercel too.

## SYNTHETIC RECORDS – Ramesh, 68 (fictional providers; Sarvesh owns)
| # | Record | Provider (fictional) | Date | Key content | Triggers |
|---|---|---|---|---|---|
| 1 | Discharge summary | Kovai Government Hospital | 2026-08-14 | Ischemic stroke; HTN; T2DM; Clopidogrel 75 mg, Atorvastatin 40 mg, Amlodipine 5 mg, Metformin 500 mg BD; follow-up visit: neurology after 6 weeks | – |
| 2 | Lab report | Annai Diagnostics | 2026-09-10 | HbA1c 8.4 % (HbA1c); LDL 142 mg/dL (Lipid profile); creatinine normal (Kidney function) | – |
| 3 | Neurologist prescription (handwritten style) | Sri Ranga Neuro Clinic | 2026-10-08 | **Atorvastatin 80 mg** 0-0-1; Clopidogrel 75 mg; "Repeat lipid profile after 6 weeks" | Rule 3: no lipid report after 08 Oct |
| 4 | Diabetologist prescription | Kovai Diabetes Care | 2026-11-03 | Metformin 1000 mg BD, Glimepiride 1 mg | Rule 2: Metformin 500→1000 **not** flagged |
| 5 | Pharmacy bill | Lakshmi Medicals | 2026-11-20 | **Atorvastatin 40 mg** ×30, Clopidogrel 75 mg, Metformin 1000 mg | Rule 2: 40 vs 80 → flagged |
| 6 | Clinic prescription **in Tamil** | Local clinic, Peelamedu | 2026-11-25 | Cough syrup; **பென்சிலின் ஒவ்வாமை** (penicillin allergy) | Rule 4 clears once confirmed |

Records 1–5 pre-loaded as confirmed; #6 added live in the demo.

## WHO DOES WHAT
- **Sanjay (tech lead):** `lib/types.ts`, `lib/patient.ts`, `lib/high-attention.ts`, `lib/mock.ts`, `askAIWithImage`, AI prompts (`lib/prompts.ts`), merging, unblocking
- **Imaan (backend):** SQL + bucket, `/api/extract`, `/api/summary` (SUMMARY RULES), `/api/share`, `/api/chat`, doctor-view data, demo data. Later: deploys, phone QA, backup video. If behind, Sanjay takes `/api/chat`.
- **Naveen (UI – public + language):** landing, shared look, doctor view `/d/[code]`, `lib/strings.ts` (Tamil/English)
- **Dinesh (UI – caregiver):** records list, add & review (with photo resize), visit summary + visit-type selector, share/QR, chatbot screen
- **Sarvesh (BA + pitch):** the 6 synthetic records, Tamil test questions, test script, "why not ABHA / Fluent" slide, measures, pitch

## FILE OWNERSHIP (avoid merge conflicts)
| Path | Owner |
|---|---|
| `lib/types.ts`, `lib/patient.ts`, `lib/high-attention.ts`, `lib/mock.ts`, `lib/ai.ts`, `lib/prompts.ts` | Sanjay |
| `app/api/**`, `supabase/**`, `scripts/seed*` | Imaan |
| `app/page.tsx`, `app/layout.tsx`, `app/globals.css`, `app/d/**`, `components/ui/**`, `lib/strings.ts` | Naveen |
| `app/records/**`, `app/visit/**`, `app/share/**`, `app/chat/**`, `components/caregiver/**` | Dinesh |
| `docs/**` | Sarvesh / Sanjay |

## MEASURE (3–5 people at venue)
- Time to answer 5 doctor questions (allergies? blood thinner? current medicines? conditions? last discharge?): paper pile vs app
- Gaps caught ÷ gaps planted (3); chatbot answers correct & cited ÷ asked
- Tamil users completing the task without help
Report real numbers only; label anything projected.

## OUR EDGE vs ABHA / Eka / DRiefcase / Fluent Health
Summary built for THIS visit, cited to source; one clean medicine list across hospitals; gap flags; Tamil-first caregiver experience with a records chatbot; per-visit expiring share.

## PITCH OUTLINE
1. Problem, with the brief's evidence: 39.2% of chronic-disease outpatients left some or all records at home; 19.9% of brought records were illegible; only 32.8% covered diagnosis, medication, care advice and follow-up.
2. Lakshmi and Ramesh's story.
3. Insight: ready before, trusted during.
4. Live demo via QR (the 6 beats).
5. One diagram: records → facts with source → visit summary → expiring share.
6. What we measured (real numbers from the venue).
7. Real vs simulated + privacy/consent (synthetic data, 24h expiry, self-contained English snapshot, production = login + signed URLs).
8. Next: ABHA linking, more visit types, more languages. "Built in Coimbatore with Tamil prescriptions: if it works here, it works anywhere."
