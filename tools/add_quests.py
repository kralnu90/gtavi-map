"""Quests & side jobs layer (v0.1.5).

Files Open GTA 6 Map's quest-type locations into their own app group, and adds the
quest entries that are newer than the main data snapshot. Everything else in
markers.json is left exactly as build_data.py made it. Safe to run again.

usage: python3 tools/add_quests.py <og6 clone> <app/data dir>
Source: Open GTA 6 Map (fbritoferreira/gta6), CC BY 4.0. Text is the source's wording.
"""
import json, sys, subprocess, collections
from shapely.geometry import Point, Polygon
from shapely.strtree import STRtree

OG6, OUT = sys.argv[1], sys.argv[2].rstrip("/") + "/"
commit = subprocess.run(["git", "-C", OG6, "rev-parse", "--short=7", "HEAD"], capture_output=True, text=True).stdout.strip()
locs = json.load(open(OG6 + "/public/data/locations.json"))
markers = json.load(open(OUT + "markers.json"))
cats = json.load(open(OUT + "categories.json"))
dists = json.load(open(OUT + "districts.json"))["districts"]

# upstream "type" -> app quest category. Car meets stay where they are (not a quest).
QUEST = {
    "Side Mission":    dict(key="sidemission", name="Side missions",       icon="📜", colour="#f4a261", completion=False),
    "Vehicle request": dict(key="vehrequest",  name="Vehicle requests",    icon="🔑", colour="#8ecae6", completion=False),
    "Target deck":     dict(key="bret",        name="Bret's target decks", icon="🦌", colour="#a3b18a", completion=True),   # upstream marks these 100% items
    "Wyman Car":       dict(key="wyman",       name="Wyman's car parts",   icon="🔧", colour="#e9c46a", completion=False),
}
GROUP = dict(key="quests", name="Quests & side jobs", icon="📜", kinds=[q["key"] for q in QUEST.values()])

# districts (same rule as build_data.py)
geoms, names = [], []
for d in dists:
    for r in d["rings"]:
        if len(r) >= 4:
            p = Polygon(r); p = p if p.is_valid else p.buffer(0)
            geoms.append(p); names.append(d["name"])
tree = STRtree(geoms)
def district_of(x, y):
    pt = Point(x, y)
    for i in tree.query(pt):
        if geoms[i].contains(pt): return names[i]
    i = tree.nearest(pt)
    return names[i] if i is not None and geoms[i].distance(pt) < 2 else ""

by_id = {m["id"]: m for m in markers}
moved, added = collections.Counter(), collections.Counter()
for l in locs:
    q = QUEST.get(l.get("type"))
    if not q: continue
    m = by_id.get(l["id"])
    if m:
        if m["k"] != q["key"]: moved[q["key"]] += 1
        m["k"] = q["key"]
        continue
    m = dict(id=l["id"], n=l["name"], k=q["key"], t=l.get("type") or "", x=l["x"], y=l["y"],
             d=l.get("description") or "", a=l.get("area") or "", src="og6-loc",
             cf=l.get("confidence") or "unrated", dist=district_of(l["x"], l["y"]), q=commit)
    if l.get("edition") == "ultimate": m["ue"] = 1
    markers.append(m); by_id[m["id"]] = m; added[q["key"]] += 1

for q in QUEST.values():
    cats["kinds"][q["key"]] = dict(key=q["key"], name=q["name"], colour=q["colour"], icon=q["icon"], group="quests",
                                   trackable=True, completion=q["completion"], goodie=False, spoiler=1)
cats["groups"] = [g for g in cats["groups"] if g["key"] != "quests"]
for g in cats["groups"]:
    g["kinds"] = [k for k in g["kinds"] if k not in GROUP["kinds"]]
at = [g["key"] for g in cats["groups"]].index("activities") + 1
cats["groups"].insert(at, GROUP)
counts = collections.Counter(m["k"] for m in markers)
for k, c in cats["kinds"].items(): c["count"] = counts.get(k, 0)
for k in [k for k, c in cats["kinds"].items() if not c["count"]]:
    del cats["kinds"][k]
    for g in cats["groups"]: g["kinds"] = [x for x in g["kinds"] if x != k]

json.dump(markers, open(OUT + "markers.json", "w"), ensure_ascii=False, separators=(",", ":"))
json.dump(cats, open(OUT + "categories.json", "w"), ensure_ascii=False, indent=0)
st = json.load(open(OUT + "stats.json"))
st.update(markers=len(markers), categories=len(cats["kinds"]),
          trackable=sum(c["count"] for c in cats["kinds"].values() if c.get("trackable")),
          completion=sum(c["count"] for c in cats["kinds"].values() if c.get("completion")),
          quests={k: counts[k] for k in GROUP["kinds"]}, quests_source=f"fbritoferreira/gta6@{commit}")
json.dump(st, open(OUT + "stats.json", "w"))
print("moved into quest categories:", dict(moved)); print("added (newer than main snapshot):", dict(added))
print("quest totals:", st["quests"], "| markers", len(markers))
