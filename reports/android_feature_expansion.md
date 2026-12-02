# VERTEX — Android Static APK Feature Expansion & Evasion-Resistant Architecture

**Plan Version:** 2.0.0  
**Target Subsystem:** Android APK File Security Scanner (Model C Candidate V2)  
**Author:** VERTEX Mobile Malware Reverse Engineering & Threat Research Group  
**Reference Document:** [reports/android_feature_expansion.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/android_feature_expansion.md)  

---

## 1. Problem Statement: Limitations of the 26-Permission Model

The Phase 3 Independent Audit demonstrated that the V1 Android Permissions Classifier (`ml_engine/models/production/android_malware/`), which relies strictly on 26 binary permission flags:
1. **Suffers from Sparse Representation:** Common utilities (flashlights, simple tools) request minimal permissions, while hundreds of predatory loan apps request identical sets (`READ_CONTACTS`, `READ_SMS`, `READ_PHONE_STATE`), resulting in a 46.55% duplication rate in the training matrix.
2. **Blind to Evasive Malware Architectures:** Modern predatory loan apps and banking droppers evade permission-only classifiers by:
   - Requesting minimal permissions at installation, then dynamically prompting users for accessibility access (`BIND_ACCESSIBILITY_SERVICE`) to silently read screen content.
   - Using screen overlays (`SYSTEM_ALERT_WINDOW`) to hijack touch events and phish bank credentials.
   - Bundling secondary payload APKs (`REQUEST_INSTALL_PACKAGES`).
   - Querying all installed apps (`QUERY_ALL_PACKAGES`) to detect installed banking apps or anti-malware tools.

---

## 2. Expanded 64-Dimensional Feature Architecture

The V2 candidate pipeline expands the static analysis engine from 26 binary permission flags to a multi-layered 64-dimensional feature schema:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   V2 64-DIMENSIONAL APK STATIC FEATURE MATRIX                          │
├───────────────────┬──────────────┬───────────────────────────────┬─────────────────────────────────────┤
│ Feature Category  │ Count / Dims │ Extracted Attributes          │ Threat Detection Capability         │
├───────────────────┼──────────────┼───────────────────────────────┼─────────────────────────────────────┤
│ 1. Dangerous      │ 20 features  │ CONTACTS, SMS, CALL_LOG,      │ Identifies classic debt recovery    │
│    Permissions    │              │ FINE_LOCATION, RECORD_AUDIO,  │ extortion data harvesting vectors.  │
│                   │              │ CAMERA, READ_MEDIA_IMAGES     │                                     │
├───────────────────┼──────────────┼───────────────────────────────┼─────────────────────────────────────┤
│ 2. Special / High │ 12 features  │ SYSTEM_ALERT_WINDOW,          │ Catches droppers, screen overlay    │
│    Privilege Flags│              │ BIND_ACCESSIBILITY_SERVICE,   │ phishing, and background app        │
│                   │              │ REQUEST_INSTALL_PACKAGES,     │ enumeration.                        │
│                   │              │ QUERY_ALL_PACKAGES, DEVICE_ADM│                                     │
├───────────────────┼──────────────┼───────────────────────────────┼─────────────────────────────────────┤
│ 3. Manifest       │ 16 features  │ usesCleartextTraffic,         │ Flags unencrypted HTTP leakage,     │
│    Configuration  │              │ debuggable=true, allowBackup, │ developer backdoors, exported       │
│    & Security     │              │ exported activities ratio,    │ vulnerable IPC components.          │
│                   │              │ exported receivers ratio      │                                     │
├───────────────────┼──────────────┼───────────────────────────────┼─────────────────────────────────────┤
│ 4. Behavioral &   │ 16 features  │ (CONTACTS + SMS + PHONE_STATE)│ Mathematical interaction terms that │
│    Co-occurrence  │              │ (OVERLAY + ACCESSIBILITY)     │ heavily penalize known predatory    │
│    Synergies      │              │ total_permissions_requested   │ debt harassment combinations.       │
└───────────────────┴──────────────────────────────────────────────┴─────────────────────────────────────┘
```

---

## 3. Data Integration: Mining Drebin-215, TUANDROMD & Findroid

To train the V2 candidate model with genuine diversity and avoid synthetic sparsity:

1. **Drebin-215 Integration:**
   - Source: [datasets/android_malware/drebin/drebin_215_genuine_android_malware.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/datasets/android_malware/drebin/drebin_215_genuine_android_malware.csv) (15,036 APK rows).
   - Maps intent filters, hardware features (camera, gps, telephony), and suspicious API call traces directly into the 64-feature vector.
2. **TUANDROMD Integration:**
   - Source: [ml_engine/data/raw/tuandromd_permissions/TUANDROMD.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/data/raw/tuandromd_permissions/TUANDROMD.csv) (4,465 apps, 241 features).
   - Provides verified benign baseline samples from clean Google Play applications, eliminating the benign-sample scarcity of V1.
3. **Findroid SQLite Ground Truth:**
   - Source: [datasets/android_malware/findroid/findroid.db](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/datasets/android_malware/findroid/findroid.db) (311 verified predatory loan apps).
   - Extracts exact behavioral footprints of predatory Chinese and Indian loan syndicates (e.g., specific Chinese tracking SDKs like `umeng`, `alipay_sdk`, and aggressive contact scrapers).

---

## 4. O(1) Pre-Computed Hash Whitelist & Blacklist

To maximize scanning speed and reduce server CPU overhead:
- **Instant Blacklist Match:** Before parsing manifest XML or evaluating ML weights, `apkRoutes.js` computes the SHA-256 hash of the uploaded `.apk`. If the hash exists in the Findroid or MH-100K malicious signature table, it immediately returns:
  ```json
  {
    "verdict": "CONFIRMED_MALWARE",
    "threat_score": 100,
    "confidence": 1.0,
    "match_source": "FINDROID_PREDATORY_SYNDICATE_DATABASE",
    "known_family": "Findroid.PredatoryLoan.A"
  }
  ```
- **Instant Whitelist Match:** If the hash matches an authentic verified bank application (SBI YONO, HDFC MobileBanking, KreditBee official), it returns `VERIFIED_AUTHENTIC` without running ML inference.
