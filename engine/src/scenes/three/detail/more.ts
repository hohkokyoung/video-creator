import { clamp01, hash } from "../kit";
import type { Parts, R3 } from "./parts";

// More detailed things for the town looks: palms, market stalls, mopeds, boats, a jet, an iron lattice
// tower, glass towers. Same rules as things.ts: added to a Parts list, worked out from time only.

const FRONDS = ["#3f8f45", "#4fa352", "#5cb35a"];
// A palm about 7 m tall. e: seconds since the stop (fronds tear off, the trunk bends east).
export const palm = (p: Parts, n: number, e: number, t: number) => {
  const d = Math.max(0, e);
  const bend = (d > 0 ? 0.55 * (1 - Math.exp(-4 * d)) : 0) + Math.sin(t * 1.3 + n) * 0.02;
  const lean = (hash(n) - 0.5) * 0.25;
  const seg = (k: number, inner: () => void): void => {
    p.at([0, k === 0 ? 0 : 1.05, 0], [0, 0, -(bend + lean) / 7], () => {
      p.cyl(0.19 - k * 0.012, 1.08, 0, 0.53, 0, k % 2 ? "#9a7550" : "#8a6644");
      p.cyl(0.21 - k * 0.012, 0.1, 0, 0.05, 0, "#7a5a3c"); // trunk rings
      if (k < 6) seg(k + 1, inner);
      else p.at([0, 1.1, 0], [0, 0, 0], inner);
    });
  };
  seg(0, () => {
    for (let i = 0; i < 9; i++) {
      const gone = d - 0.15 - hash(n + i) * 0.9;
      const a = (i / 9) * Math.PI * 2 + hash(n + i + 3);
      const pos: R3 = gone > 0 ? [gone * (9 + hash(i) * 5), gone * 2.5 - 3 * gone * gone, gone * (hash(i + n) - 0.5) * 3] : [0, 0, 0];
      p.at(pos, gone > 0 ? [gone * 4, gone * 3, -gone * 5] : [0, a, 0], () => {
        for (let k = 0; k < 5; k++) p.box(0.62, 0.05, 0.42 - k * 0.06, 0.35 + k * 0.55, -0.12 - k * k * 0.07, 0, FRONDS[(i + k) % 3], [0, 0, -0.25 - k * 0.14]);
      });
    }
    for (let i = 0; i < 4; i++) p.blob(0.15, Math.cos(i * 1.6) * 0.22, -0.2, Math.sin(i * 1.6) * 0.22, "#6b4a2b");
  });
};

const FRUIT = ["#f2a32b", "#e8382e", "#f5d33f", "#6fbf4a", "#b0458c"];
export const stall = (p: Parts, n: number, canopy: [string, string]) => {
  p.box(2, 0.08, 1, 0, 0.85, 0, "#a8713f");
  [-0.9, 0.9].forEach((x) => [-0.42, 0.42].forEach((z) => p.box(0.07, 0.85, 0.07, x, 0.42, z, "#6f4c32")));
  for (let k = 0; k < 5; k++) {
    p.box(0.36, 0.14, 0.75, -0.76 + k * 0.38, 0.96, 0, "#c79a62"); // crates of fruit
    for (let j = 0; j < 6; j++) p.blob(0.08, -0.82 + k * 0.38 + (j % 2) * 0.12, 1.08 + Math.floor(j / 2) * 0.06, -0.25 + Math.floor(j / 2) * 0.22, FRUIT[(k + n) % 5]);
  }
  [-0.95, 0.95].forEach((x) => p.box(0.05, 1.3, 0.05, x, 1.5, -0.45, "#6f4c32"));
  for (let k = 0; k < 6; k++) p.box(0.34, 0.04, 1.3, -0.85 + k * 0.34, 2.12, 0.05, canopy[k % 2], [0.28, 0, 0]);
};

