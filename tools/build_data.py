"""Build the app's bundled reference data from the audited open sources.

Inputs (paths as arguments):
  og6      : clone of https://github.com/fbritoferreira/gta6 (CC BY 4.0 data)
  gtadb    : clone of https://github.com/rolux/gtadb.org (CC BY 4.0 data)
  traced   : buildings_raw.geojson from trace_buildings.py
  out      : app/data directory

Writes:
  markers.json      every marker (Open GTA 6 Map locations + non-duplicate places)
  categories.json   tidy group/category hierarchy used by the app
  districts.json    district outlines + label points
  buildings.geojson footprints with status/type codes (input to make_vector_tiles.mjs)
  buildings-meta.json details for buildings that have any known information
  stats.json        counts computed from what is bundled
"""
import json, sys, re, collections, datetime, math
from shapely.geometry import shape, Point, Polygon
from shapely.strtree import STRtree

OG6, GTADB, TRACED, OUT, BLD_OUT, SHADE = sys.argv[1:7]
shade = json.load(open(SHADE))
D = OG6 + '/public/data/'
locs = json.load(open(D + 'locations.json'))
places = json.load(open(D + 'places.json'))
ogcats = json.load(open(D + 'categories.json'))
districts = json.load(open(D + 'districts.json'))
labels = json.load(open(D + 'labels.json'))
gl = json.load(open(GTADB + '/map/data/6/landmarks.json'))
TODAY = datetime.date.today().isoformat()

# ---------------------------------------------------------------- categories
# App groups (brief's hierarchy), each OG6 kind filed once.
GROUPS = [
    ("collect", "Collectibles", "🃏"),
    ("money", "Money & loot", "💰"),
    ("secrets", "Secrets & easter eggs", "🥚"),
    ("rides", "Rides & vehicles", "🚗"),
    ("gear", "Gear & weapons", "🧨"),
    ("activities", "Activities", "🏁"),
    ("crime", "Crime & robberies", "💀"),
    ("encounters", "Encounters", "❗"),
    ("wildlife", "Wildlife", "🦌"),
    ("properties", "Properties & garages", "🏠"),
    ("style", "Style: clothes, hair, tattoos", "👕"),
    ("shops", "Shops", "🛍"),
    ("food", "Food & drink", "🍔"),
    ("services", "Services", "🛠"),
    ("transport", "Transport", "🚉"),
    ("places", "Places & landmarks", "🏛"),
]
KIND_GROUP = {
    **{k: "collect" for k in "flamingo card scoop waink magazine underwater kenton playlist package meteorite bottle bookswap mural streetart clothing".split()},
    **{k: "money" for k in "loot safe treasure doubloon watch towatm".split()},
    "easteregg": "secrets", "other": "secrets",
    "vehicle": "rides", "weapon": "gear",
    **{k: "activities" for k in "meditation hoop bret stunt race drone range arcade bridge knife basejump fishing".split()},
    **{k: "crime" for k in "gang bank smash store kittylab payday fence".split()},
    "event": "encounters", "hunting": "wildlife", "safehouse": "properties",
    "food": "food", "hotel": "services", "civic": "services", "leisure": "activities",
    "transport": "transport", "building": "places", "nature": "places",
}
# OG6's "shop" kind is split by type into tidier app categories.
SHOP_SPLIT = {
    "Clothes shop": ("style_clothes", "Clothes shops", "style"),
    "Shoe shop": ("style_shoes", "Shoe shops", "style"),
    "Hair salon": ("style_hair", "Hair salons", "style"),
    "Tattoo parlour": ("style_tattoo", "Tattoo parlours", "style"),
    "Ammu-Nation": ("gunshop", "Ammu-Nation (guns)", "gear"),
    "ATM": ("atm", "ATMs", "services"),
    "EV charger": ("evcharger", "EV chargers", "services"),
    "Gas station": ("gas", "Gas stations", "services"),
    "Mod shop": ("modshop", "Mod shops", "rides"),
    "Vehicle rental": ("rental", "Vehicle rental", "rides"),
    "Car wash": ("carwash", "Car washes", "services"),
    "Electronics": ("electronics", "Electronics shops", "shops"),
    "Phone Store": ("electronics", "Electronics shops", "shops"),
}
COMPLETION = set("gang bank smash store fence waink card magazine bookswap flamingo playlist race range arcade hoop drone stunt bridge knife basejump weapon".split())
GOODIE_GROUPS = {"collect", "money", "secrets", "rides", "gear", "activities", "crime", "encounters"}
GOODIE_EXCLUDE = {"leisure", "fishing", "fence", "payday", "towatm_no"}

