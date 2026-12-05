# AIthon26: caregiver medical history

Team repo for AIthon26 (5 Dec 2026, Coimbatore). Problem: **Personal Medical History Access Across Providers**: help a family caregiver find and share a patient's history at a new-specialist or emergency visit when records are scattered across hospitals and clinics. See `CLAUDE.md` for scope and rules.

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind) · Supabase (database and file storage) · Gemini or Claude (AI) · Vercel (hosting)

## First-time setup (each teammate)

You need Node 22 (`node --version`) and Git.

```bash
git clone https://github.com/sanjay-sss/aithon26.git
cd aithon26
npm install
```

Get the `.env.local` file from Sanjay (sent privately) and put it in the project folder. **Never commit it.** Then:

```bash
node scripts/check-keys.mjs   # Supabase and Gemini should say OK
npm run dev                   # open http://localhost:3000
```

The home page is a temporary setup check (connected services and an AI test box) until the real screens replace it.

## What's where

| Path | What it does |
|---|---|
| `app/page.tsx` | Temporary setup-check page |
| `app/api/ai/route.ts` | `POST /api/ai` with `{ "prompt": "...", "system": "..." }` returns `{ text }` |
| `app/api/health/route.ts` | `GET /api/health` shows which keys are configured (never the keys themselves) |
| `lib/ai.ts` | `askAI(prompt, system)`: uses Claude if `ANTHROPIC_API_KEY` is set, otherwise Gemini |
| `lib/supabase.ts` | Supabase client for the browser |
| `scripts/check-keys.mjs` | Tests every API key without printing it |

## Rules for the day

- **Pull before you start, push small and often.** `git pull`, work, `git add -A && git commit -m "..." && git push`.
- One person per file where possible, to avoid merge conflicts.
- Pushing doesn't deploy automatically yet: Sanjay deploys with `vercel deploy --prod`. Check the live link on a phone after each deploy.
- Secret keys stay on the server: use them only in `app/api/*` routes or `lib/ai.ts`, never in a `"use client"` file. Only `NEXT_PUBLIC_*` values are safe in the browser.
- Synthetic patient data only, labelled "SYNTHETIC". No diagnosis or treatment advice.
- **Stop adding features at 3:30 PM.** After that: demo data, phone testing, backup video, pitch.

## Useful commands

```bash
npm run dev            # local dev server
npm run build          # production build: run before pushing big changes
npm run lint           # lint
vercel deploy --prod   # deploy (Sanjay)
```
