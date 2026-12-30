// MapLibre map: raster base (Open GTA 6 Map tiles), building vector tiles,
// markers, districts, overlays. Everything is served from this app's own
// origin so the service worker can answer offline.
import { D, toLL, fromLL } from "./data.js";
import { S, settings } from "./store.js";
import { addShareLayers, redrawShared } from "./share.js";

export let map;
const BASE = location.href.replace(/[#?].*$/, "").replace(/[^/]*$/, "");
const STATUS = { CONFIRMED: 3, REPORTED: 2, LIKELY: 1, UNKNOWN: 0, CLOSED: -1 };
export let rasterMax = 7;
const unitBounds = [[180, 180], [860, 860]];

export function bbox() {
  const b = map.getBounds();
  const [x0, y0] = fromLL(b.getWest(), b.getNorth());
  const [x1, y1] = fromLL(b.getEast(), b.getSouth());
  return [x0, y0, x1, y1];
}
export const centreUnits = () => { const c = map.getCenter(); return fromLL(c.lng, c.lat); };

function style(styleName) {
  return {
    version: 8,
    glyphs: BASE + "fonts/{fontstack}/{range}.pbf",
    sources: {
      base: { type: "raster", tiles: [BASE + `tiles/${styleName}/{z}/{x}/{y}.webp`], tileSize: 256, minzoom: 0, maxzoom: rasterMax,
        attribution: "Map data & tiles: <a href='https://github.com/fbritoferreira/gta6'>Open GTA 6 Map</a> (CC BY 4.0) · Landmarks & enterable tags: <a href='https://map.gtadb.org'>GTADB</a> (CC BY 4.0) · Footprints traced & recoloured" },
      bld: { type: "vector", tiles: [BASE + "tiles/bld/{z}/{x}/{y}.pbf"], minzoom: 5, maxzoom: 8, promoteId: { buildings: "id" } },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": styleName === "day" ? "#3fb3c9" : "#0e2440" } },
      { id: "base", type: "raster", source: "base", paint: { "raster-fade-duration": 0 } },
    ],
  };
}

function makeIcon(kind) {
  const k = D.kinds[kind] || { colour: "#fff", icon: "📍" };
  const s = 2, w = 44 * s;
  const c = document.createElement("canvas"); c.width = c.height = w;
  const g = c.getContext("2d");
  g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 3 * s, 0, Math.PI * 2);
  g.fillStyle = "#12161c"; g.fill(); g.lineWidth = 3.5 * s; g.strokeStyle = k.colour; g.stroke();
  g.font = `${22 * s}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(k.icon, w / 2, w / 2 + 2 * s);
  return { width: w, height: w, data: g.getImageData(0, 0, w, w).data };
}
function hatch() {
  const w = 16, c = document.createElement("canvas"); c.width = c.height = w;
  const g = c.getContext("2d"); g.fillStyle = "rgba(124,135,150,0.22)"; g.fillRect(0, 0, w, w);
  g.strokeStyle = "rgba(170,180,195,0.55)"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, w); g.lineTo(w, 0); g.stroke();
  return { width: w, height: w, data: g.getImageData(0, 0, w, w).data };
}
function glyphIcon(txt, bg, fg = "#fff", size = 30) {
  const s = 2, w = size * s, c = document.createElement("canvas"); c.width = c.height = w;
  const g = c.getContext("2d"); g.beginPath(); g.arc(w / 2, w / 2, w / 2 - s, 0, Math.PI * 2); g.fillStyle = bg; g.fill();
  g.lineWidth = 2 * s; g.strokeStyle = "#fff"; g.stroke();
  g.fillStyle = fg; g.font = `bold ${size * 0.6 * s}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, w / 2, w / 2 + s);
  return { width: w, height: w, data: g.getImageData(0, 0, w, w).data };
}

export function addImages() {
  for (const k of Object.keys(D.kinds)) if (!map.hasImage("k-" + k)) map.addImage("k-" + k, makeIcon(k), { pixelRatio: 2 });
  if (!map.hasImage("hatch")) map.addImage("hatch", hatch());
  if (!map.hasImage("door")) map.addImage("door", glyphIcon("⇥", "#ff9aa0", "#5a0006"), { pixelRatio: 2 }); // reported: light
  if (!map.hasImage("door-conf")) map.addImage("door-conf", glyphIcon("★", "#9e1219"), { pixelRatio: 2 }); // confirmed: dark + star
  if (!map.hasImage("tick")) map.addImage("tick", glyphIcon("✓", "#1d7a46"), { pixelRatio: 2 });
  if (!map.hasImage("qmark")) map.addImage("qmark", glyphIcon("?", "#55606e", "#fff", 24), { pixelRatio: 2 });
}

