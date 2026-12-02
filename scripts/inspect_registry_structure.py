import json

with open("ml_engine/models/registry.json", "r", encoding="utf-8") as f:
    reg = json.load(f)

print("Registry top keys:", list(reg.keys()))
models = reg.get("models", [])
print(f"Models type: {type(models)}, count: {len(models)}")
for m in models:
    print(" ", m.get("model_id"), "active:", m.get("active_version"), "candidate:", m.get("candidate_version"))