export const moped = (p: Parts, paint: string) => {
  [-0.5, 0.5].forEach((x) => {
    p.cyl(0.25, 0.1, x, 0.25, 0, "#222326", [Math.PI / 2, 0, 0]);
    p.cyl(0.13, 0.12, x, 0.25, 0, "#c9ccd1", [Math.PI / 2, 0, 0]);
  });
  p.box(0.75, 0.32, 0.34, -0.1, 0.52, 0, paint);
  p.box(0.5, 0.1, 0.3, -0.2, 0.74, 0, "#2b2422");
  p.box(0.1, 0.7, 0.12, 0.42, 0.62, 0, paint, [0, 0, -0.3]);
  p.box(0.06, 0.06, 0.6, 0.55, 0.98, 0, "#2b2422");
  p.box(0.08, 0.12, 0.16, 0.56, 0.82, 0, "#fff3c4");
  p.box(0.24, 0.2, 0.3, -0.52, 0.72, 0, "#5a5d62"); // box on the back
};

// A fishing boat about 6 m long, bow toward +x.
export const boat = (p: Parts, paint: string) => {
  for (let k = 0; k < 5; k++) {
    const w = [1.2, 1.7, 1.9, 1.8, 1.2][k];
    p.box(1.2, 0.9, w, -2.4 + k * 1.2, 0.45, 0, paint);
  }
  p.box(6, 0.16, 1.95, 0, 0.95, 0, "#f4efe2");
  p.box(6.1, 0.18, 1.98, 0, 0.15, 0, "#9b2f2a");
  p.box(1.6, 1.1, 1.3, -1.2, 1.55, 0, "#f4efe2");
  p.box(1.7, 0.1, 1.4, -1.2, 2.15, 0, paint);
  [-0.66, 0.66].forEach((z) => p.box(0.9, 0.35, 0.03, -1.1, 1.7, z, "#4e6d84"));
  p.cyl(0.05, 3.2, 0.6, 2.6, 0, "#e9e2d2");
  p.box(0.04, 0.04, 1.8, 0.6, 3.6, 0, "#e9e2d2");
  for (let k = 0; k < 3; k++) p.blob(0.12, 1.8 + k * 0.4, 1.12, (k - 1) * 0.4, "#f2a32b"); // floats
};

// A passenger jet about 34 m long, nose toward +x.
export const jet = (p: Parts) => {
  const body = "#f4f5f7";
  const tail = "#2f6bbf";
  p.cyl(2, 26, 0, 0, 0, body, [0, 0, Math.PI / 2]);
  p.blob([3.6, 1.95, 1.95], 13.2, -0.05, 0, body);
  p.box(1.6, 0.6, 2.2, 14.6, 0.55, 0, "#2b3440"); // cockpit glass
  p.cyl(1.9, 6, -15.4, 0.2, 0, body, [0, 0, Math.PI / 2 + 0.12]);
  p.blob([2.8, 1.1, 1.2], -18.6, 0.55, 0, body);
  p.box(4.8, 6.2, 0.4, -16.8, 3.6, 0, tail, [0, 0, 0.62]);
  [-1, 1].forEach((s) => {
    p.box(3.4, 0.25, 6.2, -16.5, 0.7, s * 3.4, body, [0, s * 0.45, 0]);
    p.box(7.2, 0.45, 15.5, 0.5, -1, s * 8.6, body, [0, s * 0.55, s * 0.05]);
    p.box(1.4, 1.1, 0.25, -2.6, -0.4, s * 16, tail, [0, s * 0.55, 0]); // wingtip
    p.cyl(1.05, 4.2, 2.3, -2.3, s * 6, "#c9ccd1", [0, 0, Math.PI / 2]);
    p.cyl(0.85, 0.3, 4.45, -2.3, s * 6, "#2b2f36", [0, 0, Math.PI / 2]);
    for (let k = 0; k < 26; k++) p.box(0.42, 0.55, 0.06, -11 + k * 0.85, 0.65, s * 1.98, "#2b3440");
    p.box(25, 0.35, 0.05, 0, -0.35, s * 1.99, tail);
  });
  p.box(26, 0.12, 0.12, 0, 2.02, 0, tail);
};

