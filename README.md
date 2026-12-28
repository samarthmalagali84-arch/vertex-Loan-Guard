# Borrow Becon

**"Expose Risk. Preserve Evidence."**

## PURPOSE
ScamScope is an evidence-oriented digital-finance scam exposure platform. It brings together app metadata, Android security signals, historical corpora, and review evidence so users can investigate suspicious lending services without mistaking a risk score for a proven allegation.

The name **ScamScope** was chosen because it describes the product's real purpose better than a lender-focused name: it scopes scam exposure, makes evidence visible, and avoids suggesting that unverified reports are adjudicated facts. ScamScope is an independent educational/technical prototype and is not affiliated with or endorsed by the Reserve Bank of India or any government authority. Final loan approval, pricing, and eligibility are determined by the lender.

## DATA PROVENANCE
The integrated corpora are tagged by provenance:
- **FinDroid-BD-400:** real third-party Android fintech/malware benchmark (MIT).
- **KillerLoanApps:** live and historical third-party storefront evidence and risk signals. Scores are not fraud verdicts, and the archive does not disclose a license.
- **MH-100K:** historical third-party Android malware benchmark (CC BY 4.0).

No third-party service is contacted by the local integration pipeline, and report entries remain clearly labeled as unproven unless corroborated evidence exists.

## TECHNOLOGY
- HTML
- CSS
- JavaScript
- Node.js
- Express
- SQLite

## RUN
Double-click:
`start.bat`

## MANUAL
```bash
npm install
npm start
```

## DEMO MODE
Enabled by default. (See `.env` or `.env.example`).
When ON, it uses deterministic demo data.

## DATABASE
Local SQLite database stored in `data/loanguard.db`.

## ADMIN
Demo credentials:
- Username: `admin`
- Password: `admin`

## IMPORTANT
This is a college prototype and is not an RBI/government application.
