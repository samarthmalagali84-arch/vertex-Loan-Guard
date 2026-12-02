import os
import glob

for p in glob.glob("**/apps.json", recursive=True):
    print("Found apps.json at:", p, "size:", os.path.getsize(p))

for p in glob.glob("**/scores.json", recursive=True):
    print("Found scores.json at:", p, "size:", os.path.getsize(p))