cats = {}
for c in ogcats["kinds"]:
    if c["key"] == "shop":
        continue
    cats[c["key"]] = dict(key=c["key"], name=c["name"], colour=c["colour"], icon=c["icon"],
                          group=KIND_GROUP[c["key"]], trackable=bool(c["pinnable"]),
                          completion=c["key"] in COMPLETION)
shop_colour = next(c for c in ogcats["kinds"] if c["key"] == "shop")
for t, (k, name, g) in SHOP_SPLIT.items():
    cats.setdefault(k, dict(key=k, name=name, colour=shop_colour["colour"], icon=shop_colour["icon"],
                            group=g, trackable=False, completion=False))
STYLE_ICONS = {"style_clothes": "👕", "style_shoes": "👟", "style_hair": "💈", "style_tattoo": "🖋", "gunshop": "🔫",
               "atm": "🏧", "evcharger": "🔌", "gas": "⛽", "modshop": "🔧", "rental": "🚙", "carwash": "🧽", "electronics": "📱"}
for k, ic in STYLE_ICONS.items():
    cats[k]["icon"] = ic
for k, c in cats.items():
    c["goodie"] = c["group"] in GOODIE_GROUPS and k not in GOODIE_EXCLUDE

# ---------------------------------------------------------------- districts
dpolys = []
for d in districts:
    polys = [Polygon(r) for r in d["rings"] if len(r) >= 4]
    polys = [p if p.is_valid else p.buffer(0) for p in polys]
    dpolys.append((d["name"], polys))
dtree_geoms, dtree_names = [], []
for name, ps in dpolys:
    for p in ps:
        dtree_geoms.append(p); dtree_names.append(name)
dtree = STRtree(dtree_geoms)

def district_of(x, y):
    pt = Point(x, y)
    for i in dtree.query(pt):
        if dtree_geoms[i].contains(pt):
            return dtree_names[i]
    # nearest within ~2 units (coast clipping)
    i = dtree.nearest(pt)
    if i is not None and dtree_geoms[i].distance(pt) < 2:
        return dtree_names[i]
    return None

# ---------------------------------------------------------------- markers
def kind_of(l):
    if l["kind"] == "shop":
        return SHOP_SPLIT.get(l.get("type"), ("other", None, None))[0]
    return l["kind"]

markers = []
by_name = collections.defaultdict(list)
for l in locs:
    k = kind_of(l)
    m = dict(id=l["id"], n=l["name"], k=k, t=l.get("type") or "", x=l["x"], y=l["y"],
             d=l.get("description") or "", a=l.get("area") or "", src="og6-loc",
             cf=l.get("confidence") or "unrated")
    if l.get("edition") == "ultimate":
        m["ue"] = 1
    m["dist"] = district_of(l["x"], l["y"]) or ""
    markers.append(m)
    by_name[l["name"].lower()].append(m)

def words(s):
    return set(w for w in re.findall(r"[a-z0-9']+", s.lower()) if len(w) > 2)

SHOP_KINDS = {v[0] for v in SHOP_SPLIT.values()}
dropped_places = []
loc_ids = {m["id"] for m in markers}
for p in places:
    if p.get("same_as") in loc_ids:
        dropped_places.append(p["id"]); continue
    dup = False
    for m in by_name.get(p["name"].lower(), []):
        if math.hypot(m["x"] - p["x"], m["y"] - p["y"]) < 1:
            dup = True
    if not dup:
        for m in markers:
            if m["src"] == "og6-loc" and abs(m["x"] - p["x"]) < 0.5 and abs(m["y"] - p["y"]) < 0.5:
                same_kind = m["k"] == p["kind"] or (p["kind"] == "shop" and m["k"] in SHOP_KINDS)
                if (m["x"], m["y"]) == (p["x"], p["y"]) and same_kind:
                    dup = True; break
                if words(m["n"]) & words(p["name"]) and same_kind:
                    dup = True; break
    if dup:
        dropped_places.append(p["id"]); continue
    desc = ""
    if p.get("real_life"):
        desc = "Real-life counterpart: " + p["real_life"]
    if p.get("service"):
        desc = (p["service"] + ". " + desc).strip()
    m = dict(id=p["id"], n=p["name"], k=p["kind"], t=p["kind"].title(), x=p["x"], y=p["y"], d=desc,
             a=p.get("area") or "", src="og6-place", cf=p.get("confidence") or "unrated")
    m["dist"] = district_of(p["x"], p["y"]) or ""
    markers.append(m)

