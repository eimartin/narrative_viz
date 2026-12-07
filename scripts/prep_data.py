"""
prep_data.py — turn steam.csv into the three small JSON files the page needs.

Usage:
    python prep_data.py path/to/steam.csv  [output_folder]

Outputs (in output_folder, default ./data):
    histogram.json    developers per catalog-size bin (step 1)
    composition.json  release-order mix of all games vs. top games, plus cutoff variants (step 2)
    sankey.json       release order -> price -> playtime paths, games with playtime data only (step 3)
    releases.json     games released per month, 2006-2018, with Steam policy events (intro chart)

Definitions (keep these identical everywhere on the page and in the write-up):
    developer      first name listed in the `developer` column (blank -> "Unknown developer")
    catalog size   number of games that developer has in the dataset
    release order  rank of a game's release date among its developer's games (1 = first game on Steam);
                   same-day ties are broken by dataset row order
    owners         lower end of the SteamSpy range, e.g. "1000000-2000000" -> 1,000,000
    playtime       average_playtime / 60 hours; 0 means "no data", not zero hours
    price          GBP (£), the original (non-sale) price at the time the data was collected
    review score   positive / (positive + negative)
    top games      reach      = 1M+ owners
                   engagement = average playtime 20+ hours
                   approval   = 95%+ positive with 500+ reviews ("Overwhelmingly Positive")
"""
import json
import sys
from pathlib import Path

import pandas as pd

SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("steam.csv")
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("data")
OUT.mkdir(parents=True, exist_ok=True)

# ---------- load + derived fields ----------
d = pd.read_csv(SRC)
d["developer"] = d["developer"].fillna("Unknown developer")
d["dev"] = d["developer"].str.split(";").str[0]
d["owners_low"] = d["owners"].str.split("-").str[0].astype(int)
d["hours"] = d["average_playtime"] / 60                    # 0 = missing
d["reviews"] = d["positive_ratings"] + d["negative_ratings"]
d["pct_pos"] = d["positive_ratings"] / d["reviews"]       # NaN when no reviews
d["release_date"] = pd.to_datetime(d["release_date"], errors="coerce")
d["order"] = d.groupby("dev")["release_date"].rank(method="first")

catalog = d["dev"].value_counts()                          # games per developer
d["catalog"] = d["dev"].map(catalog)

ORDER = ["1st game", "2nd game", "3rd–4th", "5th or later"]
d["order_group"] = pd.cut(d["order"], [0, 1, 2, 4, float("inf")], labels=ORDER)

TOP = {
    "reach":      {"label": "Most-owned games",   "measure": "Reach",      "rule": "1 million+ owners",                     "mask": d["owners_low"] >= 1_000_000},
    "engagement": {"label": "Most-played games",  "measure": "Engagement", "rule": "20+ hours played on average",           "mask": d["hours"] >= 20},
    "approval":   {"label": "Highest-rated games", "measure": "Approval",  "rule": "Overwhelmingly Positive (95%+, 500+ reviews)", "mask": (d["pct_pos"] >= 0.95) & (d["reviews"] >= 500)},
}

def mix(mask=None):
    s = d if mask is None else d[mask]
    counts = s["order_group"].value_counts().reindex(ORDER).fillna(0).astype(int)
    return {"total": int(counts.sum()), "counts": counts.tolist()}

# ---------- step 1: histogram of developers by catalog size (doubling bins) ----------
BINS = [0, 1, 2, 4, 8, 16, float("inf")]
BIN_LABELS = ["1", "2", "3–4", "5–8", "9–16", "17+"]
dev_bins = pd.cut(catalog, BINS, labels=BIN_LABELS).value_counts().reindex(BIN_LABELS)
game_bins = pd.cut(d["catalog"], BINS, labels=BIN_LABELS).value_counts().reindex(BIN_LABELS)
histogram = {
    "totalDevelopers": int(catalog.size),
    "totalGames": int(len(d)),
    "bins": [{"label": l, "developers": int(dev_bins[l]), "games": int(game_bins[l])} for l in BIN_LABELS],
}
# click-a-bar examples: each bin's 3 most-owned games, one per developer (ties broken by number of reviews)
d["bin"] = pd.cut(d["catalog"], BINS, labels=BIN_LABELS)
ranked = d.sort_values(["owners_low", "reviews"], ascending=False)
for b in histogram["bins"]:
    top = ranked[ranked["bin"] == b["label"]].drop_duplicates("dev").head(3)
    b["examples"] = [{"name": r["name"], "dev": r["dev"], "owners": int(r["owners_low"])} for _, r in top.iterrows()]

