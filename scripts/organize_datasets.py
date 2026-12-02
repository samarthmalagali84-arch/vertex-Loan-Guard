import os
import shutil

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"

# 1. Structure definitions
dirs_to_create = [
    "datasets/android_malware/drebin",
    "datasets/android_malware/androzoo",
    "datasets/android_malware/cicmaldroid2020",
    "datasets/android_malware/findroid",
    "datasets/sms_spam/uci_sms",
    "datasets/phishing_urls/phishtank",
    "datasets/imported",
    "datasets/manifests",
    "datasets/reports",
    "knowledge_base/rbi",
    "knowledge_base/cybercrime",
    "knowledge_base/lender_policies",
    "knowledge_base/consumer_protection",
    "ml_engine/training",
    "ml_engine/models",
    "ml_engine/evaluation"
]

for d in dirs_to_create:
    os.makedirs(os.path.join(workspace, d), exist_ok=True)
print("Created directory structure for datasets/, knowledge_base/, and ml_engine/.")

# Safe copy function (only copies if destination doesn't exist or is older)
def safe_copy(src, dst):
    if os.path.exists(src):
        if not os.path.exists(dst):
            shutil.copy2(src, dst)
            print(f"  Copied: {os.path.basename(src)} -> {dst}")
        else:
            print(f"  Already exists at destination: {dst}")

# 2. Populate datasets/android_malware/drebin/
print("\n--- Populating Drebin ---")
drebin_src = os.path.join(workspace, "ml_engine", "data", "raw", "drebin_215_genuine_android_malware.csv")
drebin_cat_src = os.path.join(workspace, "ml_engine", "data", "raw", "drebin_features_categories.csv")
safe_copy(drebin_src, os.path.join(workspace, "datasets/android_malware/drebin/drebin_215_genuine_android_malware.csv"))
safe_copy(drebin_cat_src, os.path.join(workspace, "datasets/android_malware/drebin/drebin_features_categories.csv"))

# Drebin README
drebin_readme = os.path.join(workspace, "datasets/android_malware/drebin/README.md")
with open(drebin_readme, "w", encoding="utf-8") as f:
    f.write("""# DREBIN Android Malware Dataset (215 Features)
- **Source:** Technische Universität Braunschweig / TU Berlin (https://drebin.mlsec.org/)
- **Total Samples:** 15,036 applications (9,476 Benign, 5,560 Malware)
- **Features:** 215 binary static analysis features (critical permissions, API calls, intents)
- **Malware Families:** 179 distinct families (e.g., FakeDoc, Plankton, DroidKungFu, GinMaster)
- **Raw APK Note:** Full binary APK samples require academic institutional access request.
""")

# 3. Populate datasets/android_malware/findroid/
print("\n--- Populating Findroid ---")
findroid_base = os.path.join(workspace, "ml_engine/data/raw/third_party/findroid_bd_400/findroid-bd-400-master")
safe_copy(os.path.join(findroid_base, "database/findroid.db"), os.path.join(workspace, "datasets/android_malware/findroid/findroid.db"))
safe_copy(os.path.join(findroid_base, "data/releases/v1.0.0/findroid_bd_v1.0.0_dataset.csv"), os.path.join(workspace, "datasets/android_malware/findroid/findroid_bd_v1.0.0_dataset.csv"))
safe_copy(os.path.join(findroid_base, "data/releases/v1.0.0/findroid_bd_v1.0.0_label.csv"), os.path.join(workspace, "datasets/android_malware/findroid/findroid_bd_v1.0.0_label.csv"))
safe_copy(os.path.join(findroid_base, "data/releases/v1.0.0/findroid_bd_v1.0.0_manifest.json"), os.path.join(workspace, "datasets/android_malware/findroid/findroid_bd_v1.0.0_manifest.json"))

# 4. Populate datasets/sms_spam/uci_sms/
print("\n--- Populating UCI SMS ---")
uci_src_dir = os.path.join(workspace, "datasets/imported/sms_spam_collection")
safe_copy(os.path.join(uci_src_dir, "SMSSpamCollection"), os.path.join(workspace, "datasets/sms_spam/uci_sms/SMSSpamCollection"))
safe_copy(os.path.join(uci_src_dir, "readme"), os.path.join(workspace, "datasets/sms_spam/uci_sms/readme.txt"))
safe_copy(os.path.join(workspace, "incoming_datasets/sms+spam+collection.zip"), os.path.join(workspace, "datasets/sms_spam/uci_sms/sms_spam_collection.zip"))

