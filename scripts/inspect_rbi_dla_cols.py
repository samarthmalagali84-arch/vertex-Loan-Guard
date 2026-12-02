import os
import sys
import json
import sqlite3
import csv

canon_db = "data/loanguard.db"
conn = sqlite3.connect(canon_db)
cur = conn.cursor()
cur.execute("PRAGMA table_info(rbi_dla_directory);")
cols = cur.fetchall()
print("rbi_dla_directory columns:")
for c in cols:
    print(" ", c[1], c[2])

cur.execute("SELECT * FROM rbi_dla_directory LIMIT 2;")
rows = cur.fetchall()
print("Sample rows:")
for r in rows:
    print(" ", r)

conn.close()
