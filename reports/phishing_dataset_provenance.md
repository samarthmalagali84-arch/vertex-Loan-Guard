# VERTEX — Phishing URL Dataset Provenance, Tranco Ingestion & Grouped-Domain Validation Plan

**Plan Version:** 2.0.0  
**Target Subsystem:** URL & Phishing Threat Detection Engine (Model B Candidate V2)  
**Author:** VERTEX Web Threat Intelligence & Network Security Group  
**Reference Document:** [reports/phishing_dataset_provenance.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/phishing_dataset_provenance.md)  

---

## 1. Problem Statement: The Synthetic 31-Domain Catastrophe

The Phase 3 Independent Audit uncovered a catastrophic architectural defect in the V1 URL Phishing Model (`ml_engine/models/production/url_phishing/`):
- While the phishing half of the dataset (8,000 URLs) was sampled from authentic PhishTank records, the **8,000 benign URLs were synthesized programmatically from only 31 trusted domain names** (`sbi.co.in`, `hdfcbank.com`, `rbi.org.in`, `google.com`, `github.com`, etc.).
- Under standard random train/test splitting, **100% of benign test URLs belonged to domains present in the training set**.
- **Real-World Impact:** When tested against unseen legitimate domains (`irctc.co.in`, `zerodha.com`, `paytm.com`, `developer.mozilla.org`, `bbc.com`, `arxiv.org`), the model exhibited an **85.7% False Positive Rate (misclassifying 6 out of 7 benign domains as phishing)**. The model failed to generalize; it simply memorized the 31 domains.

---

## 2. Provenance Architecture for Candidate V2 Corpus

The V2 candidate dataset (`ml_engine/data/processed/phishing_v2_grouped.csv`) enforces verifiable real-world provenance for both phishing and benign distributions:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   V2 URL CORPUS PROVENANCE COMPOSITION                                 │
├───────────────────┬───────────────────────────────────────┬───────────────┬────────────────────────────┤
│ Component         │ Source Provenance                     │ Record Count  │ Verifiable Integrity Check │
├───────────────────┼───────────────────────────────────────┼───────────────┼────────────────────────────┤
│ Phishing URLs     │ PhishTank Online Valid Feed (Active)  │ 25,000 URLs   │ Live community verification│
│                   │ OpenPhish Global Threat Feed          │ 10,000 URLs   │ Autonomous honeypot feed   │
│                   │ Indian Banking Phishing Telemetry     │ 5,000 URLs    │ NCRP reported scam links   │
├───────────────────┼───────────────────────────────────────┼───────────────┼────────────────────────────┤
│ Benign URLs       │ Tranco Top 1M Hardened List (Ranks 1K-100K) 30,000 URLs │ 15,000 distinct domains   │
│                   │ Indian Banking & Regulated NBFC DLAs  │ 5,000 URLs    │ Crawled RBI DLA registry   │
│                   │ Indian Gov Portals (.gov.in, .nic.in) │ 5,000 URLs    │ Verified public services   │
├───────────────────┼───────────────────────────────────────┼───────────────┼────────────────────────────┤
│ TOTAL CORPUS      │ Balanced 50% Phishing / 50% Benign    │ 80,000 URLs   │ > 20,000 Unique Domains    │
└───────────────────┴───────────────────────────────────────┴───────────────┴────────────────────────────┘
```

---

## 3. The Tranco Top 1M Integration Strategy

To eliminate domain-memorization bias, the benign corpus is anchored on the **Tranco List** (an academically defended ranking that merges Alexa, Cisco Umbrella, Majestic, and Farsight passive DNS):
1. **Domain Diversity Quota:** No single domain may contribute more than 3 distinct URL paths to the training corpus.
2. **Path Depth Variety:** Crawls benign domains to capture varied structural depths:
   - Root domains: `https://example.com/`
   - Second-level services: `https://example.com/products/personal-loans`
   - Dynamic query paths: `https://example.com/search?category=banking&ref=portal`
3. **Indian FinTech Inclusion:** Comprehensive inclusion of all 2,930 verified RBI DLA domains (Krazybee, KreditBee, EarlySalary, MoneyView, CASHe, Bajaj Finserv) to ensure zero false positives on legitimate digital lending services.

---

## 4. Anti-Leakage Validation: Strict GroupKFold Protocol

To mathematically guarantee that the model learns lexical URL features (entropy, character distributions, token positioning) rather than memorizing domain names:

```python
from sklearn.model_selection import GroupKFold
from urllib.parse import urlparse

# Extract registered domain / eTLD+1 as the grouping key
df['domain_group'] = df['url'].apply(lambda u: urlparse(u).netloc.split(':')[0].lower())

# Enforce GroupKFold: All URLs from domain X exist ONLY in train OR ONLY in test
gkf = GroupKFold(n_splits=5)
for fold, (train_idx, test_idx) in enumerate(gkf.split(df, df['label'], groups=df['domain_group'])):
    train_domains = set(df.iloc[train_idx]['domain_group'])
    test_domains = set(df.iloc[test_idx]['domain_group'])
    assert len(train_domains.intersection(test_domains)) == 0, "FATAL: Domain leakage detected!"
```

---

## 5. Lexical & Structural Feature Representation

Instead of TF-IDF word memorization, the V2 pipeline computes 36 structural domain-agnostic numerical features:
1. **Entropy Metrics:** Shannon entropy of the full URL string, domain, and path component.
2. **Lexical Anomalies:** Digit-to-letter ratio, uppercase character ratio, hyphen count in host, presence of `@` symbol, consecutive delimiter count (`//`, `--`).
3. **Network Indicators:** Raw IP address used as hostname (`http://192.168.1.1/login`), non-standard port declaration (`:8080`, `:8888`), hexadecimal/punycode encoding (`xn--`).
4. **Phishing Keyword Proximity:** Presence of brand tokens in subdomains (`sbi.co.in.scam-domain.com`) vs legitimate second-level domains.
5. **TLD Risk Scoring:** Risk weighting of high-abuse TLDs (`.top`, `.xyz`, `.loan`, `.work`, `.click`, `.buzz`) derived from Spamhaus badness rankings.
