import { bounceY, clamp01, hash } from "../kit";
import type { Parts, R3 } from "./parts";

// Detailed blocky people, cars, trees and street things, each added to a Parts list.

// ---------------- being thrown ----------------

// Where something loose has got to, dt seconds after the ground stopped under it: thrown to +x, tumbling,
// bouncing, slowing down. Each seed flies differently.
export const thrown = (e: number, seed: number, heavy = 0) => {
  const dt = Math.max(0, e - hash(seed + 0.3) * 0.1);
  const slow = (k: number) => (1 - Math.exp(-k * dt)) / k;
  const v = (10 + hash(seed + 1) * 6) * (1 - heavy * 0.25);
  const turn = slow(0.7);
  return {
    dt,
    x: v * slow(0.28),
    y: bounceY(dt, (2.2 + hash(seed + 2) * 4.5) * (1 - heavy * 0.45), 9.8, 0.35),
    z: (hash(seed + 3) - 0.42) * 2.2 * dt,
    rot: [(hash(seed + 4) - 0.5) * 5 * turn, (hash(seed + 5) - 0.5) * 6 * turn, -(2 + hash(seed + 6) * 5) * turn * (1 - heavy * 0.5)] as R3,
  };
};

// ---------------- people ----------------

export type Look = {
  shirt: string;
  pants: string;
  skin: string;
  hair: string;
  shoes: string;
  cap?: string;
  long?: boolean; // long hair
  skirt?: string;
  pack?: string; // backpack
  jacket?: string;
};
export type Pose = {
  hip: [number, number]; // left, right: + = forward
  knee: [number, number]; // + = bent
  arm: [number, number]; // + = forward
  out: [number, number]; // + = out to the side
  elbow: [number, number];
  lean?: number;
  head?: number;
  shocked?: boolean;
};

export const walkPose = (ph: number): Pose => ({
  hip: [Math.sin(ph) * 0.5, -Math.sin(ph) * 0.5],
  knee: [0.12 + 0.85 * Math.max(0, Math.cos(ph)), 0.12 + 0.85 * Math.max(0, -Math.cos(ph))],
  arm: [-Math.sin(ph) * 0.45, Math.sin(ph) * 0.45],
  out: [0.08, 0.08],
  elbow: [0.45, 0.45],
  lean: 0.04,
});
export const sitPose = (n: number, t: number): Pose => ({
  hip: [1.5, 1.45],
  knee: [1.5, 1.4],
  arm: [0.5, 0.75 + Math.sin(t * 1.7 + n) * 0.15],
  out: [0.12, 0.12],
  elbow: [1.1, 1.3 + Math.sin(t * 1.7 + n) * 0.25],
  head: Math.sin(t * 0.9 + n) * 0.3,
});
// Arms and legs flailing, each person differently, calming as they slow down.
export const flailPose = (dt: number, n: number): Pose => {
  const w = (i: number, k: number) => Math.sin(dt * (6 + hash(n + i) * 4) + hash(n + i + 9) * 6.3) * k;
  const calm = Math.max(0.45, 1 - dt * 0.12);
  return {
    hip: [0.5 + w(1, 0.9) * calm, 0.2 + w(2, 0.9) * calm],
    knee: [0.8 + w(3, 0.6), 0.9 + w(4, 0.6)],
    arm: [1.6 + w(5, 1.1) * calm, 1.2 + w(6, 1.2) * calm],
    out: [0.7 + w(7, 0.5), 0.8 + w(8, 0.5)],
    elbow: [0.6 + w(9, 0.5), 0.7 + w(10, 0.5)],
    lean: w(11, 0.35),
    head: w(12, 0.4),
    shocked: true,
  };
};