// The iron lattice tower (Paris), about 90 m tall here. Built from four curving legs, arches, platforms and
// cross-bracing.
export const ironTower = (p: Parts) => {
  const c = "#6e5d4b";
  const H = 90;
  const half = (y: number) => 13 * Math.pow(1 - y / H, 1.9) + 0.9;
  const levels = 30;
  for (let k = 0; k < levels; k++) {
    const y0 = (k / levels) * H;
    const y1 = ((k + 1) / levels) * H;
    const a = half(y0);
    const b = half(y1);
    const len = Math.hypot(a - b, y1 - y0);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
      const ang = Math.atan2(a - b, y1 - y0);
      const leg = (w: number) => p.box(w, len + 0.2, w, sx * (a + b) / 2, (y0 + y1) / 2, sz * (a + b) / 2, c, [sz * ang * 0.72, 0, -sx * ang * 0.72]);
      leg(Math.max(0.35, 1.4 * (1 - y0 / H)));
    });
    if (k % 2 === 0 && y0 < H * 0.85)
      [-1, 1].forEach((s) => {
        const w = (a + b) * 2;
        p.box(w, 0.18, 0.18, 0, (y0 + y1) / 2, s * (a + b) / 2, c, [0, 0, 0.55]);
        p.box(w, 0.18, 0.18, 0, (y0 + y1) / 2, s * (a + b) / 2, c, [0, 0, -0.55]);
        p.box(0.18, 0.18, w, s * (a + b) / 2, (y0 + y1) / 2, 0, c, [0.55, 0, 0]);
        p.box(0.18, 0.18, w, s * (a + b) / 2, (y0 + y1) / 2, 0, c, [-0.55, 0, 0]);
      });
  }
  [0.06, 0.35, 0.8].forEach((f) => {
    const w = half(f * H) * 2 + 2.4;
    p.box(w, 0.9, w, 0, f * H, 0, c);
    p.box(w + 0.4, 0.4, w + 0.4, 0, f * H + 0.7, 0, "#7d6a55");
  });
  // Arches between the legs at the bottom.
  [-1, 1].forEach((s) =>
    [0, 1].forEach((axis) => {
      for (let k = 0; k < 9; k++) {
        const a = (k / 8) * Math.PI;
        const x = Math.cos(a) * 9.5;
        const y = 2 + Math.sin(a) * 5.5;
        if (axis) p.box(1.2, 0.5, 0.5, x, y, s * 10.8, c, [0, 0, a + Math.PI / 2]);
        else p.box(0.5, 0.5, 1.2, s * 10.8, y, x, c, [-a - Math.PI / 2, 0, 0]);
      }
    }),
  );
  p.cyl(0.35, 9, 0, H + 4, 0, c);
};

