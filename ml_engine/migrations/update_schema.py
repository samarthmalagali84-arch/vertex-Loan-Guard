import sqlite3
from pathlib import Path

db_path = Path("data/loanguard.db")
conn = sqlite3.connect(db_path)
c = conn.cursor()
c.execute("PRAGMA table_info(user_reports)")
cols = [r[1] for r in c.fetchall()]
print("Existing columns:", cols)

new_columns = [
    ("phone_hash", "TEXT"),
    ("evidence_type", "TEXT DEFAULT 'UNSPECIFIED'"),
    ("duplicate_count", "INTEGER DEFAULT 0")
]

for col, col_type in new_columns:
    if col not in cols:
        print(f"Adding column {col}...")
        c.execute(f"ALTER TABLE user_reports ADD COLUMN {col} {col_type}")

c.execute("CREATE INDEX IF NOT EXISTS idx_user_reports_phone ON user_reports(phone_hash)")
conn.commit()

c.execute("PRAGMA table_info(user_reports)")
updated = [r[1] for r in c.fetchall()]
print("Updated columns:", updated)
conn.close()
