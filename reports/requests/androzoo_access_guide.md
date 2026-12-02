# ANDROZOO ACCESS & API INTEGRATION GUIDE

**Source:** SnT, University of Luxembourg  
**Official Access Portal:** https://androzoo.uni.lu/access  
**Official Homepage:** https://androzoo.uni.lu/  

---

## 1. What is AndroZoo?
AndroZoo is an academic research repository containing over **23+ million Android APKs**, collected from Google Play, AnZhi, AppChina, F-Droid, and other app markets. Each APK is systematically analyzed by multiple antivirus engines via VirusTotal.

For the **VERTEX** project, AndroZoo provides an authoritative, large-scale source of both benign Play Store applications and predatory/malicious financial APKs.

---

## 2. Official Access Requirements & Protocol

To access the AndroZoo download server and daily metadata feeds, researchers must obtain an individual API key.

### Eligibility Criteria:
1. **Academic Affiliation:** Access is reserved for researchers, faculty members, and students affiliated with recognized universities or research laboratories.
2. **Institutional Email:** Requests sent from generic commercial providers (e.g., `@gmail.com`, `@yahoo.com`) are typically rejected. You must provide an institutional email (e.g., `.edu`, `.ac.in`, `.org`).
3. **Usage Agreement:** You must formally agree not to redistribute APKs and to cite the canonical reference:
   > Kevin Allix, Tegawendé F. Bissyandé, Jacques Klein, and Yves Le Traon. *"AndroZoo: Collecting Millions of Android Apps for the Research Community"*, Mining Software Repositories (MSR), 2016.

---

## 3. Step-by-Step Instructions for the Student / Researcher

1. **Visit the Registration Portal:**
   Navigate to [https://androzoo.uni.lu/access](https://androzoo.uni.lu/access).
2. **Fill out the Access Request Form:**
   - **Full Name:** Enter your real name as listed in university records.
   - **Affiliation:** Enter your department and university name (e.g., *Department of Computer Science & Engineering, [University Name]*).
   - **Email:** Provide your official student/faculty institutional email.
   - **Research Project Description:**
     > *"We are developing VERTEX (LoanGuard AI), an academic research project studying predatory loan applications, mobile malware threats, and unauthorized permission abuse in Android financial software. We intend to use AndroZoo metadata (SHA256, package name, market, VirusTotal detection scores) and a targeted subset of financial APKs to benchmark static threat analysis algorithms."*
3. **Submit the Form:**
   After submission, the SnT administration will review your request (typically within 24 to 72 hours).
4. **Receive Your API Key:**
   You will receive an email containing a 64-character hexadecimal API Key (e.g., `ANDROZOO_API_KEY=abcdef0123...`).

---

## 4. Secure API Key Storage (Zero-Leak Policy)

Per VERTEX security standards:
- **Never commit your API key to Git.**
- **Never hardcode the key in Python scripts or client code.**

Add the key to your local `.env` file (which is git-ignored):
```env
ANDROZOO_API_KEY=your_actual_64_char_key_here
```

---

## 5. Official API Usage Reference

### A. Download APK Metadata List:
AndroZoo publishes a complete, regularly updated CSV file indexing all APKs:
```bash
# Downloads latest mapping (sha256, pkg_name, vercode, vt_detection, markets)
curl -O https://androzoo.uni.lu/static/lists/latest.csv.gz
```

### B. Download a Single APK by SHA-256 (Safe Static Analysis):
```bash
curl -O "https://androzoo.uni.lu/api/download?apikey=${ANDROZOO_API_KEY}&sha256=${TARGET_SHA256}"
```

### C. Programmatic Python Client Template (`scripts/fetch_androzoo_sample.py`):
```python
import os
import requests
from dotenv import load_dotenv

load_dotenv()
API_KEY = os.getenv("ANDROZOO_API_KEY")

def download_apk(sha256_hash, output_dir="datasets/android_malware/androzoo/samples"):
    if not API_KEY:
        raise ValueError("ANDROZOO_API_KEY is not configured in .env")
    
    os.makedirs(output_dir, exist_ok=True)
    url = f"https://androzoo.uni.lu/api/download?apikey={API_KEY}&sha256={sha256_hash}"
    out_file = os.path.join(output_dir, f"{sha256_hash}.apk")
    
    response = requests.get(url, stream=True)
    if response.status_code == 200:
        with open(out_file, "wb") as f:
            for chunk in response.iter_content(chunk_size=8192):
                f.write(chunk)
        print(f"Downloaded: {out_file}")
    else:
        print(f"Failed to download {sha256_hash}: Status {response.status_code}")
```