// A person 1.8 m tall facing +z, feet at y = 0.
export const person = (p: Parts, l: Look, pose: Pose) => {
  const top = l.jacket ?? l.shirt;
  [0, 1].forEach((i) => {
    const s = i ? -1 : 1;
    p.at([0.125 * s, 0.9, 0], [-pose.hip[i], 0, 0], () => {
      const leg = l.skirt ? l.skin : l.pants;
      p.box(0.2, 0.44, 0.22, 0, -0.2, 0, leg);
      p.at([0, -0.42, 0], [pose.knee[i], 0, 0], () => {
        p.box(0.18, 0.42, 0.2, 0, -0.19, 0, leg);
        p.box(0.19, 0.03, 0.21, 0, -0.37, 0, "#f2f0ea"); // sock
        p.box(0.2, 0.1, 0.34, 0, -0.43, 0.06, l.shoes);
        p.box(0.21, 0.03, 0.36, 0, -0.475, 0.06, "#f4f2ee"); // sole
      });
    });
  });
  if (l.skirt) p.box(0.5, 0.36, 0.34, 0, 0.78, 0, l.skirt);
  p.at([0, 0.9, 0], [pose.lean ?? 0, 0, 0], () => {
    p.box(0.46, 0.08, 0.27, 0, 0.02, 0, l.skirt ? l.skirt : "#2a2522"); // belt
    p.box(0.07, 0.06, 0.02, 0, 0.02, 0.14, "#d9b75a");
    p.box(0.48, 0.56, 0.28, 0, 0.33, 0, top);
    if (l.jacket) p.box(0.14, 0.5, 0.02, 0, 0.34, 0.145, l.shirt);
    else p.box(0.12, 0.12, 0.02, 0.12, 0.45, 0.145, "#ffffff"); // pocket
    p.box(0.26, 0.05, 0.24, 0, 0.625, 0, l.shirt); // collar
    p.box(0.14, 0.1, 0.14, 0, 0.67, 0, l.skin);
    if (l.pack) {
      p.box(0.38, 0.46, 0.18, 0, 0.36, -0.23, l.pack);
      p.box(0.28, 0.2, 0.08, 0, 0.26, -0.35, l.pack);
      [-0.16, 0.16].forEach((x) => p.box(0.05, 0.5, 0.02, x, 0.36, 0.15, l.pack!));
    }
    p.at([0, 0.72, 0], [0, pose.head ?? 0, 0], () => {
      p.box(0.34, 0.34, 0.34, 0, 0.17, 0, l.skin);
      p.box(0.06, 0.08, 0.05, 0, 0.13, 0.19, l.skin); // nose
      [-0.085, 0.085].forEach((x) => {
        const big = pose.shocked ? 1.45 : 1;
        p.box(0.075 * big, 0.065 * big, 0.02, x, 0.2, 0.172, "#ffffff");
        p.box(0.035, 0.05, 0.02, x, 0.2, 0.182, "#23201e");
        p.box(0.09, 0.02, 0.02, x, pose.shocked ? 0.29 : 0.255, 0.175, l.hair);
      });
      p.box(pose.shocked ? 0.1 : 0.12, pose.shocked ? 0.1 : 0.025, 0.02, 0, 0.06, 0.172, "#6b2f2b");
      [-0.18, 0.18].forEach((x) => p.box(0.03, 0.08, 0.07, x, 0.17, 0, l.skin)); // ears
      if (l.cap) {
        p.box(0.37, 0.13, 0.37, 0, 0.34, 0, l.cap);
        p.box(0.3, 0.03, 0.18, 0, 0.29, 0.25, l.cap);
      } else {
        p.box(0.37, 0.1, 0.37, 0, 0.36, 0, l.hair);
        p.box(0.37, 0.2, 0.1, 0, 0.26, -0.14, l.hair);
        p.box(0.1, 0.06, 0.08, 0.08, 0.31, 0.16, l.hair);
      }
      if (l.long) p.box(0.36, 0.42, 0.09, 0, 0.08, -0.18, l.hair);
    });
    [0, 1].forEach((i) => {
      const s = i ? -1 : 1;
      p.at([0.3 * s, 0.56, 0], [-pose.arm[i], 0, pose.out[i] * s], () => {
        p.box(0.15, 0.32, 0.17, 0, -0.13, 0, top);
        p.at([0, -0.28, 0], [-pose.elbow[i], 0, 0], () => {
          p.box(0.13, 0.26, 0.14, 0, -0.12, 0, l.jacket ? l.jacket : l.skin);
          p.box(0.12, 0.11, 0.13, 0, -0.29, 0, l.skin); // hand
        });
      });
    });
  });
};

