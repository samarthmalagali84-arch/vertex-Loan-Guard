# VERTEX / LoanGuard-AI — Neon PostgreSQL & Vercel Deployment Guide

## 1. Architecture Overview

- **Frontend & Serverless API Bridge**: Next.js 16 (App Router).
  - On **Vercel**, `/api/[...slug]` (`src/app/api/[...slug]/route.ts`) runs the Express API directly inside Node.js Serverless Functions unless `BACKEND_INTERNAL_URL` is configured to point to a separate Express host.
  - `/api/contact` is handled natively by `src/app/api/contact/route.ts`.
  - In local development (`npm run dev`), `next.config.ts` proxies `/api/*` (except `/api/contact`) to `http://127.0.0.1:3050` (unless `USE_INTEGRATED_API=true`).
- **Database Dialects**:
  - **Production (`NODE_ENV=production`)**: Strictly uses **Neon PostgreSQL** via `DATABASE_URL` (`pg` connection pool + TLS). Fails immediately with an explicit error if `DATABASE_URL` is missing, placeholder, or sets `DB_CLIENT=sqlite` — never falls back silently to SQLite.
  - **Local Development (`NODE_ENV=development`)**: Uses Neon PostgreSQL if `DATABASE_URL` is set (and `DB_CLIENT` is not `sqlite`), or falls back explicitly to local SQLite (`data/loanguard.db`) when `DB_CLIENT=sqlite` or `DATABASE_URL` is unset.

---

## 2. Provisioning & Migrating Neon PostgreSQL

1. Create a PostgreSQL database project on Neon (`https://console.neon.tech`).
2. Copy the TLS connection string (`postgresql://...`) from the Neon dashboard (keep `sslmode=require`).
3. Add `DATABASE_URL` locally in `.env` at the repository root (ignored by Git):

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST.neon.tech/neondb?sslmode=require
```

> Never commit `.env` or real credentials to Git. `.env.example` contains safe placeholders only.

4. Preview local SQLite row counts without connecting to Neon:
   ```bash
   node scripts/migrate_sqlite_to_neon.js --dry-run
   ```
5. Run versioned Neon schema migrations (`001_initial_schema`, `002_sync_legacy_and_columns`):
   ```bash
   pnpm run db:migrate
   ```
6. Import existing canonical local SQLite data (`data/loanguard.db`) into Neon idempotently:
   ```bash
   pnpm run db:import-sqlite
   ```
7. Index regulatory Markdown knowledge base chunks for PostgreSQL full-text search (`knowledge_base_chunks`):
   ```bash
   node scripts/index_knowledge_base_rag.js --force
   ```

---

## 3. Deploying to Vercel

This repository is pre-configured for single-project Vercel deployment via `vercel.json`, `next.config.ts`, and `src/app/api/[...slug]/route.ts`.

1. Import the GitHub repository (`vertex-Loan-Guard`) in Vercel (or deploy from the project root with `vercel`).
2. Set the required **Environment Variables** in Vercel Project Settings (`Production` & `Preview`):

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | **Yes** | Neon PostgreSQL TLS connection string (`postgresql://...sslmode=require`) |
| `GEMINI_API_KEY` | Recommended | Gemini live AI research and chat synthesis |
| `GROQ_API_KEY` | Recommended | Multilingual voice speech recognition (Whisper) |
| `GEMINI_DAILY_SOFT_LIMIT` | Optional (`15`) | Daily Gemini request soft budget |
| `RESEND_API_KEY` | Optional | Contact form email delivery (`/api/contact`) |
| `BACKEND_INTERNAL_URL` | Optional | Only set if hosting `backend/server.js` separately (otherwise Vercel uses integrated `/api/[...slug]`) |
| `PYTHON_ML_SERVICE_URL` | Optional (Recommended for full ML routes) | External Python ML FastAPI (`ml_engine/service.py`) URL; required on Node-only Vercel serverless functions for `/api/analyze`, `/api/messages/scan`, `/api/apk/scan`, and `/api/calls/check` (which otherwise fall back to local Python spawning), while `/api/scans`, `/api/lenders/*`, `/api/chat`, and `/api/trust/*` run natively in Node.js |

3. Build & Install settings (already matched in `vercel.json`):
   - **Framework Preset**: Next.js
   - **Install Command**: `pnpm install`
   - **Build Command**: `pnpm run build`
4. Verify deployment after deploy:
   - Open `https://<your-vercel-domain>/api/health` -> expect `"status":"ok","database":"connected","dialect":"postgres"`.
   - Open `https://<your-vercel-domain>/` -> verify the white navigation, blue-to-violet hero gradient, illustrative safety report preview, live scan action, and white sections below.

---

## 4. Running Locally Before Pushing

```bash
# TypeScript + Next.js production build
pnpm run typecheck
pnpm run build

# Test integrated single-server Next.js + API mode (no separate port 3050 needed)
USE_INTEGRATED_API=true pnpm start -p 3000
```