for m in markers:
    if m["k"] not in cats:
        cats[m["k"]] = dict(key=m["k"], name=m["k"].title(), colour="#ffffff", icon="📍", group="places",
                            trackable=False, completion=False, goodie=False)
counts = collections.Counter(m["k"] for m in markers)
for k, c in cats.items():
    c["count"] = counts.get(k, 0)
cats = {k: c for k, c in cats.items() if c["count"]}

# ---------------------------------------------------------------- GTADB landmarks
place_by_id = {p["id"]: p for p in places}
glm = []
for lid, v in gl.items():
    if not v[1]:
        continue
    tags = [t.lower() for t in v[6]]
    if lid in place_by_id:
        x, y, how = place_by_id[lid]["x"], place_by_id[lid]["y"], "og6-place"
    else:
        x, y, how = (v[1][0] + 16384) / 32, (16384 - v[1][1]) / 32, "converted"
    glm.append(dict(id=lid, name=v[0].split(",")[0].strip(), full=v[0], x=x, y=y, tags=tags, pos=how))

# ---------------------------------------------------------------- buildings
raw = json.load(open(TRACED))["features"]
bgeoms = [shape(f["geometry"]) for f in raw]
bgeoms = [g if g.is_valid else g.buffer(0) for g in bgeoms]
btree = STRtree(bgeoms)

def building_at(x, y, tol):
    pt = Point(x, y)
    hits = [i for i in btree.query(pt) if bgeoms[i].contains(pt)]
    if hits:
        return min(hits, key=lambda i: bgeoms[i].area)
    i = btree.nearest(pt)
    if i is not None and bgeoms[i].distance(pt) <= tol:
        return i
    return None

info = collections.defaultdict(lambda: dict(evidence=[], clues=[], closed=[], contents=[], names=[], types=collections.Counter()))

TYPE_FROM_TAG = {"residential": "house", "retail": "shop", "hotel": "hotel", "industrial": "industrial",
                 "government": "government", "#police": "government", "restaurant": "food", "#food": "food",
                 "#bar": "nightlife", "#fastfood": "food", "food": "food", "#convenience": "shop", "#gas": "services",
                 "#garage": "garage", "#modshop": "garage", "#paynspray": "garage", "landmark": "landmark",
                 "#landmark": "landmark", "leisure": "leisure", "office": "office", "transportation": "transport",
                 "utilities": "industrial", "#bank": "services", "public": "government", "clothes": "shop",
                 "#hair": "shop", "#tattoos": "shop", "#guns": "shop", "#safehouse": "house"}
TYPE_FROM_KIND = {"store": "shop", "style_clothes": "shop", "style_shoes": "shop", "style_hair": "shop",
                  "style_tattoo": "shop", "gunshop": "shop", "electronics": "shop", "food": "food",
                  "hotel": "hotel", "civic": "government", "bank": "services", "safehouse": "house",
                  "modshop": "garage", "carwash": "garage", "gas": "services", "fence": "garage",
                  "building": "landmark", "kittylab": "industrial", "leisure": "leisure", "smash": "shop"}

gt_used = 0
for g in glm:
    i = building_at(g["x"], g["y"], 0.35 if g["pos"] == "og6-place" else 0.2)
    if i is None:
        continue
    gt_used += 1
    b = info[i]
    b["names"].append((g["name"], "GTADB " + g["id"]))
    for t in g["tags"]:
        if t in TYPE_FROM_TAG:
            b["types"][TYPE_FROM_TAG[t]] += 2
    if "enterable" in g["tags"]:
        b["evidence"].append(dict(src="gtadb", ref=g["id"],
                                  text=f"GTADB landmark {g['id']} '{g['name']}' is tagged ENTERABLE (in-game building with an interior)"
                                       + (" — position converted from game coordinates" if g["pos"] == "converted" else "")))
    if "restricted" in g["tags"]:
        b["clues"].append(f"GTADB tags '{g['name']}' RESTRICTED (area not freely accessible in game)")