export type Tower = { x: number; z: number; w: number; d: number; floors: number; glass: string; frame: string; n: number; shear?: number };
const FLOOR_H = 3.6;
// A glass tower. Cracks spread up from the ground, panes pop out and fall, and above "shear" floors the top
// slides off to the east. e: seconds since the stop. Returns where glass falls, for dust.
export const glassTower = (p: Parts, T: Tower, e: number) => {
  const d = Math.max(0, e);
  const H = T.floors * FLOOR_H;
  const cols = Math.round(T.w / 2);
  const sideCols = Math.round(T.d / 2);
  const crackUp = d * 9; // metres the cracks have climbed
  const shearY = T.shear ? T.shear * FLOOR_H : Infinity;
  const slide = T.shear ? Math.max(0, d - 0.5) : 0;
  const top = (y: number) => y >= shearY;
  const sectionAt = (upper: boolean, fn: () => void) => {
    if (!upper || slide <= 0) return fn();
    const s = slide;
    p.at([T.x + s * s * 1.6, shearY - s * s * 1.2, T.z], [0, 0, -s * s * 0.12], () => p.at([-T.x, -shearY, -T.z], [0, 0, 0], fn));
  };
  [false, true].forEach((upper) =>
    sectionAt(upper, () => {
      const y0 = upper ? Math.min(shearY, H) : 0;
      const y1 = upper ? H : Math.min(shearY, H);
      if (y1 <= y0) return;
      p.box(T.w - 0.6, y1 - y0, T.d - 0.6, T.x, (y0 + y1) / 2, T.z, "#5b6670"); // core behind the glass
      const front = T.z + T.d / 2;
      const left = T.x - T.w / 2;
      for (let f = Math.round(y0 / FLOOR_H); f < Math.round(y1 / FLOOR_H); f++) {
        const y = f * FLOOR_H;
        p.box(T.w + 0.1, 0.35, 0.18, T.x, y + 0.17, front + 0.05, T.frame);
        p.box(0.18, 0.35, T.d + 0.1, left - 0.05, y + 0.17, T.z, T.frame);
        const panes: [number, number, boolean][] = [];
        for (let i = 0; i < cols; i++) panes.push([left + (i + 0.5) * (T.w / cols), 0, true]);
        for (let i = 0; i < sideCols; i++) panes.push([0, T.z - T.d / 2 + (i + 0.5) * (T.d / sideCols), false]);
        panes.forEach(([px, pz, isFront], k) => {
          const n = T.n * 1000 + f * 37 + k;
          const cracked = y < crackUp && hash(n) < 0.55 + 0.4 * clamp01(d - 1);
          const popAt = 0.3 + y / 12 + hash(n + 5) * 1.5;
          const fall = cracked && hash(n + 9) < 0.3 ? d - popAt : -1;
          const w = isFront ? T.w / cols - 0.12 : T.d / sideCols - 0.12;
          const cy = y + 0.35 + (FLOOR_H - 0.35) / 2;
          if (fall > 0) {
            const fy = cy - 4.9 * fall * fall;
            if (fy > 0.3)
              p.glass(isFront ? w : 0.04, FLOOR_H - 0.5, isFront ? 0.04 : w, (isFront ? px : left - 0.3) + fall * 3, fy, (isFront ? front + 0.3 : pz) + fall * 2.2, "#cde8f2", [fall * 3, fall * 2, fall * 4]);
            return;
          }
          const tint = cracked ? "#d6eef6" : T.glass;
          if (isFront) p.glass(w, FLOOR_H - 0.45, 0.05, px, cy, front, tint);
          else p.glass(0.05, FLOOR_H - 0.45, w, left, cy, pz, tint);
          if (cracked) {
            // A dark crack across the pane.
            const a = (hash(n + 2) - 0.5) * 2;
            if (isFront) p.box(w * 0.9, 0.05, 0.02, px, cy, front + 0.04, "#33414a", [0, 0, a]);
            else p.box(0.02, 0.05, w * 0.9, left - 0.04, cy, pz, "#33414a", [a, 0, 0]);
          }
        });
      }
      for (let i = 0; i <= cols; i++) p.box(0.14, y1 - y0, 0.2, left + i * (T.w / cols), (y0 + y1) / 2, front + 0.06, T.frame);
      for (let i = 0; i <= sideCols; i++) p.box(0.2, y1 - y0, 0.14, left - 0.06, (y0 + y1) / 2, T.z - T.d / 2 + i * (T.d / sideCols), T.frame);
      if (upper || shearY > H) {
        p.box(T.w + 0.3, 0.6, T.d + 0.3, T.x, H + 0.3, T.z, T.frame); // roof edge
        p.box(3, 2.2, 3, T.x + T.w * 0.2, H + 1.4, T.z - 1, "#9aa3aa"); // plant room
        p.cyl(0.05, 6, T.x - T.w * 0.25, H + 3.5, T.z, "#d8342c");
      }
    }),
  );
  return { shearY: T.shear ? shearY : -1, slide };
};

// A wooden crate.
export const crate = (p: Parts) => {
  p.box(0.9, 0.9, 0.9, 0, 0.45, 0, "#b98a52");
  [-0.46, 0.46].forEach((z) => {
    for (let k = 0; k < 3; k++) p.box(0.92, 0.06, 0.03, 0, 0.15 + k * 0.3, z, "#8a6238");
    p.box(1.2, 0.08, 0.03, 0, 0.45, z, "#8a6238", [0, 0, 0.78]);
  });
};
