// Cut the building footprints into Mapbox Vector Tiles (one file per tile) so the
// map stays fast on a phone and the tiles can be cached for offline use exactly
// like the raster base map.
//   node make_vector_tiles.mjs <buildings.geojson> <out dir> [minZ=5] [maxZ=8]
// Map units (0..1024 square) are placed over the whole Web Mercator world, so
// app zoom Z == Open GTA 6 Map tile zoom + 2.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const gvt = require("geojson-vt"); const geojsonvt = gvt.default || gvt.geojsonvt || gvt;
const vtpbf = require("vt-pbf");

const [src, out, minZ = "5", maxZ = "8"] = process.argv.slice(2);
const toLngLat = ([x, y]) => [
  (x / 1024) * 360 - 180,
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 1024))) * 180) / Math.PI,
];
const gj = JSON.parse(fs.readFileSync(src, "utf8"));
for (const f of gj.features) {
  f.geometry.coordinates = f.geometry.coordinates.map((ring) => ring.map(toLngLat));
}
const index = geojsonvt(gj, { maxZoom: +maxZ, indexMaxZoom: +maxZ, indexMaxPoints: 0, tolerance: 2, extent: 4096, buffer: 64 });
let n = 0, bytes = 0;
for (let z = +minZ; z <= +maxZ; z++) {
  // only visit tiles that can contain land: the square covers the whole world
  for (const t of index.tileCoords) {
    if (t.z !== z) continue;
    const tile = index.getTile(t.z, t.x, t.y);
    if (!tile || !tile.features.length) continue;
    const buf = vtpbf.fromGeojsonVt({ buildings: tile }, { version: 2, extent: 4096 });
    const dir = path.join(out, String(z), String(t.x));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${t.y}.pbf`), buf);
    n++; bytes += buf.length;
  }
}
console.log(`vector tiles: ${n} files, ${(bytes / 1e6).toFixed(1)} MB`);