# 5. Populate datasets/phishing_urls/phishtank/
print("\n--- Populating PhishTank ---")
pt_src = os.path.join(workspace, "datasets/downloads/phishtank_online_valid.csv")
safe_copy(pt_src, os.path.join(workspace, "datasets/phishing_urls/phishtank/phishtank_online_valid.csv"))
with open(os.path.join(workspace, "datasets/phishing_urls/phishtank/README.md"), "w", encoding="utf-8") as f:
    f.write("""# PhishTank Live Valid Phishing Feed
- **Source:** http://data.phishtank.com/data/online-valid.csv
- **Format:** CSV (phish_id, url, phish_detail_url, submission_time, verified, verification_time, online, target)
- **Total Verified URLs:** 42,758 verified active phishing links
- **Licence:** Open Developer Feed (Attribution required)
- **Use Case:** Threat intelligence, URL tokenization, lexical security classifiers
""")

# 6. Populate knowledge_base/
print("\n--- Populating Knowledge Base ---")
auth_dir = os.path.join(workspace, "ml_engine/data/authoritative")
safe_copy(os.path.join(auth_dir, "rbi_dla_registry.json"), os.path.join(workspace, "knowledge_base/rbi/rbi_dla_registry.json"))
safe_copy(os.path.join(auth_dir, "rbi_regulated_lenders.json"), os.path.join(workspace, "knowledge_base/rbi/rbi_regulated_lenders.json"))
safe_copy(os.path.join(auth_dir, "rbi_sachet_alerts.json"), os.path.join(workspace, "knowledge_base/rbi/rbi_sachet_alerts.json"))

cyber_src = os.path.join(workspace, "ml_engine/data/processed/indian_cyber_scam.csv")
safe_copy(cyber_src, os.path.join(workspace, "knowledge_base/cybercrime/indian_cyber_scam.csv"))

caller_src = os.path.join(workspace, "ml_engine/data/processed/caller_spam/caller_threat_intelligence.csv")
safe_copy(caller_src, os.path.join(workspace, "knowledge_base/cybercrime/caller_threat_intelligence.csv"))

# Knowledge Base policies
with open(os.path.join(workspace, "knowledge_base/lender_policies/rbi_digital_lending_directions_2022.md"), "w", encoding="utf-8") as f:
    f.write("""# RBI Digital Lending Directions (September 2022) — Key Compliance Rules
1. **Direct Disbursement:** Loan disbursal and repayments must occur exclusively between bank accounts of borrower and Regulated Entity (RE), never via third-party LSP/DLAs.
2. **Key Fact Statement (KFS):** REs must provide a standardized KFS prior to execution of loan contract detailing Annual Percentage Rate (APR), recovery fees, and cooling-off period.
3. **No Automatic Credit Limit Increases:** Automatic enhancement of credit limits without explicit consent is strictly prohibited.
4. **Data Privacy & Device Access:** Mobile lending apps may only request one-time access to camera/microphone for KYC. No access to contacts, call logs, SMS, or external storage is permitted.
5. **Grievance Redressal Officer (GRO):** Prominently publish nodal GRO contact on website and mobile app storefronts.
""")

with open(os.path.join(workspace, "knowledge_base/consumer_protection/recovery_harassment_guidelines.md"), "w", encoding="utf-8") as f:
    f.write("""# Consumer Protection & Anti-Harassment Protocols
1. **Fair Practices Code:** Recovery agents may not call borrowers before 08:00 hrs or after 19:00 hrs.
2. **Prohibition of Intimidation:** Use of abusive language, physical threats, contacting relatives, morphing photographs, or sending fake legal notices violates Section 383 IPC / Bharatiya Nyaya Sanhita.
3. **Helpline & Reporting:** Direct victims to National Cybercrime Helpline (1930) and cybercrime.gov.in.
""")

print("\nFinished populating organized dataset and knowledge base directories!")