export const dog = (p: Parts, t: number, coat: string) => {
  const s = Math.sin(t * 9) * 0.5;
  p.box(0.62, 0.26, 0.24, 0, 0.42, 0, coat);
  p.box(0.24, 0.24, 0.22, 0.4, 0.6, 0, coat);
  p.box(0.14, 0.11, 0.14, 0.56, 0.55, 0, "#e9ddca");
  p.box(0.05, 0.05, 0.06, 0.64, 0.58, 0, "#23201e");
  [-0.09, 0.09].forEach((z) => p.box(0.07, 0.14, 0.05, 0.36, 0.76, z, "#5a3d28"));
  p.box(0.05, 0.06, 0.26, 0.27, 0.5, 0, "#d2382f"); // collar
  p.box(0.26, 0.06, 0.06, -0.4, 0.56, 0, coat, [0, 0, -0.7 + Math.sin(t * 14) * 0.2]);
  [[0.22, 1], [-0.22, -1]].forEach(([x, k]) => [-0.08, 0.08].forEach((z, i) => p.box(0.08, 0.32, 0.08, x, 0.16, z, coat, [0, 0, s * k * (i ? 1 : -1)])));
};

// ---------------- cars ----------------

const wheel = (p: Parts, x: number, z: number, r = 0.36) => {
  const q: R3 = [Math.PI / 2, 0, 0];
  p.cyl(r, 0.24, x, r, z, "#222326", q);
  p.cyl(r * 0.6, 0.26, x, r, z, "#c9ccd1", q);
  p.cyl(r * 0.18, 0.29, x, r, z, "#5b5e63", q);
};