INSIDE_KINDS = {"store": "a stick-up store (robbed from inside)", "smash": "a Smash 'n' Grab target",
                "safehouse": "a safehouse/garage", "kittylab": "a Kitty Litter lab", "bank": "a bank job"}
CLUE_KINDS = {"style_clothes", "style_shoes", "style_hair", "style_tattoo", "gunshop", "electronics", "food",
              "hotel", "civic", "modshop", "leisure", "fence"}
ENTER_RX = re.compile(r"\b(enterable|inside the (house|building|shop|store|garage|bar|club|hotel|motel|office|apartment|warehouse|hangar)|interior)\b", re.I)
NOENTER_RX = re.compile(r"(no interior|not enterable|can(no|')t (be )?enter|cannot be entered|isn'?t enterable)", re.I)
for m in markers:
    i = building_at(m["x"], m["y"], 0.12)
    if i is None:
        continue
    b = info[i]
    m["b"] = raw[i]["id"]
    if m["src"] == "og6-place":
        b["names"].append((m["n"], "Open GTA 6 Map " + m["id"]))
    if m["k"] in TYPE_FROM_KIND:
        b["types"][TYPE_FROM_KIND[m["k"]]] += 3
    desc = m["d"]
    if m["k"] in INSIDE_KINDS:
        b["evidence"].append(dict(src="og6", ref=m["id"], text=f"Open GTA 6 Map pin {m['id']}: {INSIDE_KINDS[m['k']]} ('{m['n']}')"))
        if m["k"] in ("store", "smash"):
            b["names"].append((m["n"], "Open GTA 6 Map " + m["id"]))
    elif desc and NOENTER_RX.search(desc) and not re.search(r"garage", desc, re.I):
        b["closed"].append(dict(src="og6", ref=m["id"], text=f"Open GTA 6 Map {m['id']} description: \"{desc[:160]}\""))
    elif desc and ENTER_RX.search(desc) and m["k"] != "vehicle":
        b["evidence"].append(dict(src="og6", ref=m["id"], text=f"Open GTA 6 Map {m['id']} description: \"{desc[:160]}\""))
    elif m["k"] in CLUE_KINDS or m["k"] in ("store",):
        b["clues"].append(f"{cats[m['k']]['name'] if m['k'] in cats else m['k']} pin '{m['n']}' sits in this footprint (Open GTA 6 Map {m['id']})")
    if cats.get(m["k"], {}).get("goodie") or cats.get(m["k"], {}).get("trackable"):
        b["contents"].append(m["id"])

