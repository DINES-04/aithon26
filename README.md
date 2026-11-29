# AIthon26 starter

Team starter for AIthon26 (5 Dec 2026). It contains only generic setup (login, database, AI helper, deploy), so that on the day we spend the time on the actual product.

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind) · Supabase (database and login) · Claude or Gemini (AI) · Vercel (hosting)

## First-time setup (each teammate, before the day)

You need Node 22 (`node --version`) and Git.

```bash
git clone https://github.com/sanjay-sss/aithon26.git
cd aithon26
npm install
```

Get the `.env.local` file from Sanjay (sent privately) and put it in the project folder. **Never commit it.** Then:

```bash
node scripts/check-keys.mjs   # every service you use should say OK
npm run dev                   # open http://localhost:3000
```

The home page shows which services are connected, an AI playground and a Supabase demo.

## What's where

| Path | What it does |
|---|---|
| `app/page.tsx` | Home page: replace it with the real product |
| `app/login/page.tsx` | Email + password login (Supabase Auth) |
| `app/api/ai/route.ts` | `POST /api/ai` with `{ "prompt": "...", "system": "..." }` returns `{ text }` |
| `app/api/health/route.ts` | `GET /api/health` shows which keys are configured (never the keys themselves) |
| `lib/ai.ts` | `askAI(prompt, system)`: uses Claude if `ANTHROPIC_API_KEY` is set, otherwise Gemini |
| `lib/supabase.ts` | Supabase client for the browser |
| `supabase/schema.sql` | Demo `notes` table. Run it once in Supabase → SQL Editor |
| `scripts/check-keys.mjs` | Tests every API key without printing it |

## Rules for the day

- **Pull before you start, push small and often.** `git pull`, work, `git add -A && git commit -m "..." && git push`.
- One person per file where possible, to avoid merge conflicts.
- Every push to `main` deploys to Vercel automatically, so check the live link on a phone regularly.
- Secret keys stay on the server: use them only in `app/api/*` routes or `lib/ai.ts`, never in a `"use client"` file. Only `NEXT_PUBLIC_*` values are safe in the browser.
- **Stop adding features at 3:30 PM.** After that: demo data, phone testing, backup video, pitch.

## Deploying (once, by Sanjay)

1. `vercel login`, then `vercel link` in this folder (or import the repo at vercel.com/new).
2. Add every value from `.env.local` under **Vercel → Project → Settings → Environment Variables**.
3. Push to `main`. Vercel builds and gives the live URL.

## Useful commands

```bash
npm run dev     # local dev server
npm run build   # production build: run before pushing big changes
npm run lint    # lint
ngrok http 3000 # public URL for webhooks (WhatsApp/Telegram/Razorpay) to your laptop
```
