import os

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"
skip = {"node_modules", ".next", ".git"}

drebin_matches = []
findroid_matches = []

for root, dirs, files in os.walk(workspace):
    dirs[:] = [d for d in dirs if d not in skip]
    for f in files:
        fl = f.lower()
        if "drebin" in fl:
            drebin_matches.append(os.path.join(root, f))
        if "findroid" in fl:
            findroid_matches.append(os.path.join(root, f))
    for d in dirs:
        dl = d.lower()
        if "drebin" in dl:
            drebin_matches.append(os.path.join(root, d))
        if "findroid" in dl:
            findroid_matches.append(os.path.join(root, d))

print(f"Drebin matches found: {len(drebin_matches)}")
for m in drebin_matches:
    print("  Drebin:", os.path.relpath(m, workspace))

print(f"\nFindroid matches found: {len(findroid_matches)}")
for m in findroid_matches:
    print("  Findroid:", os.path.relpath(m, workspace))