export function initMap(onReady) {
  const st = settings();
  const v = st.restore && S().view;
  map = new maplibregl.Map({
    container: "map", style: style(st.style), attributionControl: { compact: true },
    center: toLL(...(v?.c || [455, 520])), zoom: v?.z ?? 1.9, minZoom: 1.3, maxZoom: 10.5,
    maxBounds: [toLL(unitBounds[0][0], unitBounds[1][1]), toLL(unitBounds[1][0], unitBounds[0][1])],
    dragRotate: false, pitchWithRotate: false, touchPitch: false, renderWorldCopies: false, fadeDuration: 0,
  });
  map.touchZoomRotate.disableRotation();
  window.lmMap = map; // handy for debugging from the console
  map.on("load", () => { addImages(); addLayers(); onReady?.(); });
  map.on("styleimagemissing", (e) => { if (e.id.startsWith("k-")) map.addImage(e.id, makeIcon(e.id.slice(2)), { pixelRatio: 2 }); });
  twoFingerTapZoomOut();
  return map;
}

function twoFingerTapZoomOut() {
  const el = map.getCanvasContainer();
  let t0 = 0, start = null, moved = false;
  el.addEventListener("touchstart", (e) => {
    if (e.touches.length === 2) { t0 = Date.now(); moved = false; start = [...e.touches].map((t) => [t.clientX, t.clientY]); }
  }, { passive: true });
  el.addEventListener("touchmove", (e) => {
    if (start && e.touches.length === 2) {
      const now = [...e.touches].map((t) => [t.clientX, t.clientY]);
      if (now.some((p, i) => Math.hypot(p[0] - start[i][0], p[1] - start[i][1]) > 12)) moved = true;
    }
  }, { passive: true });
  el.addEventListener("touchend", (e) => {
    if (start && e.touches.length === 0) {
      if (!moved && Date.now() - t0 < 300) map.zoomOut({ duration: 250 });
      start = null;
    }
  }, { passive: true });
}

export function setStyle(name) {
  const c = map.getCenter(), z = map.getZoom();
  map.setStyle(style(name), { diff: false });
  map.once("styledata", () => { addImages(); addLayers(); map.jumpTo({ center: c, zoom: z }); refreshAll(); redrawShared(); setReveal(revealPts); });
}
export function setRasterMax(max) {
  if (max === rasterMax) return;
  rasterMax = max;
  setStyle(settings().style);
}

