"""Build data/sites.json from raw CDC NWSS downloads (data/raw/*.json).
Source: CDC National Wastewater Surveillance System, "NWSS Public SARS-CoV-2 Concentration in Wastewater Data"
(data.cdc.gov dataset g653-rqe2) and site metadata from the NWSS metric dataset (2ew6-ywp6)."""
import json, glob, os, collections
STATES = {"Nevada":"NV","West Virginia":"WV","Wisconsin":"WI","Florida":"FL","Oregon":"OR","Texas":"TX","Illinois":"IL","Idaho":"ID",
  "Georgia":"GA","Pennsylvania":"PA","Colorado":"CO","Minnesota":"MN","Alabama":"AL","Kansas":"KS","Utah":"UT","North Carolina":"NC"}
sites = []
for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), "..", "data", "raw", "*.json"))):
    d = json.load(open(f))
    by = collections.defaultdict(list)
    for r in d["rows"]:
        try:
            v = float(r["pcr_conc_lin"])
        except (KeyError, ValueError):
            continue
        if v > 0:
            by[r["date"][:10]].append(v)
    series = [[k, float(f"{sum(v) / len(v):.5g}")] for k, v in sorted(by.items())]
    m = d["meta"] or {}
    county = (m.get("county_names") or "").replace(",", " & ")
    st = STATES.get(m.get("wwtp_jurisdiction"), m.get("wwtp_jurisdiction"))
    sites.append({
        "id": d["key"].split("_")[1] + "-" + d["key"].split("_")[2],
        "key": d["key"],
        "label": f"{county} County, {st}" if " & " not in county else f"{county} Counties, {st}",
        "state": st,
        "population": int(float(m.get("population_served") or 0)) or None,
        "normalization": d["rows"][0].get("normalization") if d["rows"] else None,
        "sampleLocation": m.get("sample_location"),
        "series": series,
    })
sites.sort(key=lambda s: s["label"])
json.dump({"source": "CDC NWSS, data.cdc.gov g653-rqe2 (archived Sept 2025) and 2ew6-ywp6", "sites": sites},
          open(os.path.join(os.path.dirname(__file__), "..", "data", "sites.json"), "w"), separators=(",", ":"))
for s in sites: print(s["id"], s["label"], s["population"], s["normalization"], len(s["series"]), s["series"][0][0], s["series"][-1][0])
