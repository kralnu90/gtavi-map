"""Copy Open GTA 6 Map raster tiles into the app's z/x/y layout and write the
offline-pack manifest (every file with size and hash, so updates can be delta).

Usage: python3 pack_tiles.py <og6 public dir> <app dir>

Layout: app/tiles/{night,day}/{Z}/{x}/{y}.webp with Z = OG6 zoom + 2
(OG6 tiles-low -2/-1 become Z0/Z1), app/tiles/bld/{Z}/{x}/{y}.pbf (made by
make_vector_tiles.mjs, must exist before running this).
"""
import os, sys, shutil, hashlib, json

PUB, APP = sys.argv[1], sys.argv[2]

def copy_style(style):
    for src_root, zs in ((f"{PUB}/tiles-low/{style}", (-2, -1)), (f"{PUB}/tiles/{style}", range(0, 6))):
        for z in zs:
            d = f"{src_root}/{z}"
            if not os.path.isdir(d):
                continue
            for f in os.listdir(d):
                _, y, x = f.split(".")[0].split(",")
                Z = z + 2
                dst = f"{APP}/tiles/{style}/{Z}/{x}/{y}.webp"
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                if not os.path.exists(dst) or os.path.getsize(dst) != os.path.getsize(f"{d}/{f}"):
                    shutil.copyfile(f"{d}/{f}", dst)

def listing(prefix, zmin, zmax):
    out = []
    root = f"{APP}/{prefix}"
    for Z in sorted(os.listdir(root), key=int):
        if not (zmin <= int(Z) <= zmax):
            continue
        for x in os.listdir(f"{root}/{Z}"):
            for y in os.listdir(f"{root}/{Z}/{x}"):
                p = f"{root}/{Z}/{x}/{y}"
                h = hashlib.sha1(open(p, "rb").read()).hexdigest()[:10]
                out.append([f"{prefix}/{Z}/{x}/{y}", os.path.getsize(p), h])
    out.sort()
    return out

for s in ("night", "day"):
    copy_style(s)

bld = listing("tiles/bld", 0, 99)
packs = {
    "night-compact": dict(name="Night map — Compact", desc="Whole Leonida, sharp to neighbourhood zoom, all building footprints. Street zoom is softer.",
                          files=listing("tiles/night", 0, 6) + bld),
    "night-detailed": dict(name="Night map — Detailed (recommended)", desc="Everything in Compact plus the sharpest street-level tiles.",
                           files=listing("tiles/night", 7, 7), requires="night-compact"),
    "day": dict(name="Day map style (optional)", desc="The light Day base map at every zoom.",
                files=listing("tiles/day", 0, 7)),
}
for k, p in packs.items():
    p["bytes"] = sum(f[1] for f in p["files"])
    p["count"] = len(p["files"])
    p["version"] = hashlib.sha1(json.dumps(p["files"]).encode()).hexdigest()[:10]
    print(k, p["count"], round(p["bytes"] / 1e6, 1), "MB")
os.makedirs(f"{APP}/data/packs", exist_ok=True)
summary = {}
for k, p in packs.items():
    json.dump(p, open(f"{APP}/data/packs/{k}.json", "w"), separators=(",", ":"))
    summary[k] = {kk: vv for kk, vv in p.items() if kk != "files"}
json.dump(summary, open(f"{APP}/data/packs/index.json", "w"), indent=1)