// confirmed = dark red, reported = light red, likely = grey, closed = blue (unknown uses the hatch layer)
const BLD_FILL = ["match", ["get", "s"], 3, "#a3131b", 2, "#ff8a8f", 1, "#7c8796", -1, "#3b6fd8", "#7c8796"];
const EMPTY = { type: "FeatureCollection", features: [] };
function addLayers() {
  const s = settings();
  // ---- districts
  map.addSource("districts", { type: "geojson", data: districtFC() });
  map.addLayer({ id: "district-line", type: "line", source: "districts", minzoom: 2, maxzoom: 7,
    paint: { "line-color": "#ffd36b", "line-opacity": 0.22, "line-width": 1.2, "line-dasharray": [3, 3] } });
  // ---- transit (rails) overlay
  map.addSource("rails", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "rails", type: "line", source: "rails", layout: { visibility: "none", "line-cap": "round" },
    paint: { "line-color": "#c77dff", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.5, 8, 5], "line-opacity": 0.85 } });
  // ---- buildings
  const fillColour = BLD_FILL;
  map.addLayer({ id: "bld-fill", type: "fill", source: "bld", "source-layer": "buildings", minzoom: 5.5,
    filter: ["!=", ["get", "s"], 0],
    paint: { "fill-color": fillColour, "fill-opacity": ["case",
      ["any", ["boolean", ["feature-state", "visited"], false], ["boolean", ["feature-state", "looted"], false]], 0.25,
      ["match", ["get", "s"], 3, 0.85, 2, 0.6, -1, 0.42, 1, 0.3, 0.3]] } });
  map.addLayer({ id: "bld-unknown", type: "fill", source: "bld", "source-layer": "buildings", minzoom: 5.5,
    filter: ["==", ["get", "s"], 0], paint: { "fill-pattern": "hatch", "fill-opacity": 0.9 } });
  map.addLayer({ id: "bld-line", type: "line", source: "bld", "source-layer": "buildings", minzoom: 5.5,
    paint: {
      "line-color": ["match", ["get", "s"], 3, "#ff3b45", 2, "#ffb3b6", 1, "#b4bfcd", -1, "#7aa2ff", "#8d97a5"],
      "line-width": ["interpolate", ["linear"], ["zoom"], 6, ["match", ["get", "s"], 3, 2, 2, 1, 1, 1, 0.6], 9, ["match", ["get", "s"], 3, 4, 2, 1.8, 1, 2.2, -1, 1.4, 0.8]],
      "line-dasharray": ["match", ["get", "s"], 1, ["literal", [2, 1.5]], ["literal", [1, 0]]],
    } });
  map.addLayer({ id: "bld-sel", type: "line", source: "bld", "source-layer": "buildings", filter: ["==", ["get", "id"], ""],
    paint: { "line-color": "#ffffff", "line-width": 4 } });
  map.addLayer({ id: "bld-door", type: "symbol", source: "bld", "source-layer": "buildings", minzoom: 7.6,
    filter: [">=", ["get", "s"], 2],
    layout: { "icon-image": ["match", ["get", "s"], 3, "door-conf", "door"], "icon-size": 0.75, "icon-allow-overlap": false, "symbol-placement": "point" } });
  map.addLayer({ id: "bld-q", type: "symbol", source: "bld", "source-layer": "buildings", minzoom: 8.4,
    filter: ["==", ["get", "s"], 0], layout: { "icon-image": "qmark", "icon-size": 0.6, "icon-allow-overlap": false } });
  map.addSource("bticks", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "bticks", type: "symbol", source: "bticks", minzoom: 6.5, layout: { "icon-image": "tick", "icon-size": 0.7, "icon-allow-overlap": true } });

  // ---- highlight overlay (card "show on map", nearest goodies)
  map.addSource("hl", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "hl", type: "circle", source: "hl",
    paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 10, 8, 26], "circle-color": "rgba(255,0,110,0.18)", "circle-stroke-color": "#ff006e", "circle-stroke-width": 2 } });
  // ---- route
  map.addSource("route", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "route", type: "line", source: "route", paint: { "line-color": "#ffb703", "line-width": 4, "line-dasharray": [2, 1.5] } });

  // ---- markers
  map.addSource("markers", { type: "geojson", data: EMPTY, cluster: true, clusterMaxZoom: 5, clusterRadius: 46, promoteId: "id" });
  map.addLayer({ id: "clusters", type: "circle", source: "markers", filter: ["has", "point_count"],
    paint: { "circle-color": "#1b2330", "circle-stroke-color": "#ffb703", "circle-stroke-width": 2.5,
      "circle-radius": ["step", ["get", "point_count"], 18, 20, 23, 100, 29, 500, 35] } });
  map.addLayer({ id: "cluster-count", type: "symbol", source: "markers", filter: ["has", "point_count"],
    layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Open Sans Bold"], "text-size": 15 },
    paint: { "text-color": "#ffd36b" } });
  map.addLayer({ id: "pins", type: "symbol", source: "markers", filter: ["!", ["has", "point_count"]],
    layout: { "icon-image": ["concat", "k-", ["get", "k"]], "icon-size": ["interpolate", ["linear"], ["zoom"], 3, 0.62 * s.markerSize, 7, 0.95 * s.markerSize],
      "icon-allow-overlap": true, "icon-ignore-placement": true, "symbol-sort-key": ["get", "f"] },
    paint: { "icon-opacity": ["case", ["==", ["get", "f"], 1], 0.33, 1] } });
  map.addLayer({ id: "pin-names", type: "symbol", source: "markers", minzoom: 6.8, filter: ["!", ["has", "point_count"]],
    layout: { visibility: s.names === "always" ? "visible" : "none", "text-field": ["get", "n"], "text-font": ["Open Sans Bold"],
      "text-size": 13 * Math.min(1.4, s.markerSize), "text-offset": [0, 1.6 * s.markerSize], "text-anchor": "top", "text-optional": true, "text-max-width": 9 },
    paint: { "text-color": "#fff", "text-halo-color": "#000", "text-halo-width": 1.6 } });
  // ---- custom markers are HTML (draggable); selected marker ring
  map.addSource("sel", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "sel-ring", type: "circle", source: "sel",
    paint: { "circle-radius": 26 * s.markerSize, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#fff", "circle-stroke-width": 3 } });
  map.addLayer({ id: "sel-name", type: "symbol", source: "sel",
    layout: { "text-field": ["get", "n"], "text-font": ["Open Sans Bold"], "text-size": 15, "text-offset": [0, 2.2], "text-anchor": "top", "text-max-width": 12 },
    paint: { "text-color": "#fff", "text-halo-color": "#000", "text-halo-width": 2 } });
  // ---- Show on map (upgrades/missables): temporary reveal that ignores filters and never changes settings
  map.addSource("reveal", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "reveal-halo", type: "circle", source: "reveal",
    paint: { "circle-radius": 24 * s.markerSize, "circle-color": "rgba(255,183,3,0.18)", "circle-stroke-color": "#ffb703", "circle-stroke-width": 3 } });
  map.addLayer({ id: "reveal", type: "symbol", source: "reveal",
    layout: { "icon-image": ["concat", "k-", ["get", "k"]], "icon-size": 0.95 * s.markerSize, "icon-allow-overlap": true, "icon-ignore-placement": true } });
  // ---- Share a Pin: temporary reveal of a shared item (ignores filters; never changes settings)
  addShareLayers(map, s.markerSize);
  // ---- labels
  map.addSource("labels", { type: "geojson", data: labelFC() });
  map.addLayer({ id: "labels", type: "symbol", source: "labels", maxzoom: 7.2,
    layout: { visibility: s.labels ? "visible" : "none", "text-field": ["get", "n"], "text-font": ["Open Sans Bold"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 2, 12, 6, 18], "text-transform": "uppercase", "text-letter-spacing": 0.08, "text-max-width": 8 },
    paint: { "text-color": "#ffe9a8", "text-halo-color": "#0b0f14", "text-halo-width": 2 } });
}

