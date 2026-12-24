"""Download weekly new COVID-19 hospital admissions for the states of the bundled sites.

Source: CDC NHSN, "Weekly Hospital Respiratory Data (HRD) Metrics by Jurisdiction" (data.cdc.gov ua7e-t2fy),
public domain. Weeks are kept only when at least 80% of the state's hospitals reported (the dataset's own flag).
Run: python3 scripts/fetch-admissions.py  ->  data/admissions.json
"""
import json, urllib.request, urllib.parse

BASE = "https://data.cdc.gov/resource/ua7e-t2fy.json"
sites = json.load(open("data/sites.json"))["sites"]
states = sorted({s["state"] for s in sites})
out = {}
for st in states:
    q = urllib.parse.urlencode({
        "$select": "weekendingdate,totalconfc19newadm,totalconfc19newadmperchosprepabove80pct",
        "jurisdiction": st,
        "$where": "weekendingdate >= '2020-09-01T00:00:00' AND weekendingdate <= '2025-09-30T00:00:00'",
        "$order": "weekendingdate",
        "$limit": "5000",
    })
    rows = json.load(urllib.request.urlopen(f"{BASE}?{q}", timeout=60))
    keep = []
    for r in rows:
        if r.get("totalconfc19newadm") in (None, "") or r.get("totalconfc19newadmperchosprepabove80pct") != "1":
            continue
        keep.append([r["weekendingdate"][:10], float(r["totalconfc19newadm"])])
    out[st] = keep
    print(st, len(rows), "weeks,", len(keep), "kept")
json.dump({
    "source": "CDC National Healthcare Safety Network, Weekly Hospital Respiratory Data (HRD) Metrics by Jurisdiction (data.cdc.gov ua7e-t2fy), public domain",
    "url": "https://data.cdc.gov/d/ua7e-t2fy",
    "note": "Weekly new confirmed COVID-19 admissions, all ages, by week ending date (Saturday). Weeks where under 80% of hospitals reported are dropped.",
    "states": out,
}, open("data/admissions.json", "w"), separators=(",", ":"))
