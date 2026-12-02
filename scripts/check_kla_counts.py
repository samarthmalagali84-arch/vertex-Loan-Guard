import json

with open("ml_engine/data/raw/third_party/killerloanapps/killerloanapps-main/data/apps.json", "r", encoding="utf-8") as f:
    apps = json.load(f)
    print("apps.json items:", len(apps), "type:", type(apps))
    if isinstance(apps, list) and len(apps) > 0:
        print("sample app keys:", list(apps[0].keys()))

with open("ml_engine/data/raw/third_party/killerloanapps/killerloanapps-main/data/scores.json", "r", encoding="utf-8") as f:
    scores = json.load(f)
    print("scores.json items:", len(scores), "type:", type(scores))
    if isinstance(scores, dict):
        print("sample score keys:", list(scores.keys())[:5])