export type CarKind = "car" | "taxi" | "van" | "bus";
// Drawn facing +x, wheels at y = 0. loose: seconds since it started to come apart (below 0 = whole).
export const car = (p: Parts, kind: CarKind, paint: string, seed: number, loose: number) => {
  const gone = Math.max(0, loose);
  // A piece that tears off and flies its own way.
  const off = (k: number, fn: () => void) => {
    const d = Math.max(0, gone - hash(seed + k) * 0.6);
    // It gets a couple of metres clear, then tumbles along near the car rather than sailing off.
    const far = 1 - Math.exp(-1.6 * d);
    p.at([(hash(seed + k + 1) - 0.3) * 4 * far, 0.7 * far * hash(seed + k + 2), (hash(seed + k + 3) - 0.5) * 5 * far], [d * 2 * hash(seed + k), d * 1.5, d * 2], fn);
  };
  const glass = (w: number, h: number, d: number, x: number, y: number, z: number, rot?: R3) => {
    if (gone <= 0) p.glass(w, h, d, x, y, z, "#bfe0ee", rot);
  };
  if (kind === "bus") {
    p.box(8.6, 1.15, 2.4, 0, 1.05, 0, paint);
    p.box(8.6, 0.16, 2.42, 0, 1.5, 0, "#f6f3ea");
    p.box(8.6, 0.2, 2.4, 0, 2.95, 0, paint);
    p.box(3, 0.16, 1.6, -1, 3.12, 0, "#dcdcd8");
    for (let i = 0; i < 8; i++) {
      const x = -4.2 + i * 1.2;
      [-1.16, 1.16].forEach((z) => {
        p.box(0.12, 1.3, 0.08, x, 2.2, z, "#30353b");
        if (i < 7) glass(1.08, 1.2, 0.04, x + 0.6, 2.2, z);
      });
      if (i > 0 && i < 7) [-0.65, 0.65].forEach((z) => p.box(0.45, 0.8, 0.8, x, 2, z, "#3d63a8")); // seats
    }
    glass(0.05, 1.25, 2.1, 4.28, 2.2, 0);
    p.box(0.1, 0.3, 1.5, 4.3, 2.95, 0, "#1f2226");
    p.box(0.05, 0.16, 1.1, 4.36, 2.95, 0, "#ffb638");
    [-0.85, 0.85].forEach((z) => {
      p.box(0.08, 0.2, 0.36, 4.32, 0.85, z, "#fff3c4");
      p.box(0.08, 0.2, 0.3, -4.32, 0.85, z, "#d8342c");
    });
    [-2.9, 2.8].forEach((x, i) => [-1.1, 1.1].forEach((z, j) => off(20 + i * 2 + j, () => wheel(p, x, z, 0.46))));
    return;
  }
  const van = kind === "van";
  p.box(4, 0.5, 1.72, 0, 0.62, 0, paint);
  p.box(4.05, 0.08, 1.76, 0, 0.42, 0, "#2c2f33"); // trim
  if (van) {
    p.box(2.5, 1.2, 1.7, -0.75, 1.45, 0, paint);
    p.box(1.3, 0.12, 0.03, -0.8, 1.5, 0.87, "#ffffff");
  } else {
    p.box(1.15, 0.2, 1.62, 1.38, 0.94, 0, paint); // bonnet
    p.box(0.7, 0.24, 1.62, -1.6, 0.95, 0, paint); // boot
    p.box(1.75, 0.1, 1.42, -0.35, 1.6, 0, paint); // roof
    p.box(0.1, 0.66, 0.1, -1.2, 1.26, 0.68, paint, [0, 0, -0.35]);
    p.box(0.1, 0.66, 0.1, -1.2, 1.26, -0.68, paint, [0, 0, -0.35]);
    [-0.68, 0.68].forEach((z) => {
      p.box(0.1, 0.62, 0.08, -0.3, 1.26, z, paint);
      p.box(0.09, 0.72, 0.08, 0.66, 1.25, z, paint, [0, 0, 0.5]);
      glass(0.8, 0.5, 0.03, -0.76, 1.28, z);
      glass(0.75, 0.5, 0.03, 0.14, 1.28, z);
    });
    glass(0.04, 0.66, 1.36, -1.24, 1.26, 0, [0, 0, -0.35]);
    [-0.35, 0.35].forEach((z) => {
      p.box(0.45, 0.12, 0.45, 0.05, 0.96, z, "#3a3431"); // seats
      p.box(0.12, 0.55, 0.45, -0.22, 1.2, z, "#3a3431");
    });
  }
  glass(0.04, van ? 0.75 : 0.72, 1.4, van ? 0.72 : 0.68, van ? 1.3 : 1.26, 0, [0, 0, van ? 0.35 : 0.5]);
  off(1, () => {
    // Bonnet or front panel with lights and grille.
    p.box(0.1, 0.22, 0.95, 2.02, 0.68, 0, "#26292d");
    p.box(0.14, 0.14, 1.74, 2.04, 0.46, 0, "#c9ccd1");
    p.box(0.03, 0.1, 0.42, 2.12, 0.48, 0, "#f5f1dc"); // plate
  });
  off(5, () => p.box(0.14, 0.14, 1.74, -2.04, 0.46, 0, "#c9ccd1"));
  [-0.64, 0.64].forEach((z) => {
    p.box(0.08, 0.2, 0.3, 2.01, 0.7, z, "#fff3c4");
    p.box(0.08, 0.2, 0.26, -2.01, 0.74, z, "#d8342c");
  });
  [-1, 1].forEach((s, i) =>
    off(9 + i * 4, () => {
      const z = 0.872 * s;
      p.box(0.95, 0.46, 0.04, 0.12, 0.66, z, paint); // door
      p.box(0.02, 0.46, 0.05, 0.6, 0.66, z, "#2c2f33");
      p.box(0.02, 0.46, 0.05, -0.36, 0.66, z, "#2c2f33");
      p.box(0.16, 0.04, 0.06, -0.2, 0.78, z + 0.02 * s, "#e6e8ea");
      p.box(0.12, 0.13, 0.16, 0.62, 1.02, 0.96 * s, paint); // mirror
    }),
  );
  if (kind === "taxi") {
    p.box(0.28, 0.2, 0.7, -0.3, 1.75, 0, "#fff6cf");
    for (let i = 0; i < 12; i++) [-0.9, 0.9].forEach((z) => p.box(0.14, 0.09, 0.02, -1.6 + i * 0.28, i % 2 ? 0.82 : 0.73, z, "#23252a"));
  }
  [-1.25, 1.25].forEach((x, i) => [-0.8, 0.8].forEach((z, j) => off(20 + i * 2 + j, () => wheel(p, x, z))));
};