function districtFC() {
  return { type: "FeatureCollection", features: D.districts.map((d) => ({ type: "Feature", properties: { n: d.name },
    geometry: { type: "MultiLineString", coordinates: d.rings.map((r) => r.map((p) => toLL(p[0], p[1]))) } })) };
}
function labelFC() {
  const seen = new Set(), feats = [];
  for (const l of [...D.labels, ...D.districts]) {
    if (seen.has(l.name)) continue; seen.add(l.name);
    feats.push({ type: "Feature", properties: { n: l.name }, geometry: { type: "Point", coordinates: toLL(l.x, l.y) } });
  }
  return { type: "FeatureCollection", features: feats };
}

// ---------- refreshers (called when settings/progress/filters change)
// Hooks set by upgrades.js (kept as callbacks so map.js has no import cycle):
// markerFilter() -> Set of marker ids to show instead of the category filter (missables only), or null;
// markerHook(drawnIds) runs after every redraw (missable rings follow the visible pins).
let markerFilter = null, markerHook = null, revealPts = null;
export const setMarkerFilter = (f) => { markerFilter = f; };
export const setMarkerHook = (f) => { markerHook = f; };
export function setReveal(points) {
  revealPts = points?.length ? points : null;
  map?.getSource("reveal")?.setData({ type: "FeatureCollection", features: (revealPts || []).map((m) => ({ type: "Feature", properties: { id: m.id, k: m.k }, geometry: { type: "Point", coordinates: toLL(m.x, m.y) } })) });
  markerHook?.(revealPts ? new Set([...lastDrawn, ...revealPts.map((m) => m.id)]) : lastDrawn);
}
let lastDrawn = new Set();
export function refreshMarkers(enabled) {
  if (!map?.getSource("markers")) return;
  const st = S(), mode = st.settings.foundMode;
  const feats = [], drawn = new Set(), only = markerFilter?.();
  for (const m of D.markers) {
    if (only ? !only.has(m.id) : !enabled.has(m.k)) continue;
    const f = st.found[m.id] ? 1 : 0;
    if (f && mode === "hide") continue;
    drawn.add(m.id);
    feats.push({ type: "Feature", properties: { id: m.id, k: m.k, n: m.n, f: mode === "dim" ? f : 0 }, geometry: { type: "Point", coordinates: toLL(m.x, m.y) } });
  }
  map.getSource("markers").setData({ type: "FeatureCollection", features: feats });
  lastDrawn = drawn;
  markerHook?.(revealPts ? new Set([...drawn, ...revealPts.map((m) => m.id)]) : drawn);
}
export function refreshBuildings() {
  if (!map?.getLayer("bld-fill")) return;
  const s = settings();
  const vis = s.buildings === "off" ? "none" : "visible";
  for (const id of ["bld-fill", "bld-line", "bld-door", "bld-sel"]) map.setLayoutProperty(id, "visibility", vis);
  const unk = s.buildings === "all" ? "visible" : "none";
  map.setLayoutProperty("bld-unknown", "visibility", unk);
  map.setLayoutProperty("bld-q", "visibility", unk);
  const types = s.bTypes;
  const tf = types && types.length ? ["in", ["get", "t"], ["literal", types]] : true;
  const enterOnly = s.buildings === "enterable" ? [">=", ["get", "s"], 1] : ["!=", ["get", "s"], 0];
  map.setFilter("bld-fill", ["all", enterOnly, tf]);
  map.setFilter("bld-unknown", ["all", ["==", ["get", "s"], 0], tf]);
  map.setFilter("bld-line", ["all", s.buildings === "enterable" ? [">=", ["get", "s"], 1] : true, tf]);
  map.setFilter("bld-door", ["all", [">=", ["get", "s"], 2], tf]);
  // enterable highlight off => render enterable like neutral
  map.setPaintProperty("bld-fill", "fill-color", s.enterHighlight
    ? BLD_FILL
    : ["match", ["get", "s"], -1, "#3b6fd8", "#6f7b8b"]);
  refreshBuildingTicks();
}
export function refreshBuildingTicks() {
  if (!map?.getSource("bticks") || !D.bmeta) return;
  const st = S(), feats = [];
  const ids = new Set([...Object.keys(st.visited), ...Object.keys(st.looted)]);
  for (const id of ids) {
    const b = D.bmeta[id];
    if (b) feats.push({ type: "Feature", properties: { id }, geometry: { type: "Point", coordinates: toLL(b.x, b.y) } });
    map.setFeatureState({ source: "bld", sourceLayer: "buildings", id }, { visited: !!st.visited[id], looted: !!st.looted[id] });
  }
  map.getSource("bticks").setData({ type: "FeatureCollection", features: feats });
}
export function refreshDisplay() {
  if (!map?.getLayer("labels")) return;
  const s = settings();
  map.setLayoutProperty("labels", "visibility", s.labels ? "visible" : "none");
  map.setLayoutProperty("pin-names", "visibility", s.names === "always" ? "visible" : "none");
  map.setLayoutProperty("sel-name", "visibility", s.names === "off" ? "none" : "visible");
  map.setLayoutProperty("pins", "icon-size", ["interpolate", ["linear"], ["zoom"], 3, 0.62 * s.markerSize, 7, 0.95 * s.markerSize]);
  map.setPaintProperty("sel-ring", "circle-radius", 26 * s.markerSize);
  map.setLayoutProperty("rails", "visibility", s.rails ? "visible" : "none");
}
let lastEnabled = new Set();
export function refreshAll(enabled = lastEnabled) {
  lastEnabled = enabled;
  refreshMarkers(enabled); refreshBuildings(); refreshDisplay();
  if (settings().rails) showRails();
}
export async function showRails() {
  const { loadRails } = await import("./data.js");
  const r = await loadRails();
  const fc = { type: "FeatureCollection", features: r.features.map((f) => ({ ...f, geometry: { type: f.geometry.type,
    coordinates: f.geometry.type === "LineString" ? f.geometry.coordinates.map((p) => toLL(p[0], p[1])) : f.geometry.coordinates.map((l) => l.map((p) => toLL(p[0], p[1]))) } })) };
  map.getSource("rails")?.setData(fc);
}

