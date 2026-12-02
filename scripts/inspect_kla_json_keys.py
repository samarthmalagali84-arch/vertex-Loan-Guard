import json

with open("ml_engine/data/raw/third_party/killerloanapps/killerloanapps-main/data/apps.json", "r", encoding="utf-8") as f:
    apps = json.load(f)
    print("apps.json keys:", list(apps.keys()))
    for k in apps:
        val = apps[k]
        if isinstance(val, list):
            print(f"  key '{k}': list with {len(val)} items")
            if len(val) > 0 and isinstance(val[0], dict):
                print(f"    sample item keys: {list(val[0].keys())}")
        elif isinstance(val, dict):
            print(f"  key '{k}': dict with {len(val)} keys")
        else:
            print(f"  key '{k}': {val}")
