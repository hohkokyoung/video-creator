import { CanvasTexture, SphereGeometry, SRGBColorSpace, Vector3 } from "three";
import { hash } from "../kit";
import world from "./continents.json";

// The "globe" set's planet: a fine low-poly sphere whose faces are coloured from the hand-typed continents
// (continents.json, checked flat with tools/map_check.py). Longitude λ sits at (cos λ, 0, −sin λ), so a
// positive spin about y carries the surface east, like the real Earth.

const R = 5;
type Poly = number[][];
const polys = (o: Record<string, Poly>) =>
  Object.values(o).map((p) => {
    const xs = p.map((q) => q[0]);
    const ys = p.map((q) => q[1]);
    return { p, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });
const LAND = polys(world.land as Record<string, Poly>);
const WATER = polys(world.water as Record<string, Poly>);

const inPoly = (lon: number, lat: number, poly: ReturnType<typeof polys>[number]) => {
  if (lon < poly.x0 || lon > poly.x1 || lat < poly.y0 || lat > poly.y1) return false;
  const p = poly.p;
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[j];
    if (y1 > lat !== y2 > lat && lon < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) hit = !hit;
  }
  return hit;
};

// A half-degree land map, worked out once.
const GW = 720;
const GH = 360;
let grid: Uint8Array | null = null;
const landGrid = () => {
  if (grid) return grid;
  grid = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) {
    const lat = 90 - (j + 0.5) / 2;
    for (let i = 0; i < GW; i++) {
      const lon = -180 + (i + 0.5) / 2;
      grid[j * GW + i] = LAND.some((q) => inPoly(lon, lat, q)) && !WATER.some((q) => inPoly(lon, lat, q)) ? 1 : 0;
    }
  }
  return grid;
};
const cell = (lon: number, lat: number) => {
  const i = ((Math.floor((lon + 180) * 2) % GW) + GW) % GW;
  const j = Math.min(GH - 1, Math.max(0, Math.floor((90 - lat) * 2)));
  return landGrid()[j * GW + i];
};
const inBox = (lon: number, lat: number, b: [number, number, number, number]) => lon >= b[0] && lon <= b[1] && lat >= b[2] && lat <= b[3];
const DESERTS: [number, number, number, number][] = [
  [-17, 34, 15, 31], // Sahara
  [34, 60, 14, 32], // Arabia
  [117, 142, -32, -19], // Australian interior
  [55, 75, 36, 46], // central Asian steppe
  [-117, -103, 26, 36], // south-west US and north Mexico
  [12, 22, -28, -18], // Kalahari and Namib
];
const RAINFOREST: [number, number, number, number][] = [
  [-80, -45, -15, 7],
  [8, 30, -6, 6],
  [95, 150, -9, 7],
];

const vec = (lon: number, lat: number) => {
  const l = (lon * Math.PI) / 180;
  const b = (lat * Math.PI) / 180;
  return new Vector3(Math.cos(b) * Math.cos(l), Math.sin(b), -Math.cos(b) * Math.sin(l));
};
export const lonLat = (v: Vector3) => [(Math.atan2(-v.z, v.x) * 180) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, v.y))) * 180) / Math.PI];