// ---------------- trees ----------------

const LEAVES = ["#4f9a4a", "#5fae55", "#3f8442", "#74bd5f"];
const crown = (p: Parts, n: number, keep: number) => {
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + hash(n + i);
    p.at([0, 2.5 + i * 0.22, 0], [0, a, -0.85], () => p.cyl(0.07, 1.5, 0, 0.7, 0, "#6f5138"));
  }
  for (let i = 0; i < 15; i++) {
    if (hash(n + i * 7) > keep) continue;
    const a = i * 2.4;
    const r = i < 2 ? 0.2 : 0.75 + hash(n + i) * 0.65;
    const s = 0.5 + hash(n + i + 40) * 0.42;
    p.blob([s, s * 0.85, s], Math.cos(a) * r, 3.3 + hash(n + i + 20) * 1.7, Math.sin(a) * r, LEAVES[i % 4], [i, i * 2, 0]);
  }
};
// e: seconds since the stop. how: what happens to this tree.
export const tree = (p: Parts, n: number, e: number, t: number, how: "bend" | "snap" | "uproot") => {
  const sway = Math.sin(t * 1.6 + n) * 0.015;
  const d = Math.max(0, e);
  const keep = 1 - clamp01(d / 2.5) * 0.45;
  const trunk = (h: number) => {
    p.cyl(0.2, h, 0, h / 2, 0, "#7a5a3e");
    p.cyl(0.27, 0.3, 0, 0.15, 0, "#6f5138");
  };
  p.box(1.5, 0.05, 1.5, 0, 0.03, 0, "#6b4e37"); // soil square
  for (let i = 0; i < 4; i++) p.box(i % 2 ? 0.08 : 1.6, 0.1, i % 2 ? 1.6 : 0.08, i % 2 ? (i - 2) * 0.78 : 0, 0.06, i % 2 ? 0 : (i - 1) * 0.78, "#8b9094");
  if (how === "uproot" && d > 0) {
    const a = clamp01(d / 0.9) ** 2 * 1.45;
    p.at([d * 2.2, 0.15 + clamp01(d) * 0.5, 0], [0, 0, -a], () => {
      trunk(2.8);
      crown(p, n, keep);
      p.blob([0.75, 0.5, 0.75], 0, -0.2, 0, "#5d4330");
      for (let i = 0; i < 9; i++) p.at([0, -0.25, 0], [0, i * 0.7, 2 + hash(n + i) * 0.7], () => p.cyl(0.045, 1, 0, 0.6, 0, "#7d6048"));
    });
    return;
  }
  if (how === "snap" && d > 0.12) {
    const k = d - 0.12;
    p.cyl(0.2, 1.4, 0, 0.7, 0, "#7a5a3e");
    for (let i = 0; i < 6; i++) p.box(0.07, 0.4, 0.07, Math.cos(i) * 0.13, 1.5, Math.sin(i) * 0.13, "#d8b98d", [0, 0, hash(n + i) - 0.5]);
    p.at([k * 8.5, Math.max(-0.9, 2.2 * k - 4.9 * k * k), 0], [0, 0, -Math.min(1.7, k * 2.3)], () => {
      p.cyl(0.18, 1.4, 0, 2.1, 0, "#7a5a3e");
      crown(p, n, keep);
    });
    return;
  }
  const bend = d > 0 ? 0.5 * (1 - Math.exp(-5 * d)) + Math.sin(d * 11) * 0.12 * Math.exp(-d) : 0;
  p.at([0, 0, 0], [0, 0, -bend * 0.5 - sway], () => {
    trunk(2.8);
    p.at([0, 1.5, 0], [0, 0, -bend * 0.6], () => p.at([0, -1.5, 0], [0, 0, 0], () => crown(p, n, keep)));
  });
};

