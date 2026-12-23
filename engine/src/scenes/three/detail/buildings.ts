import { hash } from "../kit";
import type { Parts, R3 } from "./parts";

// Shop buildings made of floors, rooms and front panels, so they can break: windows burst, roof tiles peel,
// then (on the ones that "open") the front comes off panel by panel and the rooms show.

export type Building = {
  x: number; // centre along the street
  w: number;
  floors: number; // above the shop
  bays: number; // windows per floor
  wall: string;
  trim: string;
  shop: string; // shop-front paint
  awning: [string, string];
  sign: string;
  roof: "flat" | "tiles" | "mansard" | "tin";
  balcony?: boolean;
  shutters?: string;
  opens?: number; // seconds after the stop when the front starts coming off
  n: number;
};

export const FRONT = -6; // z of every shop front
export const GROUND = 3.5; // height of the shop floor
export const FLOOR = 3;
const DEPTH = 7;

export const buildingHeight = (b: Building) => GROUND + b.floors * FLOOR;

// When this window's glass goes, in seconds after the stop.
export const burstAt = (b: Building, f: number, i: number) => 0.06 + hash(b.n * 31 + f * 7 + i) * 0.3;

// When a front panel lets go, or never. The top goes first.
const openAt = (b: Building, f: number, i: number) =>
  b.opens === undefined ? Infinity : b.opens + (b.floors - 1 - f) * 0.32 + (i / b.bays) * 0.25 + hash(b.n + f * 5 + i * 3) * 0.15;

const WALLPAPER = ["#e9b8a0", "#a9c9c0", "#e8d48c", "#b9b3dc", "#d99a8f", "#9fc08d"];

const room = (p: Parts, b: Building, f: number, i: number, x: number, y: number, w: number, e: number) => {
  const n = b.n * 13 + f * 5 + i;
  const z = FRONT - 3.4;
  p.box(w, FLOOR, 0.1, x, y + FLOOR / 2, z, WALLPAPER[n % WALLPAPER.length]);
  p.box(w, 0.16, 0.12, x, y + 0.1, z + 0.06, "#f3eee2"); // skirting
  p.box(0.1, FLOOR, 3.3, x + w / 2, y + FLOOR / 2, z + 1.65, "#efe6d6"); // wall between rooms
  // Once the front is off, the furniture slides out after it.
  const d = Math.max(0, e - openAt(b, f, i) - 0.25);
  const slide = (k: number, fn: () => void) => {
    const dd = Math.max(0, d - hash(n + k) * 0.5);
    p.at([dd * 2.2, dd > 0.45 ? -4.9 * (dd - 0.45) ** 2 : 0, dd * 4.6], [dd * 1.1, 0, -dd * hash(n + k + 1) * 2], fn);
  };
  p.box(0.62, 0.5, 0.04, x - w * 0.2, y + 1.75, z + 0.08, "#6b4a33"); // picture
  p.box(0.5, 0.38, 0.05, x - w * 0.2, y + 1.75, z + 0.09, ["#6fa8c9", "#e2a14d", "#c96f7a"][n % 3]);
  p.cyl(0.02, 0.5, x, y + FLOOR - 0.35, z + 1.6, "#3a3d41");
  p.cyl(0.2, 0.2, x, y + FLOOR - 0.65, z + 1.6, "#ffe7a3"); // ceiling lamp
  slide(1, () => {
    const c = ["#c8574c", "#3f7f8c", "#d99b3a"][n % 3];
    if (n % 2) {
      // sofa
      p.box(1.5, 0.35, 0.7, x, y + 0.35, z + 1.3, c);
      p.box(1.5, 0.5, 0.2, x, y + 0.7, z + 1, c);
      [-0.75, 0.75].forEach((k) => p.box(0.18, 0.55, 0.7, x + k, y + 0.45, z + 1.3, c));
      [-0.3, 0.35].forEach((k) => p.box(0.32, 0.28, 0.14, x + k, y + 0.66, z + 1.2, "#f4ecd8", [-0.3, 0, 0.2]));
    } else {
      // bed
      p.box(1.2, 0.3, 1.9, x, y + 0.3, z + 1.3, "#8a6242");
      p.box(1.1, 0.2, 1.8, x, y + 0.52, z + 1.3, "#f6f1e6");
      p.box(1.14, 0.22, 1.1, x, y + 0.55, z + 1.65, c);
      p.box(0.7, 0.14, 0.35, x, y + 0.68, z + 0.65, "#ffffff");
    }
  });
  slide(2, () => {
    const sx = x + w * 0.33;
    p.box(0.6, 1.6, 0.3, sx, y + 0.85, z + 0.25, "#8a6242"); // bookshelf
    for (let k = 0; k < 9; k++)
      p.box(0.13, 0.34, 0.1, sx - 0.17 + (k % 3) * 0.17, y + 0.4 + Math.floor(k / 3) * 0.48, z + 0.4, ["#c8574c", "#3f7f8c", "#e8c45a", "#5f9a5a"][(n + k) % 4]);
  });
};