TYPE_ORDER = ["house", "shop", "food", "hotel", "garage", "services", "nightlife", "government", "industrial", "landmark", "leisure", "office", "transport"]
STATUS_CODE = {"confirmed": 3, "reported": 2, "likely": 1, "unknown": 0, "closed": -1}
features, meta = [], {}
sc = collections.Counter()
for i, f in enumerate(raw):
    b = info.get(i)
    status, derivation = "unknown", "No open data about access for this footprint."
    btype = "other"
    sh = shade.get(f["id"], "none")
    ev = list(b["evidence"]) if b else []
    if sh == "dark":
        ev.append(dict(src="shade", ref="gtadb-tiles", text="Automated reading: this footprint is drawn in the darker 'has an interior' shade on GTADB's community captures of the in-game map"))
    srcs = {e["src"] for e in ev}
    if len(srcs) >= 2:
        status = "confirmed"; derivation = "Two or more independent sources agree there is an interior (" + ", ".join(sorted({"gtadb": "GTADB tag", "og6": "Open GTA 6 Map pin/description", "shade": "in-game map shade"}[x] for x in srcs)) + ")."
    elif ev:
        status = "reported"; derivation = "One source reports an interior (" + {"gtadb": "GTADB ENTERABLE tag", "og6": "Open GTA 6 Map pin/description", "shade": "automated in-game map shade reading"}[ev[0]["src"]] + "); not cross-checked."
    elif b and b["closed"]:
        status = "closed"; derivation = "A dataset description says there is no interior here."
    elif sh == "pale":
        status = "closed"; derivation = "Automated reading: drawn in the pale 'scenery' shade on GTADB's captures of the in-game map, and no source reports an interior. Reported, not tested."
    elif b and b["clues"]:
        status = "likely"; derivation = "A shop/service pin sits in this footprint. That is evidence, not proof, that you can go in."
    elif sh == "mixed":
        derivation = "This traced footprint covers neighbouring buildings drawn in both shades on the in-game map, so some of it may open."
    if sh == "pale" and status in ("reported", "confirmed"):
        derivation += " Conflict: the in-game map shade reads as scenery — access may be partial (garage, lobby) or mission-only."
    if b and b["evidence"] and b["closed"]:
        derivation += " Note: another description says part of it has no interior — treat as partial access."
    if b and b["types"]:
        btype = b["types"].most_common(1)[0][0]
    if b is None and sh in ("dark", "pale", "mixed"):
        b = info[i]  # create meta entry so the card can show the derivation
    if b is not None:
        b["evidence"] = ev
    sc[status] += 1
    p = f["properties"]
    b = info.get(i)
    props = {"id": p["id"], "s": STATUS_CODE[status], "t": btype}
    features.append({"type": "Feature", "properties": props, "geometry": f["geometry"]})
    if b:
        names = []
        for n, s in b["names"]:
            if n not in [x[0] for x in names]:
                names.append((n, s))
        meta[p["id"]] = dict(
            name=names[0][0] if names else None, aka=[n for n, _ in names[1:4]], type=btype, status=status,
            derivation=derivation, evidence=[e["text"] for e in b["evidence"]] + [e["text"] for e in b["closed"]],
            clues=b["clues"][:6], contents=b["contents"][:30], x=p["cx"], y=p["cy"],
            confidence={"confirmed": "medium", "reported": "low", "likely": "low", "closed": "low"}.get(status, "none"),
            shade=sh,
            sources=sorted({"gtadb" if "GTADB" in s else "og6" for _, s in b["names"]} | {e["src"] for e in b["evidence"]} | ({"shade"} if sh != "none" else set())),
            checked=TODAY)
    else:
        pass

# district for every building (needed on cards); store compactly in tile props
for f in features:
    g = shape(f["geometry"]).representative_point()
    f["properties"]["d"] = district_of(g.x, g.y) or ""
    bid = f["properties"]["id"]
    if bid in meta:
        meta[bid]["district"] = f["properties"]["d"]

json.dump({"type": "FeatureCollection", "features": features}, open(BLD_OUT, "w"), separators=(",", ":"))
json.dump(meta, open(OUT + "/buildings-meta.json", "w"), separators=(",", ":"), ensure_ascii=False)

# ---------------------------------------------------------------- write
groups = [dict(key=k, name=n, icon=i, kinds=sorted([c["key"] for c in cats.values() if c["group"] == k],
                                                   key=lambda kk: -cats[kk]["count"])) for k, n, i in GROUPS]
groups = [g for g in groups if g["kinds"]]
json.dump(dict(groups=groups, kinds=cats), open(OUT + "/categories.json", "w"), ensure_ascii=False, indent=0)
json.dump(markers, open(OUT + "/markers.json", "w"), separators=(",", ":"), ensure_ascii=False)
dl = []
for d in districts:
    dl.append(dict(name=d["name"], x=d["x"], y=d["y"], rings=d["rings"]))
json.dump(dict(districts=dl, labels=labels), open(OUT + "/districts.json", "w"), separators=(",", ":"))

stats = dict(
    built=TODAY,
    markers=len(markers), marker_locations=sum(1 for m in markers if m["src"] == "og6-loc"),
    marker_places=sum(1 for m in markers if m["src"] == "og6-place"),
    places_in=len(places), places_dropped_as_duplicates=len(dropped_places), locations_in=len(locs),
    buildings=len(features), building_status=dict(sc),
    gtadb_landmarks=len(gl), gtadb_placed=len(glm), gtadb_matched_to_footprint=gt_used,
    gtadb_enterable=sum(1 for g in glm if "enterable" in g["tags"]),
    categories=len(cats), trackable=sum(1 for m in markers if cats[m["k"]]["trackable"]),
    completion=sum(1 for m in markers if cats[m["k"]]["completion"]),
)
json.dump(stats, open(OUT + "/stats.json", "w"), indent=1)
print(json.dumps(stats, indent=1))
