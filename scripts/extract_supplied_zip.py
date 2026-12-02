import os
import shutil
import hashlib
import zipfile
import urllib.request
import json
import ssl

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"
incoming_dir = os.path.join(workspace, "incoming_datasets")
os.makedirs(incoming_dir, exist_ok=True)

user_upload_zip = r"C:\Users\Samarthsm\.gemini\antigravity\brain\a6c55b21-ba90-4b2b-a918-60a20e1a1044\.user_uploaded\media_1795443169420_fe1144b9.zip"
target_zip = os.path.join(incoming_dir, "sms+spam+collection.zip")

if not os.path.exists(target_zip):
    shutil.copy2(user_upload_zip, target_zip)
    print(f"Copied uploaded ZIP to: {target_zip}")

# Calculate SHA-256
def sha256_file(filepath):
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(8192):
            h.update(chunk)
    return h.hexdigest()

zip_sha256 = sha256_file(target_zip)
zip_size = os.path.getsize(target_zip)
print(f"File: sms+spam+collection.zip")
print(f"Size: {zip_size} bytes ({zip_size/1024:.2f} KB)")
print(f"SHA-256: {zip_sha256}")

# Check ZIP integrity
try:
    with zipfile.ZipFile(target_zip, 'r') as zf:
        corrupt = zf.testzip()
        if corrupt is not None:
            print(f"ZIP Integrity Error: Corrupt file inside: {corrupt}")
        else:
            print("ZIP Integrity Check: PASSED (No corrupt files)")
            print("\nInternal Directory Structure:")
            for info in zf.infolist():
                print(f"  - {info.filename} ({info.file_size} bytes, compressed: {info.compress_size} bytes)")
except Exception as e:
    print(f"Error opening ZIP: {e}")

# Phase 2: Extract into datasets/imported/sms_spam_collection/
imported_dir = os.path.join(workspace, "datasets", "imported", "sms_spam_collection")
os.makedirs(imported_dir, exist_ok=True)

extracted_files = []
total_extracted_size = 0

with zipfile.ZipFile(target_zip, 'r') as zf:
    for member in zf.infolist():
        target_path = os.path.join(imported_dir, member.filename)
        # Avoid zip slip
        if not os.path.abspath(target_path).startswith(os.path.abspath(imported_dir)):
            continue
        if member.is_dir():
            os.makedirs(target_path, exist_ok=True)
        else:
            os.makedirs(os.path.dirname(target_path), exist_ok=True)
            with zf.open(member) as source, open(target_path, "wb") as target:
                shutil.copyfileobj(source, target)
            f_size = os.path.getsize(target_path)
            f_sha = sha256_file(target_path)
            extracted_files.append((member.filename, f_size, f_sha))
            total_extracted_size += f_size

print(f"\nExtracted {len(extracted_files)} files to {imported_dir} (Total size: {total_extracted_size} bytes)")
for fn, sz, sh in extracted_files:
    print(f"  Extracted: {fn} ({sz} bytes, SHA256: {sh[:16]}...)")

# Inspect README if present
readme_path = os.path.join(imported_dir, "readme")
if os.path.exists(readme_path):
    print("\n--- README PREVIEW ---")
    with open(readme_path, "r", encoding="utf-8", errors="ignore") as f:
        print(f.read()[:1000])

# Inspect SMSSpamCollection
data_path = os.path.join(imported_dir, "SMSSpamCollection")
if os.path.exists(data_path):
    print("\n--- SMSSpamCollection Analysis ---")
    ham_count = 0
    spam_count = 0
    with open(data_path, "r", encoding="utf-8", errors="ignore") as f:
        lines = f.readlines()
        print(f"Total lines: {len(lines)}")
        for l in lines:
            if l.startswith("ham\t"):
                ham_count += 1
            elif l.startswith("spam\t"):
                spam_count += 1
    print(f"Labels: ham={ham_count}, spam={spam_count}, total labeled={ham_count+spam_count}")