export function select(item) {
  const src = map.getSource("sel");
  if (!src) return;
  if (!item) { src.setData(EMPTY); map.setFilter("bld-sel", ["==", ["get", "id"], ""]); return; }
  if (item.kind === "building") {
    src.setData(EMPTY);
    map.setFilter("bld-sel", ["==", ["get", "id"], item.id]);
  } else {
    map.setFilter("bld-sel", ["==", ["get", "id"], ""]);
    src.setData({ type: "Feature", properties: { n: item.name }, geometry: { type: "Point", coordinates: toLL(item.x, item.y) } });
  }
}
export function highlight(points) {
  map.getSource("hl")?.setData({ type: "FeatureCollection", features: (points || []).map((p) => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: toLL(p.x, p.y) } })) });
}
export function drawRoute(stops) {
  map.getSource("route")?.setData(stops && stops.length > 1
    ? { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: stops.map((p) => toLL(p.x, p.y)) } } : EMPTY);
}
export function flyTo(x, y, z = 7.6) {
  // keep the target above the bottom sheet
  const sheetH = document.getElementById("sheet").dataset.state === "closed" ? 0 : Math.min(window.innerHeight * 0.45, 420);
  map.flyTo({ center: toLL(x, y), zoom: Math.max(z, map.getZoom() > z ? map.getZoom() : z), offset: [0, -sheetH / 2], duration: 700, essential: true });
}
export function fitUnits(x0, y0, x1, y1) {
  map.fitBounds([toLL(x0, y1), toLL(x1, y0)], { padding: { top: 80, bottom: window.innerHeight * 0.45, left: 30, right: 80 }, duration: 600 });
}
export { STATUS };