// One window's worth of front wall, drawn with its lower-left corner at (0, 0), front face at z = 0.
const panel = (p: Parts, b: Building, f: number, i: number, w: number, glassIn: boolean) => {
  const n = b.n * 17 + f * 3 + i;
  const ww = Math.min(1.35, w * 0.5);
  const wh = 1.75;
  const y0 = 0.75;
  const side = (w - ww) / 2;
  const cx = w / 2;
  const T = 0.28;
  p.box(side, FLOOR, T, side / 2, FLOOR / 2, -T / 2, b.wall);
  p.box(side, FLOOR, T, w - side / 2, FLOOR / 2, -T / 2, b.wall);
  p.box(ww, y0, T, cx, y0 / 2, -T / 2, b.wall);
  p.box(ww, FLOOR - y0 - wh, T, cx, FLOOR - (FLOOR - y0 - wh) / 2, -T / 2, b.wall);
  // A few odd bricks, so the wall isn't one flat colour.
  for (let k = 0; k < 7; k++) {
    const left = k % 2 === 0;
    const bx = left ? 0.22 + hash(n + k) * Math.max(0.05, side - 0.45) : w - 0.22 - hash(n + k) * Math.max(0.05, side - 0.45);
    p.box(0.32, 0.12, 0.03, bx, 0.25 + hash(n + k + 9) * 2.5, 0.01, b.trim);
  }
  const fr = "#f7f3ea";
  const my = y0 + wh / 2;
  [-1, 1].forEach((s) => p.box(0.1, wh, 0.14, cx + s * (ww / 2 - 0.05), my, -0.1, fr));
  p.box(ww, 0.1, 0.14, cx, y0 + 0.05, -0.1, fr);
  p.box(ww, 0.1, 0.14, cx, y0 + wh - 0.05, -0.1, fr);
  p.box(0.06, wh, 0.08, cx, my, -0.1, fr);
  p.box(ww, 0.06, 0.08, cx, my + 0.3, -0.1, fr);
  p.box(ww + 0.3, 0.1, 0.3, cx, y0 - 0.05, 0.06, b.trim); // sill
  p.box(ww + 0.36, 0.2, 0.12, cx, y0 + wh + 0.1, 0.04, b.trim); // lintel
  p.box(0.22, 0.3, 0.16, cx, y0 + wh + 0.12, 0.06, b.trim); // keystone
  [-1, 1].forEach((s) => p.box(0.28, wh * (0.7 + hash(n) * 0.2), 0.05, cx + s * (ww / 2 - 0.22), my + 0.12, -0.22, "#fbf7ee")); // curtains
  if (glassIn) p.glass(ww - 0.1, wh - 0.1, 0.03, cx, my, -0.12, "#8fc3dc");
  if (b.shutters)
    [-1, 1].forEach((s) => {
      const sx = cx + s * (ww / 2 + 0.24);
      p.box(0.4, wh, 0.06, sx, my, 0.04, b.shutters!);
      for (let k = 0; k < 6; k++) p.box(0.32, 0.05, 0.03, sx, y0 + 0.2 + k * 0.27, 0.08, b.trim);
    });
  if (b.balcony && (i + f) % 2 === 0) {
    p.box(ww + 0.9, 0.12, 0.85, cx, 0.08, 0.42, b.trim);
    for (let k = 0; k <= 9; k++) p.box(0.035, 0.85, 0.035, cx - ww / 2 - 0.4 + (k * (ww + 0.8)) / 9, 0.55, 0.8, "#2f3336");
    p.box(ww + 0.9, 0.06, 0.06, cx, 0.98, 0.8, "#2f3336");
    [-1, 1].forEach((s) => {
      p.box(0.05, 0.06, 0.8, cx + s * (ww / 2 + 0.42), 0.98, 0.42, "#2f3336");
      for (let k = 0; k < 3; k++) p.box(0.035, 0.85, 0.035, cx + s * (ww / 2 + 0.42), 0.55, 0.15 + k * 0.25, "#2f3336");
    });
  } else if ((i + f + b.n) % 3 === 0) {
    p.box(ww, 0.22, 0.26, cx, y0 + 0.1, 0.16, "#b5663f"); // window box
    for (let k = 0; k < 6; k++) p.blob(0.11, cx - ww / 2 + 0.12 + k * ((ww - 0.2) / 5), y0 + 0.3, 0.17, ["#f25c7a", "#4f8f45", "#ffd04a"][(k + n) % 3]);
  }
};

