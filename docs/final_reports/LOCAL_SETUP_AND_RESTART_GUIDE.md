# Local Setup & Restart Guide — BorrowBeacon

## Currently Running Local Servers
Both local processes are active right now:
- **Frontend & Unified API Proxy:** `http://localhost:3000` (`pnpm dev`)
- **Express Backend Server:** `http://localhost:3050` (`node backend/server.js`)

## New & Upgraded Routes Ready to Inspect
- **Agreement Analyzer:** `http://localhost:3000/agreement-analyzer`
- **Privacy Detective:** `http://localhost:3000/privacy-detective`
- **Cybercrime Evidence Vault:** `http://localhost:3000/evidence-vault` *(requires sign-in)*
- **Personal Threat History:** `http://localhost:3000/threat-history` *(requires sign-in)*
- **Scam Watch (Threat Radar):** `http://localhost:3000/scam-watch`
- **Relationship Graph:** `http://localhost:3000/relationship-graph`
- **Emergency Assistant:** `http://localhost:3000/emergency`
- **Scam Awareness Training:** `http://localhost:3000/awareness-training`

## Clean Manual Restart Commands (Windows PowerShell)
```powershell
# 1. Optional: Run additive migrations cleanly (already applied 001–004)
pnpm db:migrate

# 2. Start Express backend on port 3050
node backend/server.js

# 3. Start Next.js frontend on port 3000 (separate terminal)
pnpm dev
```

## Optional Test & Benchmark Commands
```powershell
node backend/tests/ai_expansion_complete.test.js
node backend/tests/phase1_security_and_eval.test.js
node backend/tests/scannerx_message_call_regression.test.js
.\.venv\Scripts\python.exe ml_engine/test_ml_engine.py
.\.venv\Scripts\python.exe scripts/evaluate_phase1_rag_and_privacyqa.py
npx tsc --noEmit
pnpm build
```