// The planet as one smooth painted map (equirectangular: longitude −180 at the left edge, which is exactly how
// three's SphereGeometry lays its texture out with the axis convention above).
// Painted on the processor (willReadFrequently keeps these canvases off the graphics card): five render tabs
// painting on the graphics card at once lost the WebGL context.
const MW = 2048;
const MH = 1024;
const px = (lon: number) => ((lon + 180) / 360) * MW;
const py = (lat: number) => ((90 - lat) / 180) * MH;
const trace = (g: CanvasRenderingContext2D, poly: Poly) => {
  g.beginPath();
  poly.forEach(([lon, lat], i) => (i ? g.lineTo(px(lon), py(lat)) : g.moveTo(px(lon), py(lat))));
  g.closePath();
};
// A region painted as a loose cluster of soft patches, so it has no hard oval edge.
const patches = (g: CanvasRenderingContext2D, b: [number, number, number, number], c: string, seed: number) => {
  g.fillStyle = c;
  const w = ((b[1] - b[0]) / 360) * MW;
  const h = ((b[3] - b[2]) / 180) * MH;
  for (let k = 0; k < 14; k++) {
    g.globalAlpha = 0.35 + hash(seed + k) * 0.3;
    g.beginPath();
    g.ellipse(px(b[0]) + hash(seed + k * 3) * w, py(b[3]) + hash(seed + k * 5) * h, w * (0.18 + hash(seed + k * 7) * 0.2), h * (0.2 + hash(seed + k * 11) * 0.22), hash(seed + k) * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
};

const paintPlanet = () => {
  const land = document.createElement("canvas");
  land.width = MW;
  land.height = MH;
  const L = land.getContext("2d", { willReadFrequently: true })!;
  // Land, base green, with the lakes cut out.
  L.fillStyle = "#5f9e47";
  Object.values(world.land as Record<string, Poly>).forEach((p) => {
    trace(L, p);
    L.fill();
  });
  L.globalCompositeOperation = "destination-out";
  Object.values(world.water as Record<string, Poly>).forEach((p) => {
    trace(L, p);
    L.fill();
  });
  // Climate bands and regions, painted softly and only onto land.
  L.globalCompositeOperation = "source-atop";
  const band = (lat0: number, lat1: number, c: string) => {
    L.fillStyle = c;
    L.fillRect(0, py(lat1), MW, py(lat0) - py(lat1));
  };
  L.filter = "blur(9px)";
  band(50, 66, "#3f7a45");
  band(-90, -50, "#3f7a45");
  band(66, 90, "#a3ae94");
  band(-12, 12, "#3d8a3f");
  L.filter = "blur(15px)";
  DESERTS.forEach((b, i) => patches(L, b, "#d4b679", i * 41));
  RAINFOREST.forEach((b, i) => patches(L, b, "#2c7535", i * 53 + 7));
  L.filter = "blur(9px)";
  L.fillStyle = "#eef4f8";
  L.fillRect(px(-60), py(84), px(-18) - px(-60), py(64) - py(84)); // Greenland ice
  band(-90, -62, "#f2f6f9"); // Antarctica
  L.filter = "none";
  // Fine speckle, so the land has texture up close.
  for (let i = 0; i < 9000; i++) {
    const r = hash(i * 0.71);
    L.fillStyle = r > 0.5 ? "rgba(255,255,230,0.10)" : "rgba(0,30,0,0.12)";
    L.fillRect(hash(i * 1.3) * MW, hash(i * 2.9) * MH, 1.5 + r * 3, 1.5 + r * 2.5);
  }

  const out = document.createElement("canvas");
  out.width = MW;
  out.height = MH;
  const g = out.getContext("2d", { willReadFrequently: true })!;
  // Deep sea, a little darker towards the poles.
  const sea = g.createLinearGradient(0, 0, 0, MH);
  sea.addColorStop(0, "#1f4f86");
  sea.addColorStop(0.5, "#2a66a8");
  sea.addColorStop(1, "#1f4f86");
  g.fillStyle = sea;
  g.fillRect(0, 0, MW, MH);
  // Shallow water round every coast: a wide soft lighter rim.
  g.filter = "blur(7px)";
  g.strokeStyle = "#3f95c9";
  g.lineWidth = 17;
  g.lineJoin = "round";
  Object.values(world.land as Record<string, Poly>).forEach((p) => {
    trace(g, p);
    g.stroke();
  });
  g.filter = "none";
  g.drawImage(land, 0, 0);
  land.width = 0; // free the scratch canvas
  // Sea ice round the north pole.
  g.filter = "blur(5px)";
  g.fillStyle = "#e6eff5";
  g.fillRect(0, 0, MW, py(79));
  g.filter = "none";
  const tex = new CanvasTexture(out);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
};

// Soft cloud banks on their own see-through shell, so they can slide over the ground.
const paintClouds = () => {
  const cv = document.createElement("canvas");
  cv.width = 2048;
  cv.height = 1024;
  // Wisps are drawn sharp on a scratch canvas, then blurred once onto the real one (blurring each wisp on
  // the processor was too slow and timed the render out).
  const raw = document.createElement("canvas");
  raw.width = 2048;
  raw.height = 1024;
  const g = raw.getContext("2d", { willReadFrequently: true })!;
  for (let i = 0; i < 95; i++) {
    const lat = (hash(i + 3) - 0.5) * 140;
    // More cloud along the storm belts (around 50°) and the equator.
    if (Math.abs(lat) > 15 && Math.abs(lat) < 35 && hash(i + 40) > 0.4) continue;
    const x = hash(i + 7) * 2048;
    const y = ((90 - lat) / 180) * 1024;
    const w = 40 + hash(i + 11) * 120;
    // Many faint wisps stacked up: thick in the middle of the bank, thin and ragged at its edges.
    for (let k = 0; k < 22; k++) {
      const u = (hash(i * 22 + k) - 0.5) * 2;
      const v = (hash(i * 22 + k + 0.5) - 0.5) * 2;
      g.fillStyle = `rgba(255,255,255,${0.14 + (1 - Math.abs(u)) * 0.22})`;
      // Drawn three times, a map-width apart, so wisps crossing the left/right edge wrap round without a seam.
      for (const shift of [-2048, 0, 2048]) {
        g.beginPath();
        g.ellipse(x + shift + u * w * 0.9, y + v * w * 0.22 + u * w * 0.12 * Math.sin(i), w * (0.1 + hash(i + k * 2) * 0.16), w * 0.05 + hash(k + i) * 6, (hash(i + 99) - 0.5) * 0.6, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const out = cv.getContext("2d", { willReadFrequently: true })!;
  out.filter = "blur(3px)";
  // Copies either side, so the blur wraps across the left/right edge instead of fading there.
  for (const shift of [-2048, 0, 2048]) out.drawImage(raw, shift, 0);
  raw.width = 0;
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  return tex;
};

// Painted once per browser tab and shared by every globe scene: painting fresh 4K maps for each scene
// ran the graphics card out of memory mid-render.
let painted: { geo: SphereGeometry; land: Vector3[]; map: CanvasTexture; clouds: CanvasTexture } | null = null;
export const realGlobe = () => {
  if (painted) return painted;
  painted = (() => {
    const geo = new SphereGeometry(R, 160, 96);
    // City lights on the night side: some lived-in land, not desert, ice or tundra.
    const land: Vector3[] = [];
    for (let i = 0; i < 9000; i++) {
      const lon = hash(i * 1.37) * 360 - 180;
      const lat = Math.asin(hash(i * 2.11) * 2 - 1) * (180 / Math.PI);
      if (cell(lon, lat) && Math.abs(lat) < 60 && lat > -45 && !DESERTS.some((b) => inBox(lon, lat, b))) land.push(vec(lon, lat).multiplyScalar(R * 1.004));
    }
    return { geo, land, map: paintPlanet(), clouds: paintClouds() };
  })();
  return painted;
};

export { vec as lonLatToVec };
