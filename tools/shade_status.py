"""Read each footprint's shade on GTADB's 'day' map tiles (CC BY 4.0, community
captures of the in-game pause map). Guides report that the in-game map draws
buildings with an interior in a darker blue-grey and scenery-only buildings
paler (GamesRadar+, Dexterto, GameRiv, Insider Gaming via sixstargames.com).

No GTADB imagery is bundled in the app; only the per-building reading
('dark' / 'pale' / 'mixed' / 'none') is kept, and the app labels it as an
automated map-shade reading.

Usage: python3 shade_status.py <gtadb>/maps/tiles/6/day/6 <buildings_raw.geojson> <out.json>
GTADB zoom 6 = 64 px per map unit, same tile grid as Open GTA 6 Map (256 px tiles).
"""
import json, sys, functools, os
import numpy as np, cv2
from PIL import Image

TILES, SRC, OUT = sys.argv[1:4]
PPU = 64  # pixels per map unit at GTADB z6
TS = 256

@functools.lru_cache(maxsize=4096)
def tile(ty, tx):
    p = f"{TILES}/6,{ty},{tx}.jpg"
    if not os.path.exists(p):
        return None
    return np.array(Image.open(p).convert("RGB"))

def crop(x0, y0, x1, y1):
    """pixel window [x0,x1) x [y0,y1) at z6"""
    out = np.zeros((y1 - y0, x1 - x0, 3), np.uint8)
    have = np.zeros((y1 - y0, x1 - x0), bool)
    for ty in range(y0 // TS, (y1 - 1) // TS + 1):
        for tx in range(x0 // TS, (x1 - 1) // TS + 1):
            t = tile(ty, tx)
            if t is None:
                continue
            ax0, ay0 = max(x0, tx * TS), max(y0, ty * TS)
            ax1, ay1 = min(x1, (tx + 1) * TS), min(y1, (ty + 1) * TS)
            out[ay0 - y0:ay1 - y0, ax0 - x0:ax1 - x0] = t[ay0 - ty * TS:ay1 - ty * TS, ax0 - tx * TS:ax1 - tx * TS]
            have[ay0 - y0:ay1 - y0, ax0 - x0:ax1 - x0] = True
    return out, have

feats = json.load(open(SRC))["features"]
res = {}
from collections import Counter
cnt = Counter()
k3 = np.ones((3, 3), np.uint8)
for f in feats:
    ring = np.array(f["geometry"]["coordinates"][0]) * PPU
    x0, y0 = np.floor(ring.min(0)).astype(int) - 2
    x1, y1 = np.ceil(ring.max(0)).astype(int) + 2
    img, have = crop(x0, y0, x1, y1)
    m = np.zeros(img.shape[:2], np.uint8)
    cv2.fillPoly(m, [np.round(ring - [x0, y0]).astype(np.int32)], 1)
    if m.sum() > 30:
        m = cv2.erode(m, k3)
    sel = (m > 0) & have
    px = img[sel].astype(int)
    if len(px) < 4:
        res[f["id"]] = "none"; cnt["none"] += 1; continue
    R, G, B = px[:, 0], px[:, 1], px[:, 2]
    bld = (B - R) > 24
    if bld.mean() < 0.4:
        res[f["id"]] = "none"; cnt["none"] += 1; continue
    r = R[bld]
    dark = (r < 162).mean()
    pale = (r > 168).mean()
    if dark >= 0.6:
        v = "dark"
    elif pale >= 0.6:
        v = "pale"
    elif dark + pale >= 0.6:
        v = "mixed"
    else:
        v = "none"
    res[f["id"]] = v
    cnt[v] += 1
json.dump(res, open(OUT, "w"))
print(dict(cnt))
