import os
import urllib.request
import hashlib
import json
import ssl
from datetime import datetime

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

downloads_dir = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI\datasets\downloads"
os.makedirs(downloads_dir, exist_ok=True)

def sha256_file(filepath):
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(8192):
            h.update(chunk)
    return h.hexdigest()

results = {}

# A. UCI SMS Spam Collection
print("=== A. UCI SMS Spam Collection ===")
uci_url = "https://archive.ics.uci.edu/static/public/228/sms+spam+collection.zip"
uci_target = os.path.join(downloads_dir, "uci_sms_spam_collection.zip")

try:
    req = urllib.request.Request(uci_url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
    print(f"Downloading from: {uci_url} ...")
    with urllib.request.urlopen(req, context=ctx, timeout=30) as resp, open(uci_target, "wb") as out:
        out.write(resp.read())
    sz = os.path.getsize(uci_target)
    sh = sha256_file(uci_target)
    print(f"  Success: Downloaded {sz} bytes, SHA256: {sh}")
    results["uci_sms"] = {
        "status": "DOWNLOADED",
        "url": uci_url,
        "date": datetime.utcnow().isoformat(),
        "size_bytes": sz,
        "sha256": sh,
        "path": uci_target,
        "license": "CC BY 4.0 / Open for Research"
    }
except Exception as e:
    print(f"  UCI download error: {e}")
    results["uci_sms"] = {"status": "FAILED", "error": str(e), "url": uci_url}

# B. PhishTank Developer Feed
print("\n=== B. PhishTank Developer Feed ===")
pt_url = "http://data.phishtank.com/data/online-valid.csv"
pt_target = os.path.join(downloads_dir, "phishtank_online_valid.csv")

try:
    # PhishTank requires a descriptive User-Agent
    req = urllib.request.Request(pt_url, headers={"User-Agent": "phishtank/vertex-loan-safety-audit"})
    print(f"Downloading PhishTank feed from: {pt_url} ...")
    with urllib.request.urlopen(req, context=ctx, timeout=45) as resp, open(pt_target, "wb") as out:
        out.write(resp.read())
    sz = os.path.getsize(pt_target)
    sh = sha256_file(pt_target)
    print(f"  Success: Downloaded {sz} bytes ({sz/(1024*1024):.2f} MB), SHA256: {sh}")
    results["phishtank"] = {
        "status": "DOWNLOADED",
        "url": pt_url,
        "date": datetime.utcnow().isoformat(),
        "size_bytes": sz,
        "sha256": sh,
        "path": pt_target,
        "license": "PhishTank Developer License (Free attribution required, personal/research use)"
    }
except Exception as e:
    print(f"  PhishTank download error: {e}")
    results["phishtank"] = {"status": "FAILED", "error": str(e), "url": pt_url}

# C. CICMalDroid2020 Inspection
print("\n=== C. CICMalDroid2020 Inspection ===")
cic_url = "https://www.unb.ca/cic/datasets/maldroid-2020.html"
try:
    req = urllib.request.Request(cic_url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
    print(f"Inspecting UNB CIC page: {cic_url} ...")
    with urllib.request.urlopen(req, context=ctx, timeout=30) as resp:
        html = resp.read().decode("utf-8", errors="ignore")
    print(f"  Fetched {len(html)} bytes from UNB CIC.")
    
    # Check for download links or forms
    import re
    links = re.findall(r'href=[\'"]?([^\'" >]+)', html)
    dataset_links = [l for l in links if any(k in l.lower() for k in ["download", "dataset", "maldroid", "zip", "csv"])]
    print(f"  Relevant links found on page: {len(dataset_links)}")
    for l in dataset_links[:10]:
        print(f"    - {l}")
    
    # UNB typically requires filling a request form for dataset access
    requires_agreement = "request" in html.lower() or "agreement" in html.lower() or "form" in html.lower()
    print(f"  Access condition analysis: Requires research request form = {requires_agreement}")
    
    results["cicmaldroid2020"] = {
        "status": "INSPECTED_ACCESS_CONDITIONS",
        "url": cic_url,
        "date": datetime.utcnow().isoformat(),
        "requires_academic_request": True,
        "license": "UNB Canadian Institute for Cybersecurity Research License (Non-commercial research only)",
        "links": dataset_links[:5]
    }
except Exception as e:
    print(f"  CICMalDroid2020 inspection error: {e}")
    results["cicmaldroid2020"] = {"status": "FAILED", "error": str(e), "url": cic_url}

with open(os.path.join(downloads_dir, "acquisition_log.json"), "w") as f:
    json.dump(results, f, indent=2)

print("\nAcquisition log saved to datasets/downloads/acquisition_log.json")
