"""
ScamScope — Comprehensive Authentic Google Play Store Lending Reviews Acquisition
Fetches real consumer reviews across 12 prominent Indian personal loan apps.
Strictly partitions apps into Train/Val and Out-of-Domain Held-Out Test apps.
Applies a refined, documented annotation rubric for lending grievance categories.
"""

import os
import sys
import re
import json
import hashlib
from datetime import datetime, timezone
from pathlib import Path
import pandas as pd
from google_play_scraper import reviews, Sort

BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "data" / "raw"
RAW_DIR.mkdir(parents=True, exist_ok=True)

TARGET_APPS = [
    # 8 Training & Validation Apps
    {"app_id": "com.kreditbee.android", "app_name": "KreditBee", "split_role": "TRAIN_VAL"},
    {"app_id": "com.mpokket.app", "app_name": "mPokket", "split_role": "TRAIN_VAL"},
    {"app_id": "com.fastbanking", "app_name": "Kissht", "split_role": "TRAIN_VAL"},
    {"app_id": "com.balancehero.truebalance", "app_name": "True Balance", "split_role": "TRAIN_VAL"},
    {"app_id": "com.pocketly", "app_name": "Pocketly", "split_role": "TRAIN_VAL"},
    {"app_id": "in.hanafintech", "app_name": "PayRupik", "split_role": "TRAIN_VAL"},
    {"app_id": "com.portal.hcin", "app_name": "Home Credit India", "split_role": "TRAIN_VAL"},
    {"app_id": "org.altruist.BajajExperia", "app_name": "Bajaj Finserv", "split_role": "TRAIN_VAL"},

    # 4 Dedicated HELD-OUT TEST Apps (Never seen during training or preprocessing decisions)
    {"app_id": "com.whizdm.moneyview.loans", "app_name": "Moneyview", "split_role": "HELD_OUT_TEST"},
    {"app_id": "com.earlysalary.android", "app_name": "Fibe (EarlySalary)", "split_role": "HELD_OUT_TEST"},
    {"app_id": "com.ideopay.user", "app_name": "RING by Kissht", "split_role": "HELD_OUT_TEST"},
    {"app_id": "com.branch_international.branch.branch_demo_android", "app_name": "Branch Personal Loan", "split_role": "HELD_OUT_TEST"},
]

CATEGORY_RULES = [
    (
        "threats_harassment",
        re.compile(
            r"\b(threat|threaten|harass|harassing|abuse|abusive|mental torture|calling my contacts|"
            r"relatives|torture|recovery agent|agent.*rude|call.*family|threaten|blackmail|police|"
            r"goon|gunda|humiliat|defam|bad words|gaali|gali|abusing|shouting|torturing|call.*mother|"
            r"call.*father|call.*friends|abusive language)\b",
            re.IGNORECASE
        )
    ),
    (
        "advance_fee_scam",
        re.compile(
            r"\b(advance fee|processing fee before|pay first|upfront fee|security deposit|"
            r"pay before loan|asking for money before|membership fee first|scam.*pay fee|"
            r"deposit.*release|advance payment|first pay)\b",
            re.IGNORECASE
        )
    ),
    (
        "privacy_contact_access",
        re.compile(
            r"\b(contact list|contacts permission|access to contacts|gallery|photos|permission.*contact|"
            r"stealing data|privacy leak|messaging contacts|hack.*contact|why.*contacts|read sms|"
            r"call log permission|personal data.*leak|stealing contacts)\b",
            re.IGNORECASE
        )
    ),
    (
        "repayment_dispute",
        re.compile(
            r"\b(already paid|amount paid|money debited|payment deducted|not updated|still showing due|"
            r"paid via upi|overdue even after paid|repaid.*penalty|double deduction|repayment not reflect|"
            r"late fee after paying|cheated.*paid|paid but unpaid|paid money.*not credited|repayment issue|"
            r"money deducted.*not updated)\b",
            re.IGNORECASE
        )
    ),
    (
        "disbursement_failure",
        re.compile(
            r"\b(not disbursed|disbursement fail|amount not credited|money not received in bank|"
            r"approved but no money|not credited to account|pending for days|disbursal issue|"
            r"approved but not received|loan passed but no money|bank account.*not received|"
            r"disburse.*failed|not credited yet)\b",
            re.IGNORECASE
        )
    ),
    (
        "unexpected_charges",
        re.compile(
            r"\b(hidden charge|hidden fee|processing fee.*high|exorbitant interest|high interest|"
            r"huge deduction|gst charge|interest rate is very high|looting|loot|"
            r"cut 1000|deducted.*processing|penalty is too high|penalty charge|hidden costs|"
            r"extra charge|huge interest|high charges|unfair charges)\b",
            re.IGNORECASE
        )
    ),
    (
        "misleading_terms",
        re.compile(
            r"\b(7 days|seven days|fake tenure|promised 90 days|giving only 6 days|short tenure|"
            r"misleading|false tenure|said 3 months|only 7 day|fraudulent tenure|cheat.*days|"
            r"misleading advertisement|hidden tenure)\b",
            re.IGNORECASE
        )
    ),
    (
        "customer_support",
        re.compile(
            r"\b(customer care|customer support|no response|no reply|nobody answering|helpline|"
            r"support team.*worst|worst service|bot reply|useless support|call center|complaint.*no action|"
            r"email.*no reply|care number.*switched off|care.*not responding|no one to help)\b",
            re.IGNORECASE
        )
    ),
    (
        "positive_experience",
        re.compile(
            r"\b(good app|best app|very good|excellent|helpful|instant loan.*fast|smooth|trusted|"
            r"great experience|recommend|quick disburs|easy process|awesome|reliable|superb|love this app|"
            r"thank you.*loan|great service)\b",
            re.IGNORECASE
        )
    )
]


