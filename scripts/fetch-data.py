"""Download the raw CDC NWSS rows used by build-data.py (public data, no key needed)."""
import json, urllib.parse, urllib.request, sys, os
ids = ["NWSS_nv_554_Treatment plant_90_raw wastewater","NWSS_wv_2558_Treatment plant_raw wastewater","NWSS_wi_231_Treatment plant_raw wastewater",
"WWS_fl_1702_Treatment plant_post grit removal","NWSS_or_934_Treatment plant_raw wastewater","WWS_tx_1673_Treatment plant_primary sludge",
"NWSS_il_638_Treatment plant_raw wastewater","WWS_id_1879_Treatment plant_primary sludge","WWS_ga_1697_Treatment plant_post grit removal",
"WWS_pa_1667_Treatment plant_post grit removal","WWS_co_1902_Treatment plant_post grit removal","WWS_mn_1883_Treatment plant_post grit removal",
"WWS_al_1718_Treatment plant_post grit removal","WWS_ks_1710_Treatment plant_primary sludge","WWS_ut_1877_Treatment plant_primary sludge","WWS_nc_1662_Treatment plant_post grit removal"]
out = os.path.join(os.path.dirname(__file__), "..", "data", "raw")
def get(url):
    with urllib.request.urlopen(url, timeout=90) as r: return json.load(r)
for k in ids:
    q = urllib.parse.urlencode({"key_plot_id": k, "$limit": 5000, "$order": "date"})
    rows = get("https://data.cdc.gov/resource/g653-rqe2.json?" + q)
    q2 = urllib.parse.urlencode({"key_plot_id": k, "$limit": 1, "$order": "date_end DESC"})
    meta = get("https://data.cdc.gov/resource/2ew6-ywp6.json?" + q2)
    json.dump({"key": k, "rows": rows, "meta": meta[0] if meta else None}, open(os.path.join(out, k.replace(" ", "_") + ".json"), "w"))
    norms = {r.get("normalization") for r in rows}
    print(len(rows), norms, (meta[0].get("county_names"), meta[0].get("wwtp_jurisdiction"), meta[0].get("population_served")) if meta else None, k)