// Glass flying out of one window opening. d: seconds since it burst.
const shards = (p: Parts, count: number, w: number, h: number, x: number, y: number, n: number, d: number) => {
  if (d <= 0 || d > 2.6) return;
  for (let k = 0; k < count; k++) {
    const r = (j: number) => hash(n * 5.3 + k * 2.7 + j);
    const s = 0.1 + r(1) * 0.2;
    const py = y + (r(2) - 0.5) * h + (r(3) * 2.5) * d - 4.9 * d * d;
    if (py < 0.05) continue;
    p.glass(s, s * (0.7 + r(4)), 0.02, x + (r(5) - 0.5) * w + (3 + r(6) * 9) * d, py, FRONT + 0.1 + (1.5 + r(7) * 4.5) * d, "#d8f1fa", [d * 9 * r(8), d * 7 * r(9), d * 8]);
  }
};

// e: seconds since the ground stopped (below 0 = before).
export const building = (p: Parts, b: Building, e: number) => {
  const x0 = b.x - b.w / 2;
  const bw = b.w / b.bays;
  const H = buildingHeight(b);
  const d = Math.max(0, e);
  const zc = FRONT - DEPTH / 2;
  const broken = b.opens !== undefined && e > b.opens;

  // The shell: back, sides and floors.
  p.box(b.w, H, 0.2, b.x, H / 2, FRONT - DEPTH, b.wall);
  [x0 + 0.13, x0 + b.w - 0.13].forEach((x) => p.box(0.26, H, DEPTH, x, H / 2, zc, b.wall));
  for (let f = 0; f <= b.floors; f++) p.box(b.w - 0.1, 0.22, DEPTH - 0.35, b.x, GROUND + f * FLOOR - 0.11, zc - 0.15, f === b.floors ? "#8d8a84" : "#b58a5f");

  // Upper floors.
  for (let f = 0; f < b.floors; f++) {
    const y = GROUND + f * FLOOR;
    for (let i = 0; i < b.bays; i++) {
      const px = x0 + i * bw;
      room(p, b, f, i, px + bw / 2, y, bw, e);
      const tb = burstAt(b, f, i);
      const dd = e - openAt(b, f, i);
      if (dd <= 0) {
        p.at([px, y, FRONT], [0, 0, 0], () => panel(p, b, f, i, bw, e < tb));
      } else {
        const r = (k: number) => hash(b.n * 3 + f * 11 + i * 5 + k);
        // It falls, then lies flat on the pavement as rubble.
        const landAt = (1 + Math.sqrt(1 + 19.6 * (y - 0.4))) / 9.8;
        const go = Math.min(dd, landAt);
        const down = Math.max(0.4, y + go - 4.9 * go * go);
        const pos: R3 = [px + (2.5 + r(1) * 2.5) * go, down, FRONT + (2.2 + r(2) * 1.8) * go];
        p.at(pos, [(go / landAt) * (1.35 + r(3) * 0.15), go * (r(4) - 0.5) * 0.6, -go * r(5) * 0.35], () =>
          p.apart(Math.max(0, go - 0.28) * 0.42, b.n + f * 7 + i, () => panel(p, b, f, i, bw, false)),
        );
      }
      shards(p, 9, 1.3, 1.7, px + bw / 2, y + 1.6, b.n * 7 + f * 3 + i, e - tb);
    }
    if (!broken) p.box(b.w + 0.1, 0.16, 0.14, b.x, y, FRONT + 0.05, b.trim); // band between floors
  }

  // Shop front.
  const tb = burstAt(b, 9, 0);
  const sh = GROUND - 0.75;
  p.box(b.w, 0.6, 0.22, b.x, GROUND - 0.35, FRONT - 0.02, b.shop);
  const doorX = b.x + (b.n % 2 ? 1 : -1) * b.w * 0.3;
  [x0 + 0.2, x0 + b.w - 0.2, doorX - 0.7, doorX + 0.7].forEach((x) => {
    p.box(0.3, sh, 0.26, x, sh / 2, FRONT, b.shop);
    p.box(0.38, 0.22, 0.32, x, 0.11, FRONT + 0.02, b.trim);
  });
  p.box(1.1, 0.12, 0.7, doorX, 0.06, FRONT + 0.3, "#b9b4a8"); // step
  p.box(1.05, sh - 0.35, 0.08, doorX, sh / 2 - 0.05, FRONT - 0.08, b.sign);
  if (e < tb) p.glass(0.75, 1.3, 0.04, doorX, 1.6, FRONT - 0.02, "#bfe3ef");
  p.box(0.75, 1.3, 0.02, doorX, 1.6, FRONT - 0.035, "#4b5a5e");
  p.box(0.06, 0.3, 0.1, doorX + 0.4, 1.15, FRONT, "#e2c25f");
  // Big window: what's left of the door side, with shelves of goods behind it.
  const wl = b.n % 2 ? x0 + 0.35 : doorX + 0.85;
  const wr = b.n % 2 ? doorX - 0.85 : x0 + b.w - 0.35;
  const wx = (wl + wr) / 2;
  const ww = wr - wl;
  p.box(ww, 0.6, 0.2, wx, 0.3, FRONT, b.shop);
  p.box(ww - 0.3, 0.3, 0.03, wx, 0.32, FRONT + 0.11, b.trim);
  if (e < tb) p.glass(ww, sh - 0.65, 0.04, wx, 0.6 + (sh - 0.65) / 2, FRONT - 0.05, "#bfe3ef");
  [1, 2].forEach((k) => p.box(0.06, sh - 0.6, 0.1, wl + (ww * k) / 3, sh / 2 + 0.3, FRONT - 0.04, b.shop));
  p.box(b.w - 0.4, GROUND, 0.1, b.x, GROUND / 2, FRONT - 2.2, "#e9dcc2");
  for (let s = 0; s < 2; s++) {
    p.box(ww, 0.07, 0.6, wx, 0.95 + s * 0.75, FRONT - 1.1, "#a8713f");
    for (let k = 0; k < Math.floor(ww / 0.36); k++) {
      const fly = Math.max(0, e - tb - hash(b.n + k + s * 9) * 0.25);
      const hh = 0.22 + hash(b.n + k * 3 + s) * 0.22;
      const gy = Math.max(0.1, 1 + s * 0.75 + hh / 2 + 2 * fly - 4.9 * fly * fly);
      p.box(0.24, hh, 0.22, wl + 0.2 + k * 0.36 + fly * 6, gy, FRONT - 1.1 + fly * (3 + hash(k + s) * 2), ["#e2a14d", "#c8574c", "#f3e3b5", "#5f9a8a"][(k + b.n + s) % 4], [fly * 5, fly * 3, 0]);
    }
  }
  shards(p, 34, ww, sh - 0.6, wx, 1.7, b.n * 11, e - tb);

  // Awning: rips off as one, still folding.
  const aw = Math.max(0, e - 0.12 - hash(b.n) * 0.2);
  p.at([wx + aw * 11, GROUND - 0.65 + aw * 2.6 - 3.2 * aw * aw, FRONT + 0.1 + aw * 3], [aw * 3, aw * 1.5, -aw * 4], () => {
    const n = Math.max(4, Math.round(ww / 0.42));
    for (let k = 0; k < n; k++) {
      const ax = -ww / 2 + (k + 0.5) * (ww / n);
      p.box(ww / n, 0.05, 1.5, ax, -0.28, 0.68, b.awning[k % 2], [0.38 + (aw > 0 ? Math.sin(k + aw * 20) * 0.2 : 0), 0, 0]);
      p.box(ww / n, 0.22, 0.04, ax, -0.64, 1.38, b.awning[k % 2]);
    }
  });

  // Roof.
  // The stone edge of the roof, in lengths: they drop one after another once the wall under them goes.
  const lengths = 7;
  for (let k = 0; k < lengths; k++) {
    const q = b.opens === undefined ? 0 : Math.max(0, e - b.opens - 0.2 - (k / lengths) * 0.5 - hash(b.n + k) * 0.3);
    const cy = H + 0.02 - 4.9 * q * q;
    if (cy < 0.1) continue;
    const lw = (b.w + 0.35) / lengths;
    p.at([x0 - 0.17 + (k + 0.5) * lw + q * 3, cy, FRONT + 0.08 + q * 2.6], [q * 2.4, q * 0.6, -q * 1.5 * hash(k)], () => {
      p.box(lw, 0.24, 0.5, 0, 0, 0, b.trim);
      for (let j = 0; j < 3; j++) p.box(0.2, 0.18, 0.24, (j - 1) * (lw / 3), -0.2, 0.08, b.trim); // brackets
    });
  }
  const peel = (k: number) => Math.max(0, e - 0.18 - hash(b.n * 2 + k) * 1.5);
  if (b.roof === "tiles") {
    const rows = 7;
    const cols = Math.round(b.w / 0.55);
    p.box(b.w, 0.1, 4.2, b.x, H + 1.36, FRONT - 1.75, "#7d5a41", [0.62, 0, 0]);
    p.box(b.w, 0.1, 4.2, b.x, H + 1.36, FRONT - 5.25, "#a34a34", [-0.62, 0, 0]);
    // The roof's body, stepped up to the ridge, so it is solid from the side and back.
    for (let r = 0; r < rows; r++) p.box(b.w - 0.1, 0.38, 2 * (3.5 - r * 0.52) - 0.3, b.x, H + 0.08 + r * 0.37, FRONT - 3.5, b.wall);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const q = peel(r * 40 + c);
        const ty = H + 0.28 + r * 0.37 + 1.5 * q * (q > 0 ? 1 + hash(r + c) * 2 : 0) - (q > 0 ? 3.6 * q * q : 0);
        if (ty < 0.05) continue;
        p.box(0.53, 0.07, 0.62, x0 + (c + 0.5) * (b.w / cols) + q * (7 + hash(c + r * 3) * 5), ty, FRONT + 0.15 - r * 0.52 + q * 2 * hash(c * 5 + r), ["#b4543b", "#a34a34", "#c4664a"][(r * 3 + c) % 3], [0.62 + q * 6, q * 4, q * 5]);
      }
  } else if (b.roof === "mansard") {
    // Steep grey slate roof with little dormer windows that tear off.
    p.box(b.w, 0.12, 2.6, b.x, H + 1.45, FRONT - 0.9, "#6f7a85", [1.05, 0, 0]);
    p.box(b.w - 0.1, 2.5, 3.6, b.x, H + 1.25, FRONT - 3.2, "#6f7a85");
    p.box(b.w, 0.1, 3.8, b.x, H + 2.55, FRONT - 3.2, "#5c6670");
    for (let i = 0; i < b.bays; i++) {
      const q = Math.max(0, e - 0.2 - hash(b.n * 5 + i) * 0.8);
      const dx = x0 + (i + 0.5) * (b.w / b.bays);
      p.at([dx + q * 8, H + 1.1 + q * 2 - 4 * q * q, FRONT - 0.55 + q * 2], [q * 3, q, -q * 4], () => {
        p.box(1.1, 1.3, 1, 0, 0.3, 0, "#f1e8d6");
        p.box(1.3, 0.12, 1.2, 0, 1.02, 0, "#5c6670", [0, 0, 0.3]);
        p.box(1.3, 0.12, 1.2, 0, 1.02, 0, "#5c6670", [0, 0, -0.3]);
        p.glass(0.6, 0.8, 0.03, 0, 0.3, 0.51, "#8fc3dc");
        p.box(0.7, 0.06, 0.06, 0, 0.73, 0.52, "#f7f3ea");
      });
    }
  } else if (b.roof === "tin") {
    // Corrugated metal sheets that peel off one by one and tumble away.
    const sheets = Math.round(b.w / 1.1);
    for (let k = 0; k < sheets; k++) {
      const q = Math.max(0, e - 0.08 - hash(b.n * 3 + k) * 0.6);
      const sx = x0 + (k + 0.5) * (b.w / sheets);
      p.at([sx + q * 11, H + 0.55 + q * 3.5 - 3 * q * q, FRONT - 3.5 + q * 2.4], [q * 4 + 0.12, q * 2, -q * 5], () => {
        for (let j = 0; j < 5; j++) p.box(0.2, 0.06, 7.6, -0.44 + j * 0.22, j % 2 ? 0.04 : 0, 0, k % 3 ? "#b9bec2" : "#a5794f");
      });
    }
    p.box(b.w, 0.5, 0.18, b.x, H + 0.1, FRONT - 0.05, b.trim);
  } else {
    p.box(b.w, 0.6, 0.2, b.x, H + 0.42, FRONT - 0.05, b.wall);
    p.box(b.w + 0.1, 0.1, 0.32, b.x, H + 0.75, FRONT - 0.05, b.trim);
    // Water tank on legs: tips off.
    const q = Math.max(0, e - 0.3);
    p.at([b.x - b.w * 0.2 + q * 6, H + q * 1.5 - 2.6 * q * q, FRONT - 2.2 + q], [0, 0, -q * 1.8], () => {
      [-0.5, 0.5].forEach((x) => [-0.5, 0.5].forEach((z) => p.box(0.08, 1, 0.08, x, 0.5, z, "#4a4d50")));
      p.cyl(0.8, 1.3, 0, 1.65, 0, "#9a6b45");
      [1.2, 1.65, 2.1].forEach((y) => p.cyl(0.83, 0.06, 0, y, 0, "#4a4d50"));
      p.cyl(0.6, 0.2, 0, 2.4, 0, "#6f4c32");
    });
  }
  // Chimney and TV aerial.
  const q = Math.max(0, e - 0.25 - hash(b.n + 4) * 0.3);
  p.at([b.x + b.w * 0.28 + q * 5, H + 0.9 + q - 4 * q * q, FRONT - 2.6], [0, 0, -q * 3], () =>
    p.apart(q * 0.9, b.n, () => {
      for (let k = 0; k < 10; k++) p.box(0.38, 0.28, 0.7, (k % 2) * 0.39 - 0.2, 0.15 + Math.floor(k / 2) * 0.3, 0, k % 3 ? "#a5583f" : "#944c36");
      [-0.2, 0.2].forEach((x) => p.cyl(0.12, 0.35, x, 1.75, 0, "#c4764f"));
    }),
  );
  p.at([b.x + q * 8, H + 0.7, FRONT - 1.8], [0, 0, -Math.min(1.5, q * 5)], () => {
    p.cyl(0.025, 1.9, 0, 0.95, 0, "#4a4d50");
    for (let k = 0; k < 4; k++) p.box(0.9 - k * 0.15, 0.03, 0.03, 0, 1.2 + k * 0.2, 0, "#4a4d50");
  });
  // Drainpipe.
  p.cyl(0.07, H, x0 + 0.12, H / 2, FRONT + 0.12, "#6d7275", [0, 0, d > 0 ? -0.03 : 0]);

  // Loose bricks once the front is coming off.
  if (broken) {
    const s = e - b.opens!;
    for (let k = 0; k < 90; k++) {
      const r = (j: number) => hash(b.n + k * 1.9 + j);
      const t = s - r(1) * 1.2;
      if (t <= 0) continue;
      const y = GROUND + r(2) * b.floors * FLOOR + 1.5 * t - 4.9 * t * t;
      const land = y < 0.08;
      const tt = land ? Math.min(t, 1.9) : t;
      p.box(0.32, 0.14, 0.16, x0 + r(3) * b.w + (2 + r(4) * 4) * tt, Math.max(0.08, y), FRONT + 0.3 + (1 + r(5) * 4) * tt, k % 3 ? b.wall : b.trim, [tt * 6 * r(6), tt * 4, tt * 5 * r(7)]);
    }
  }
};

// Plain buildings far away: a shape and some windows, nothing that moves.
export const farBuilding = (p: Parts, n: number, x: number, z: number, w: number, h: number, c: string) => {
  p.box(w, h, 6, x, h / 2, z, c);
  p.box(w + 0.3, 0.3, 6.3, x, h, z, "#8d8a84");
  const cols = Math.floor(w / 1.7);
  for (let r = 0; r < Math.floor(h / 2.8); r++)
    for (let i = 0; i < cols; i++)
      p.box(0.85, 1.3, 0.06, x - w / 2 + ((i + 0.5) * w) / cols, 1.7 + r * 2.8, z + 3.02, hash(n + r * 9 + i) > 0.82 ? "#ffe2a0" : "#6f93a8");
};