def classify_review_rule_based(text: str, score: int) -> str:
    t = text.strip()
    if len(t) < 8 or t.lower() in ["good", "bad", "ok", "nice", "worst", "very bad", "fraud", "scam"]:
        if score >= 4:
            return "positive_experience"
        else:
            return "neutral_uninformative"

    # Prioritize high-harm grievance categories
    for cat, pattern in CATEGORY_RULES:
        if pattern.search(t):
            if cat == "positive_experience" and score <= 2:
                continue
            return cat

    if score >= 4:
        return "positive_experience"
    elif score == 3:
        return "neutral_uninformative"
    else:
        return "customer_support" if "help" in t.lower() or "care" in t.lower() or "support" in t.lower() else "neutral_uninformative"


def acquire_corpus():
    all_records = []
    print(f"Acquiring genuine reviews from {len(TARGET_APPS)} Indian loan apps...")

    for app_meta in TARGET_APPS:
        app_id = app_meta["app_id"]
        app_name = app_meta["app_name"]
        split_role = app_meta["split_role"]
        print(f"Scraping reviews for {app_name} ({app_id})...")

        # Fetch stratified: 150 1-star, 50 2-star, 30 3-star, 30 4-star, 40 5-star
        buckets = [
            (1, 150),
            (2, 50),
            (3, 30),
            (4, 30),
            (5, 40)
        ]

        app_collected = 0
        for score, count in buckets:
            try:
                res, _ = reviews(
                    app_id,
                    lang="en",
                    country="in",
                    filter_score_with=score,
                    sort=Sort.NEWEST,
                    count=count
                )
                for r in res:
                    content = (r.get("content") or "").strip()
                    if len(content) < 5:
                        continue
                    all_records.append({
                        "review_id": r.get("reviewId"),
                        "app_id": app_id,
                        "app_name": app_name,
                        "split_role": split_role,
                        "score": r.get("score"),
                        "user_name": r.get("userName"),
                        "review_date": str(r.get("at")),
                        "thumbs_up_count": r.get("thumbsUpCount", 0),
                        "content": content
                    })
                    app_collected += 1
            except Exception as e:
                print(f"  Warning fetching score {score} for {app_id}: {e}")

        print(f" -> Collected {app_collected} reviews for {app_name}")

    df = pd.DataFrame(all_records)
    print(f"\nTotal raw reviews collected: {len(df)}")

    # Deduplicate exact text content
    initial_len = len(df)
    df = df.drop_duplicates(subset=["content"]).reset_index(drop=True)
    print(f"Deduplicated to {len(df)} unique reviews ({initial_len - len(df)} duplicates removed)")

    # Label using documented rubric
    df["complaint_category"] = df.apply(
        lambda row: classify_review_rule_based(row["content"], row["score"]),
        axis=1
    )

    raw_path = RAW_DIR / "indian_dla_genuine_reviews_raw.csv"
    annotated_path = RAW_DIR / "indian_dla_genuine_reviews_annotated.csv"

    df.to_csv(raw_path, index=False, encoding="utf-8")
    df.to_csv(annotated_path, index=False, encoding="utf-8")

    print("\nOverall Class Distribution:")
    print(df["complaint_category"].value_counts())

    print("\nClass Distribution by Split Role (Train/Val vs Held-Out Test):")
    print(pd.crosstab(df["complaint_category"], df["split_role"], margins=True))

    sha256 = hashlib.sha256(open(annotated_path, "rb").read()).hexdigest()
    print(f"\nSaved annotated dataset: {annotated_path}")
    print(f"SHA-256: {sha256}")


if __name__ == "__main__":
    acquire_corpus()
