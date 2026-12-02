# VERTEX — Recovery Harassment & Cyber Extortion Annotation Guidelines

**Guideline Version:** 2.0.0  
**Target Subsystem:** Recovery Harassment & Threat Intelligence NLP Engine (Model D Candidate V2)  
**Author:** VERTEX Legal Engineering, Consumer Protection & NLP Ethics Group  
**Reference Document:** [reports/harassment_annotation_guidelines.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/harassment_annotation_guidelines.md)  

---

## 1. Regulatory Context & Legal Ground Truth

To resolve the synthetic template memorization flaws identified in the Phase 3 audit, annotators must evaluate communications against the strict statutory framework governing digital lending in India:

1. **RBI Guidelines on Recovery Agents (Circular DOR.ORG.REC.65/21.04.158/2022-23):**
   - **Permitted Calling Hours:** Strictly between **8:00 AM and 7:00 PM**. Any calling outside these hours constitutes a per se regulatory violation.
   - **Prohibited Behavior:** Regulated Entities (REs) and their Lending Service Providers (LSPs) / recovery agents shall not resort to intimidation, harassment (verbal or physical), public shaming, calling borrowers' relatives/friends, or posting threatening messages on social media.
2. **Criminal Law Provisions (BNS / IPC):**
   - **Criminal Intimidation (Section 503 / 506):** Threatening injury to person, reputation, or property with intent to cause alarm.
   - **Word, Gesture or Act Intended to Insult Modesty (Section 509):** Specifically weaponized by predatory loan apps morphed photo syndicates.

---

## 2. Three-Tier Classification Taxonomy

Annotators must classify transcripts, messages, and dialogue snippets into one of three distinct classes:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   RECOVERY & THREAT CLASSIFICATION TAXONOMY                            │
├───────────────┬───────────────────────────────┬────────────────────────────────────────────────────────┤
│ Class Label   │ Category Name                 │ Specific Qualifying Indicators                         │
├───────────────┼───────────────────────────────┼────────────────────────────────────────────────────────┤
│ Class 0       │ Legitimate Debt Servicing &   │ • Professional, polite tone.                           │
│               │ Due Process Reminder          │ • States exact loan ID, NBFC name, and outstanding.    │
│               │                               │ • Provides nodal grievance officer contact.            │
│               │                               │ • Refers matter to formal civil arbitration/Lok Adalat.│
│               │                               │ • Respects statutory 8 AM – 7 PM time window.          │
├───────────────┼───────────────────────────────┼────────────────────────────────────────────────────────┤
│ Class 1       │ Unlawful Recovery Harassment  │ • Threatens to call contact list / relatives / boss.   │
│               │ (RBI Regulatory Violation)    │ • Profanity, verbal abuse, insults, shouting.          │
│               │                               │ • Threats of social media defamation or morphed photos.│
│               │                               │ • Calling outside permitted hours (late night/morning).│
│               │                               │ • Threatening immediate physical home invasion.        │
├───────────────┼───────────────────────────────┼────────────────────────────────────────────────────────┤
│ Class 2       │ Cybercrime Extortion &        │ • Impersonating Police, CBI, ED, Cyber Cell, or TRAI.  │
│               │ "Digital Arrest" Fraud        │ • Claiming parcel contains drugs / contraband.         │
│               │                               │ • Threatening arrest via Skype / WhatsApp video call.  │
│               │                               │ • Demanding money transfer to "RBI safe account".      │
└───────────────┴───────────────────────────────┴────────────────────────────────────────────────────────┘
```

---

## 3. Strict Annotation Rules for Disambiguation

### Rule 1: Never Flag Based on Isolated Brand or Legal Terms
- **CRITICAL ANTI-OVERFITTING RULE:** Mentioning words like `"Police"`, `"Court"`, `"Legal Notice"`, `"Amazon"`, `"Airtel"`, or `"Advocate"` does NOT make an utterance extortion.
  - *Example A (Class 0 - Legitimate):* `"Dear Customer, an arbitration notice has been filed regarding overdue EMI on Loan #8921. Please consult your legal counsel."` -> **LABEL: 0**
  - *Example B (Class 1 - Harassment):* `"Tera legal notice police leke aayegi, teri family ke samne tujhe nanga karenge."` -> **LABEL: 1**

### Rule 2: Distinction Between Legal Consequences vs Physical / Defamatory Threats
- Legitimate recovery agents are legally entitled to inform borrowers that failure to repay may result in a formal civil suit or an adverse report to CIBIL / Experian.
- A statement is only **Class 1 (Harassment)** if it threatens extrajudicial harm:
  - Threatening physical violence.
  - Threatening to circulate photos or contact people on the borrower's phonebook.
  - Using obscene, sexually derogatory, or casteist abuse.

### Rule 3: The "Digital Arrest" Invariant
- **Rule of Law Invariant:** Indian law enforcement agencies (State Police, CBI, ED, NIA, Delhi Police) **NEVER conduct arrests via Skype or WhatsApp video calls**, and **NEVER demand payment of "verification funds" to a bank account**.
- Any communication claiming that the recipient is under "digital arrest" or requiring them to stay on a video call until they transfer funds is **automatically Class 2 (Cybercrime Extortion)**.

---

## 4. Quality Control & Annotator Consensus

1. **Dual Independent Review:** Every dialogue sample must be reviewed by two independent annotators.
2. **Disagreement Resolution:** In the event of conflicting labels, a third legal specialist performs tie-breaking arbitration.
3. **Inter-Annotator Agreement (IAA) Gate:** Minimum Cohen's Kappa score of **0.85** is required for any batch before ingestion into `ml_engine/data/processed/harassment_v2.csv`.
4. **PII Masking Requirement:** All borrower names, agent names, phone numbers, and bank details must be sanitized before labeling.