# ---------- step 2: release-order composition, all games vs. top games ----------
composition = {
    "groups": ORDER,
    "rows": [{"key": "all", "label": "All games", "measure": "For comparison", "rule": "every game in the dataset", **mix()}]
          + [{"key": k, "label": v["label"], "measure": v["measure"], "rule": v["rule"], **mix(v["mask"])} for k, v in TOP.items()],
    # robustness check: share of top games that were first games under other cutoffs
    "cutoffs": [
        {"measure": "reach", "rule": r, "total": int(m.sum()), "firstShare": round(float(d.loc[m, "order"].eq(1).mean()), 3)}
        for r, m in [("500k+ owners", d.owners_low >= 5e5), ("1M+ owners", d.owners_low >= 1e6),
                     ("2M+ owners", d.owners_low >= 2e6), ("5M+ owners", d.owners_low >= 5e6)]
    ] + [
        {"measure": "engagement", "rule": r, "total": int(m.sum()), "firstShare": round(float(d.loc[m, "order"].eq(1).mean()), 3)}
        for r, m in [("10+ hours", d.hours >= 10), ("20+ hours", d.hours >= 20), ("50+ hours", d.hours >= 50)]
    ] + [
        {"measure": "approval", "rule": r, "total": int(m.sum()), "firstShare": round(float(d.loc[m, "order"].eq(1).mean()), 3)}
        for r, m in [("90%+ positive, 500+ reviews", (d.pct_pos >= .90) & (d.reviews >= 500)),
                     ("95%+ positive, 500+ reviews", (d.pct_pos >= .95) & (d.reviews >= 500)),
                     ("95%+ positive, 100+ reviews", (d.pct_pos >= .95) & (d.reviews >= 100))]
    ],
}

# ---------- step 3: Sankey, release order -> price -> playtime (games with playtime data) ----------
# Prices in the dataset are in GBP: the original (non-sale) price when the data was collected (May 2019).
PRICE = ["Free", "£0.01–4.99", "£5–9.99", "£10–19.99", "£20+"]
PLAY = ["Under 1 hr", "1–5 hrs", "5–20 hrs", "20–100 hrs", "100+ hrs"]
p = d[d["hours"] > 0].copy()
p["price_group"] = pd.cut(p["price"], [-1, 0, 4.99, 9.99, 19.99, float("inf")], labels=PRICE)
p["play_group"] = pd.cut(p["hours"], [0, 1, 5, 20, 100, float("inf")], labels=PLAY, include_lowest=True)

nodes = [{"id": g, "column": 0} for g in ORDER] + [{"id": x, "column": 1} for x in PRICE] + [{"id": x, "column": 2} for x in PLAY]
# One record per full path (release order, price, playtime). The page draws each path as two link
# segments, so clicking ANY node can highlight exactly the games that pass through it.
paths = []
for g in ORDER:
    for x in PRICE:
        for y in PLAY:
            v = int(((p.order_group == g) & (p.price_group == x) & (p.play_group == y)).sum())
            if v: paths.append({"order": g, "price": x, "play": y, "value": v})
sankey = {"totalGames": int(len(p)), "groups": ORDER, "prices": PRICE, "playtimes": PLAY, "nodes": nodes, "paths": paths}

# ---------- releases.json: games released per month, Jan 2006 - Dec 2018 (context chart) ----------
# 2019 is excluded because the data ends in May 2019 and its months are incomplete.
months = pd.period_range("2006-01", "2018-12", freq="M")
per_month = d["release_date"].dt.to_period("M").value_counts().reindex(months, fill_value=0)
avg3 = per_month.rolling(3, center=True, min_periods=1).mean()
releases = {
    "months": [{"month": str(m), "games": int(v), "avg": round(float(a), 1)} for m, v, a in zip(months, per_month, avg3)],
    "events": [{"date": "2012-08", "label": "Greenlight launches", "detail": "Players vote games onto Steam"},
               {"date": "2017-06", "label": "Steam Direct replaces Greenlight", "detail": "Anyone can publish for a $100 fee"}],
}

for name, obj in [("histogram", histogram), ("composition", composition), ("sankey", sankey), ("releases", releases)]:
    # explicit UTF-8: on Windows the default is cp1252, which breaks the en dashes in labels like "3rd–4th"
    (OUT / f"{name}.json").write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")

# ---------- validation: these must match the page text ----------
first = composition["rows"]
checks = {
    "games": len(d) == 27075,
    "developers": catalog.size == 16565,
    "one-game developers 76%": round(dev_bins["1"] / catalog.size * 100) == 76,
    "first games 61% of all": round(first[0]["counts"][0] / first[0]["total"] * 100) == 61,
    "reach top 554, 278 first (50%)": (first[1]["total"], first[1]["counts"][0]) == (554, 278),
    "engagement top 509, 247 first (49%)": (first[2]["total"], first[2]["counts"][0]) == (509, 247),
    "approval top 314, 168 first (54%)": (first[3]["total"], first[3]["counts"][0]) == (314, 168),
    "sankey games 6,170": len(p) == 6170,
    "releases 2018: 8,160 games": sum(m["games"] for m in releases["months"] if m["month"].startswith("2018")) == 8160,
}
for k, ok in checks.items():
    print(("OK   " if ok else "FAIL ") + k)
if not all(checks.values()):
    sys.exit("Some checks failed: compare your definitions with the docstring above.")
print(f"Wrote {OUT}/histogram.json, composition.json, sankey.json, releases.json")