// ---------------- street things (base at y = 0) ----------------

export const lamp = (p: Parts, tilt: number) => {
  p.cyl(0.16, 0.5, 0, 0.25, 0, "#2f3b3a");
  p.at([0, 0.5, 0], [0, 0, -tilt], () => {
    p.cyl(0.07, 3.6, 0, 1.8, 0, "#2f3b3a");
    p.box(1.1, 0.06, 0.06, 0, 3.3, 0, "#2f3b3a");
    [-0.5, 0.5].forEach((x) => {
      p.box(0.26, 0.36, 0.26, x, 3.05, 0, "#ffe9a8");
      p.box(0.34, 0.07, 0.34, x, 3.26, 0, "#2f3b3a");
      p.box(0.3, 0.05, 0.3, x, 2.86, 0, "#2f3b3a");
    });
    p.blob(0.13, 0, 3.65, 0, "#2f3b3a");
  });
};
export const bench = (p: Parts) => {
  for (let i = 0; i < 4; i++) p.box(1.7, 0.05, 0.1, 0, 0.46, -0.18 + i * 0.13, "#a8713f");
  for (let i = 0; i < 3; i++) p.box(1.7, 0.1, 0.04, 0, 0.62 + i * 0.14, -0.27, "#a8713f");
  [-0.7, 0.7].forEach((x) => {
    p.box(0.07, 0.45, 0.07, x, 0.22, 0.16, "#2f3336");
    p.box(0.07, 0.95, 0.07, x, 0.48, -0.24, "#2f3336");
    p.box(0.07, 0.05, 0.45, x, 0.66, 0, "#2f3336");
  });
};
export const bin = (p: Parts) => {
  p.cyl(0.27, 0.8, 0, 0.42, 0, "#3f6b58");
  for (let i = 0; i < 8; i++) p.box(0.05, 0.7, 0.05, Math.cos(i * 0.785) * 0.28, 0.42, Math.sin(i * 0.785) * 0.28, "#2e5142");
  p.cyl(0.31, 0.08, 0, 0.85, 0, "#2e5142");
};
export const postbox = (p: Parts) => {
  p.cyl(0.26, 1.15, 0, 0.62, 0, "#d2382f");
  p.cyl(0.3, 0.1, 0, 1.22, 0, "#b02c25");
  p.cyl(0.3, 0.12, 0, 0.06, 0, "#23252a");
  p.box(0.28, 0.05, 0.04, 0, 1, 0.25, "#23252a");
  p.box(0.2, 0.16, 0.03, 0, 0.75, 0.25, "#f4f1e6");
};
export const bike = (p: Parts, c: string) => {
  [-0.52, 0.52].forEach((x) => {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      p.box(0.22, 0.04, 0.04, x + Math.cos(a) * 0.33, 0.35 + Math.sin(a) * 0.33, 0, "#26282c", [0, 0, a + Math.PI / 2]);
      if (i < 5) p.box(0.64, 0.012, 0.012, x, 0.35, 0, "#c9ccd1", [0, 0, a]);
    }
  });
  p.box(0.62, 0.045, 0.045, 0.06, 0.78, 0, c, [0, 0, 0.06]);
  p.box(0.7, 0.045, 0.045, 0.14, 0.55, 0, c, [0, 0, 0.75]);
  p.box(0.045, 0.62, 0.045, -0.2, 0.58, 0, c, [0, 0, 0.22]);
  p.box(0.48, 0.04, 0.04, -0.32, 0.34, 0, c);
  p.box(0.045, 0.6, 0.045, 0.44, 0.62, 0, c, [0, 0, 0.25]);
  p.box(0.26, 0.06, 0.14, -0.28, 0.93, 0, "#2b2422");
  p.box(0.05, 0.05, 0.5, 0.36, 0.96, 0, "#2b2422");
};
export const table = (p: Parts, cloth: string) => {
  p.cyl(0.42, 0.05, 0, 0.74, 0, cloth);
  p.cyl(0.04, 0.72, 0, 0.36, 0, "#2f3336");
  p.cyl(0.24, 0.04, 0, 0.02, 0, "#2f3336");
};
export const crockery = (p: Parts) => {
  [[-0.18, 0.08], [0.2, -0.1]].forEach(([x, z]) => {
    p.cyl(0.11, 0.02, x, 0.78, z, "#ffffff");
    p.cyl(0.05, 0.09, x, 0.83, z, "#ffffff");
    p.cyl(0.042, 0.02, x, 0.872, z, "#5a3a26");
  });
  p.cyl(0.035, 0.16, 0, 0.85, 0.16, "#9ad0b0");
  p.blob(0.07, 0, 0.96, 0.16, "#f07ba0");
};
export const chair = (p: Parts, c: string) => {
  p.box(0.42, 0.05, 0.42, 0, 0.46, 0, c);
  for (let i = 0; i < 4; i++) p.box(0.05, 0.36, 0.03, -0.15 + i * 0.1, 0.7, -0.2, c);
  p.box(0.42, 0.06, 0.04, 0, 0.9, -0.2, c);
  [-0.18, 0.18].forEach((x) => [-0.18, 0.18].forEach((z) => p.box(0.04, 0.46, 0.04, x, 0.23, z, "#2f3336")));
};
export const umbrella = (p: Parts, a: string, b: string) => {
  p.cyl(0.03, 2.5, 0, 1.25, 0, "#e9e2d2");
  for (let i = 0; i < 8; i++) p.at([0, 2.5, 0], [0, (i * Math.PI) / 4, 0], () => p.box(1.15, 0.04, 0.82, 0.58, -0.17, 0, i % 2 ? a : b, [0, 0, -0.3]));
};
export const planter = (p: Parts, n: number) => {
  p.box(1.1, 0.45, 0.42, 0, 0.23, 0, "#b5663f");
  p.box(1.18, 0.07, 0.5, 0, 0.46, 0, "#9c5433");
  for (let i = 0; i < 9; i++) {
    const x = -0.46 + i * 0.115;
    p.blob(0.12, x, 0.56, (hash(n + i) - 0.5) * 0.2, "#4f8f45");
    p.blob(0.07, x, 0.7 + hash(n + i + 5) * 0.1, (hash(n + i + 8) - 0.5) * 0.25, ["#f25c7a", "#ffd04a", "#ffffff", "#b06be0"][(n + i) % 4]);
  }
};
export const board = (p: Parts) => {
  [-1, 1].forEach((s) => {
    p.box(0.6, 0.95, 0.04, 0, 0.47, 0.16 * s, "#7a5233", [-0.2 * s, 0, 0]);
    p.box(0.5, 0.75, 0.05, 0, 0.5, 0.165 * s, "#26302c", [-0.2 * s, 0, 0]);
  });
  [0.62, 0.5, 0.38].forEach((y, i) => p.box([0.34, 0.26, 0.3][i], 0.035, 0.01, 0, y, 0.2 - (y - 0.5) * 0.2, "#f4f1e6", [-0.2, 0, 0]));
};
export const trafficLight = (p: Parts, tilt: number, t: number) => {
  p.at([0, 0, 0], [0, 0, -tilt], () => {
    p.cyl(0.07, 3, 0, 1.5, 0, "#3a3d41");
    p.box(0.34, 0.95, 0.3, 0, 3.2, 0, "#23252a");
    ["#e8382e", "#f2a32b", "#35b55c"].forEach((c, i) => p.cyl(0.1, 0.06, -0.18, 3.5 - i * 0.3, 0, i === (t < 0 ? 2 : 0) ? c : "#4a4d50", [0, 0, Math.PI / 2]));
  });
};
