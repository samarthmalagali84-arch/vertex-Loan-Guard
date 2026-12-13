# BorrowBeacon Phase 1 — Dataset & Regulatory Resource Audit

**Generated:** 2026-12-13  
**Manifest:** [phase1_sources_manifest.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/datasets/ai_expansion/manifests/phase1_sources_manifest.csv)

## 1. Audited Agreement Analyzer Resources
| Resource | Location | Size | SHA-256 | License | Commercial Suitability & Usage |
|---|---|---:|---|---|---|
| **RBI Digital Lending Directions, 2025** (`RBI/2025-26/36`, May 8, 2025) | `new dataset/36NT8C402BE7C2A349E0BFFF3C526668CD7A.pdf` (copied & indexed to [rbi_digital_lending_directions_2025.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/knowledge_base/lender_policies/rbi_digital_lending_directions_2025.md)) | 1,120,752 B (24 pages) | `2dd838cf9bcb58f27bec0c0f5485cf1c764ad238454dea8c9041516375d2321b` | Official RBI Public Circular | **Allowed.** Primary regulatory baseline for KFS, APR, cooling-off, penal charges, data consent, and GRO rules. |
| **CUAD** | `new dataset/cuad-main.zip` | 18,631,181 B | `7644655012aea1c5ff2e531253971c901bc3016112bc5ab094b1330bfad2729e` | CC BY 4.0 | Permitted with attribution; US SEC commercial contract domain (reference/research only, not Indian retail lending contracts). |
| **ContractNLI** | `new dataset/contract-nli.zip` (613 entries) | 65,362,913 B | `e03fc77bbf8b53e2976a250e81d8a294bc3d5e5fb014521e477dee9340d6287b` | CC BY 4.0 | Permitted with attribution; NDA span-entailment domain. |
| **ACORD** | `new dataset/acord-main.zip` (114 queries, `corpus.jsonl`) | 3,127,906 B | `a618d620ea656ecd6226741db6ef840bab2e95511353abe2b88d0cdb04ec82f8` | MIT License | Permitted; commercial precedent retrieval reference. |
| **Existing RBI KFS / 2022 Directions / Ombudsman KB** | `knowledge_base/lender_policies/` & `knowledge_base/consumer_protection/` | Preserved | Preserved | Public RBI circulars | Preserved & FTS5-indexed (`56` active RAG chunks across `8` markdown files). |
| **Indian Loan Agreement Eval Fixtures** | `datasets/ai_expansion/evaluation/agreement_eval_set.json` | 6 scenarios | Local curated fixture | Original BorrowBeacon test fixtures | Covers compliant KFS, missing APR, compounded penal interest, third-party flow waivers, scanned OCR PDF, and prompt-injection defense. |

## 2. Audited Privacy Detective Resources
| Resource | Location | Size | SHA-256 | License | Commercial Suitability & Restriction |
|---|---|---:|---|---|---|
| **PrivacyQA (EMNLP 2019)** *(was missing in `new dataset/` -> downloaded from official GitHub)* | `datasets/ai_expansion/privacy_detective/privacyqa/` | Archive (`master.zip`), `policy_test_data.csv`: 22,409,457 B | `191124af2217e653ac6e7bf7394e1104a093895b173abbe1fec14801899a33a5` | **MIT License** | Permitted; evaluated offline retrieval relevance (`120` PrivacyQA queries). |
| **FSDK (FB-SDK-Settings v1.0)** | `new dataset/FSDK.zip` (`Frida_FB_analysis.csv`) | 4,637,964 B | `1cda1a3924c2450ba1b1ba0925c4847e2639a6f6322e763e37ca4827232ab707` | **CC BY 4.0** | Permitted with attribution; Android third-party SDK telemetry context (`6,000+` apps). |
| **OPP-115 Annotation Corpus v1.0** | `new dataset/OPP-115_v1_0.zip` + `new dataset/OPP-115 Corpus Database License.pdf` | 99,101,239 B | `305ccb1dddaaab5e12f49decf8b132844eb7fd31fce284650d77213e5d3e37e2` | **CMU Non-Exclusive License** | **NON-COMMERCIAL / RESTRICTED.** License prohibits incorporating any portion into a commercial product or service. Kept untouched for reference only; zero OPP-115 excerpts shipped in production runtime. |
| **MAPP Bilingual Corpus** | `new dataset/MAPP_Corpus.zip` (640 entries) | 2,293,746 B | `0b512e200a04dc26b234e2dbc612c05b8d53558f2e00cbf29385dc0f41b8a0fa` | **CMU Research / CC BY-NC spirit** | **NON-COMMERCIAL / RESTRICTED.** Commercial license requires contacting Prof. Norman Sadeh (`sadeh@cs.cmu.edu`). Kept untouched; not shipped in production runtime. |
| **Privacy Law Corpus v2.0** | `new dataset/privacy_law_corpus-main.zip` (3,358 entries incl. India IT Act & Rules 2011) | 1,042,481,850 B | `95a66c5e6f17d3f0ca9aeaaad0e5ba10a715992dd19c13fdf142387a3bf32201` | CC BY-NC-SA 2.0 (corpus metadata) | Restricted corpus packaging; not bundled at runtime. |

## 3. Duplicates & Other Workspace Assets Noted
- Duplicate archive inside `new dataset/`: `tranco_XNGVN-1m.csv (1).zip` (`9,665,795` B, SHA-256 `4010fd5c1a78ce6829ca32cecd564d5be99ef45ec3928ad63b41842cc45f0f05`) is an exact duplicate of `tranco_XNGVN-1m.csv.zip`. Neither was deleted per preservation rule A.8.
- Phase 2 reference materials present inside `new dataset/`: `NIST.IR.8387.pdf`, `stix-2.1-interop-v1.0.pdf`, `taxii-v2.1-os.pdf`, `tranco_XNGVN-1m.csv.zip`.
- Unrelated circular inside `new dataset/`: `DEALINGINRUPEEINTERESTRATEDERIVATIVEPRODUCTSA7E7D3DFC3074657A497E0A237BD391B.pdf` (`1` page RBI Rupee Interest Rate Derivative cover PDF; excluded from loan-agreement rules).
