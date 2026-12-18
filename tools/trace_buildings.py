"""Trace building footprints from Open GTA 6 Map's Day base-map tiles (CC BY 4.0).

The Day tiles draw buildings as flat lavender shapes (#CFC5E8-ish) on a paler
lavender ground, so they can be separated by colour. Works on zoom-5 tiles
(1024 px per 8 map units = 4 px per game metre) in overlapping chunks so
buildings that cross a tile edge come out whole.

Usage: python3 trace_buildings.py <og6 public/tiles/day/5> <out.geojson>
Output: GeoJSON polygons in Open GTA 6 Map units (1024-unit square).
"""
import json, sys, os, hashlib
import numpy as np, cv2
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
TILE_PX = 1024
UNITS_PER_TILE = 8.0
K = UNITS_PER_TILE / TILE_PX
CHUNK = 4          # core tiles per chunk side
MARGIN = 1         # overlap tiles each side

have = set()
for f in os.listdir(SRC):
    z, y, x = f.split('.')[0].split(',')
    have.add((int(y), int(x)))
ys = [y for y, _ in have]; xs = [x for _, x in have]
Y0, Y1, X0, X1 = min(ys), max(ys), min(xs), max(xs)

def load(ty, tx):
    if (ty, tx) not in have:
        return None
    return np.array(Image.open(f"{SRC}/5,{ty},{tx}.webp").convert('RGB'))

def mask_of(a):
    R, G, B = (a[..., i].astype(np.int16) for i in range(3))
    return ((G < 214) & (B - G > 18) & (R > 160) & (R < 225)).astype(np.uint8)

feats = {}
k5 = np.ones((5, 5), np.uint8)
for cy in range(Y0, Y1 + 1, CHUNK):
    for cx in range(X0, X1 + 1, CHUNK):
        if not any((y, x) in have for y in range(cy, cy + CHUNK) for x in range(cx, cx + CHUNK)):
            continue
        n = CHUNK + 2 * MARGIN
        big = np.zeros((n * TILE_PX, n * TILE_PX), np.uint8)
        for j in range(n):
            for i in range(n):
                t = load(cy - MARGIN + j, cx - MARGIN + i)
                if t is not None:
                    big[j*TILE_PX:(j+1)*TILE_PX, i*TILE_PX:(i+1)*TILE_PX] = mask_of(t)
        if not big.any():
            continue
        big = cv2.morphologyEx(big, cv2.MORPH_OPEN, k5)
        cs, _ = cv2.findContours(big, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        ox = (cx - MARGIN) * UNITS_PER_TILE
        oy = (cy - MARGIN) * UNITS_PER_TILE
        lo, hi = MARGIN * TILE_PX, (MARGIN + CHUNK) * TILE_PX
        for c in cs:
            area = cv2.contourArea(c)
            if area < 80:          # < ~5 m^2
                continue
            (w, h) = cv2.minAreaRect(c)[1]
            if min(w, h) < 7:      # thin slivers along road edges
                continue
            if area / max(w * h, 1) < 0.35:
                continue
            M = cv2.moments(c)
            mx, my = M['m10'] / M['m00'], M['m01'] / M['m00']
            if not (lo <= mx < hi and lo <= my < hi):
                continue   # belongs to a neighbouring chunk's core
            c = cv2.approxPolyDP(c, 2.5, True).reshape(-1, 2)
            if len(c) < 3:
                continue
            ring = [[round(ox + px * K, 3), round(oy + py * K, 3)] for px, py in c]
            ring.append(ring[0])
            cxu, cyu = ox + mx * K, oy + my * K
            fid = 'b' + hashlib.sha1(f"{cxu:.1f},{cyu:.1f}".encode()).hexdigest()[:8]
            while fid in feats:
                fid += 'x'
            feats[fid] = {"type": "Feature", "id": fid,
                          "properties": {"id": fid, "cx": round(cxu, 2), "cy": round(cyu, 2),
                                         "area": round(area * K * K * 1024, 1)},
                          "geometry": {"type": "Polygon", "coordinates": [ring]}}
        print(cy, cx, len(feats), flush=True)

json.dump({"type": "FeatureCollection", "features": list(feats.values())}, open(OUT, 'w'), separators=(',', ':'))
print('buildings', len(feats))
