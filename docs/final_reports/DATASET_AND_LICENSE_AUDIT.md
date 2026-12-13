# Dataset & License Audit Report

## Existing & Expansion Datasets Audited
| Resource | Path | License / Terms | Usage Status in Runtime |
| :--- | :--- | :--- | :--- |
| **RBI Digital Lending Directions, 2025 (Official Circular)** | `datasets/ai_expansion/agreement_analyzer/rbi_regulations/36NT8C402BE7C2A349E0BFFF3C526668CD7A.pdf` | Public official RBI regulatory circular | **Active:** Indexed in `knowledge_base/` & RAG for Agreement Analyzer / Privacy Detective / BB-AI |
| **PrivacyQA (EMNLP)** | `datasets/ai_expansion/privacy_detective/privacyqa/PrivacyQA_EMNLP-master/data/policy_test_data.csv` | MIT License | **Active:** Retrieval evaluation benchmark (`Recall@5` & `MRR`) in `scripts/evaluate_phase1_rag_and_privacyqa.py` |
| **FSDK (Android SDKs / Trackers)** | `new dataset/FSDK.zip` (referenced in audit) | CC-BY-4.0 | **Audit Cataloged:** Ad/analytics SDK taxonomy concepts inform Privacy Detective SDK checks |
| **OPP-115 / MAPP / Privacy Law Corpus** | `new dataset/` research archives | Non-commercial / academic license restrictions | **Restricted / Excluded from commercial runtime** (respected strictly per licensing guardrails) |
| **Findroid BD-400 SQLite DB** | `datasets/android_malware/findroid/findroid.db` | Academic mobile security corpus | **Active:** Read-only hash/package IOC matching (`THIRD_PARTY_THREAT_INTEL`) |
| **MH-100K IOC Index** | `ml_engine/data/processed/android_security/mh_100k_ioc_index.json` | Derived IOC index (15,902 VT>=5 hashes + 13,478 packages) | **Active:** Fast APK signature & package checks in ScannerX+ & Scam Watch |
| **PhishTank Online Valid Snapshot** | `datasets/phishing_urls/phishtank/phishtank_online_valid.csv` | Public PhishTank feed snapshot | **Active:** Domain lookup in Scam Watch (`THIRD_PARTY_THREAT_INTEL`) |
| **RBI Sachet Alerts** | `ml_engine/data/authoritative/rbi_sachet_alerts.json` | Public statutory caution advisories | **Active:** Authoritative alerts (`OFFICIALLY_CONFIRMED`) |
| **RBI DLA Directory** | `data/loanguard.db` table `rbi_dla_directory` | Official public NBFC/Bank DLA disclosures | **Active:** Identity & Graph baseline checks |
| **Caller Threat Intelligence & Cybercrime CSVs** | `knowledge_base/cybercrime/` | Project knowledge base | **Active:** Pattern hints & 1930 guidance |

## Optional External Feeds (Graceful Degraded Mode)
- `URLHAUS_AUTH_KEY` and `THREATFOX_AUTH_KEY` are optional external API credentials not currently set in `.env`. Scam Watch documents this transparently in `/api/scam-watch/feed` and runs cleanly without crashing or fabricating external feed items.
