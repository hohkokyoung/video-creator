import React from "react";
import { clamp01, hash } from "../kit";
import type { Shot } from "../schema";
import type { Ctx, Spot, WorldSet } from "../World3D";
import { Parts, PartsView, PuffsView, type Puff, type R3 } from "./parts";
import { person, type Look } from "./things";
import { Clouds, SkyDome, Sun, type SkyColors } from "./world";

// Two detailed outdoor sets, with shadows: "pole" (a research station on the ice; nothing happens) and
// "woods" (a pine forest that the wind flattens; settle = the still aftermath, leaves drifting down).

// ======================= pole =======================

const RESEARCHER: Look = { shirt: "#f2efe8", pants: "#2f3a4a", skin: "#e8b48f", hair: "#6b4a32", shoes: "#2b2f36", cap: "#2f6bbf", jacket: "#e2392f" };
const POLE_SKY: SkyColors = ["#fbe6d4", "#c9dff0", "#6f9fd0"];

// The researcher's pose: holding a mug of tea in front of the chest, sipping now and then.
const sipPose = (t: number) => {
  const sip = clamp01(Math.sin(t * 1.1) * 3 - 2); // a sip every few seconds
  return {
    hip: [0, 0] as [number, number],
    knee: [0.05, 0.05] as [number, number],
    arm: [0.9 + sip * 0.25, 0.75] as [number, number],
    out: [0.06, 0.14] as [number, number],
    elbow: [1.0 + sip * 0.45, 1.05] as [number, number],
    head: Math.sin(t * 0.5) * 0.25,
  };
};

const poleParts = (c: Ctx) => {
  const p = new Parts();
  const t = c.t;
  // Snow ground with soft drifts.
  p.box(400, 1, 400, 0, -0.5, -60, "#eef3f7");
  for (let i = 0; i < 70; i++) {
    const x = (hash(i) - 0.5) * 120;
    const z = -10 - hash(i + 3) * 110;
    p.blob([2 + hash(i + 5) * 5, 0.5 + hash(i + 7) * 0.9, 2 + hash(i + 9) * 4], x, 0, z, i % 3 ? "#f4f8fb" : "#e3ecf3");
  }
  // Far ice ridges.
  for (let i = 0; i < 16; i++) p.blob([14 + hash(i + 20) * 12, 5 + hash(i + 21) * 8, 10], -150 + i * 20, 0, -170, i % 2 ? "#dfeaf3" : "#cfdfec");

  // The station: a long box on stilts, orange, with a window strip, door and steps.
  p.at([-9, 0, -16], [0, 0.18, 0], () => {
    for (let i = 0; i < 4; i++) for (const z of [-2, 2]) p.cyl(0.18, 2.2, -6 + i * 4, 1.1, z, "#5a6270");
    p.box(15, 3.6, 5.4, 0, 4, 0, "#e8622c");
    p.box(15.1, 0.25, 5.5, 0, 5.9, 0, "#f4f6f8");
    p.box(15.1, 0.25, 5.5, 0, 2.15, 0, "#c94f22");
    for (let i = 0; i < 8; i++) p.glass(1.1, 0.8, 0.1, -6.2 + i * 1.75, 4.4, 2.72, "#9fc7dd");
    p.box(1.1, 2, 0.1, 5.6, 3.3, 2.74, "#3a4350");
    for (let k = 0; k < 6; k++) p.box(1.4, 0.12, 0.45, 5.6, 0.2 + k * 0.36, 3.2 + (5 - k) * 0.42, "#6b7480");
    p.box(1.6, 0.06, 2.6, 5.6, 2.2, 3.4, "#6b7480");
    // Mast with a blinking light, and a dish.
    p.cyl(0.08, 7, -5, 9.4, -1, "#c9ced6");
    p.box(0.25, 0.25, 0.25, -5, 13, -1, Math.sin(t * 6) > 0.4 ? "#ff3b30" : "#7a2b26");
    p.at([3, 6.6, -1], [0.5, 0.6, 0], () => {
      p.cyl(1.1, 0.12, 0, 0.6, 0, "#f4f6f8");
      p.cyl(0.06, 1, 0, 0, 0, "#9aa1ab");
    });
    // Snow on the roof.
    p.box(14.6, 0.35, 5, 0, 6.2, 0, "#f7fafc");
  });
  // Fuel drums, a snowmobile and a flag.
  for (let i = 0; i < 5; i++) p.cyl(0.32, 0.9, 1 + (i % 3) * 0.7, 0.45, -11.5 - Math.floor(i / 3) * 0.7, i % 2 ? "#2f6bbf" : "#d8b03a");
  p.at([5.5, 0, -7], [0, -0.5, 0], () => {
    p.box(2.4, 0.5, 1, 0, 0.55, 0, "#ffcf33");
    p.box(1, 0.5, 0.9, -0.4, 0.95, 0, "#2b2f36");
    p.box(0.5, 0.5, 0.7, 0.8, 1.1, 0, "#9fc7dd");
    for (const z of [-0.45, 0.45]) p.box(2.8, 0.08, 0.14, 0.1, 0.06, z, "#5a6270");
  });
  p.cyl(0.05, 5, -1, 2.5, -9, "#c9ced6");
  for (let k = 0; k < 6; k++) p.box(0.28, 0.9, 0.04, -0.85 + k * 0.28, 4.4 + Math.sin(t * 5 + k * 0.9) * 0.08 * (k / 5), -9 + Math.sin(t * 4 + k) * 0.05 * k, k % 2 ? "#ffffff" : "#2f6bbf");
  // Footprints from the door to the researcher.
  for (let i = 0; i < 14; i++) p.box(0.18, 0.03, 0.3, -3.2 + i * 0.32 + (i % 2) * 0.15, 0.01, -11 + i * 0.62, "#cdd9e3", [0, 0.4, 0]);

  // The researcher, mug in hand.
  const pose = sipPose(t);
  p.at([1, 0, -2.5], [0, -0.35, 0], () => {
    person(p, RESEARCHER, pose);
    // The mug sits in the left hand: same angles as the arm.
    const a = pose.arm[0];
    const e = pose.elbow[0];
    const ex = 0.3;
    const ey = 1.46 - 0.28 * Math.cos(a);
    const ez = 0.28 * Math.sin(a);
    const hy = ey - 0.29 * Math.cos(a + e);
    const hz = ez + 0.29 * Math.sin(a + e);
    p.cyl(0.065, 0.13, ex - 0.05, hy + 0.05, hz + 0.03, "#2f6bbf");
    p.box(0.03, 0.07, 0.05, ex - 0.13, hy + 0.05, hz + 0.03, "#2f6bbf");
    p.cyl(0.055, 0.01, ex - 0.05, hy + 0.115, hz + 0.03, "#8a5a2e"); // tea
  });
  return p;
};

const polePuffs = (c: Ctx): Puff[] => {
  const puffs: Puff[] = [];
  // Light snow drifting down and sideways.
  for (let k = 0; k < 260; k++) {
    const r = (j: number) => hash(k * 2.3 + j * 1.7);
    const fall = (c.t * (0.6 + r(1) * 0.5) + r(2) * 12) % 12;
    puffs.push({ x: (r(3) - 0.5) * 40 + Math.sin(c.t * 0.7 + k) * 0.6 + c.t * 0.4, y: 11 - fall, z: -24 + r(4) * 30, r: 0.05 + r(5) * 0.05, a: 0.9, c: "#ffffff" });
  }
  // Steam from the mug.
  for (let k = 0; k < 10; k++) {
    const a = (c.t * 0.5 + k / 10) % 1;
    puffs.push({ x: 1.15 + Math.sin(c.t * 2 + k) * 0.06 + a * 0.1, y: 1.65 + a * 0.7, z: -2.15 + a * 0.05, r: 0.05 + a * 0.12, a: 0.5 * (1 - a), c: "#ffffff" });
  }
  return puffs;
};

const poleSpot = (shot: Shot): Spot => {
  switch (shot) {
    case "close":
    case "face":
      return { pos: [2.4, 1.8, 0.4], look: [0.9, 1.55, -2.5], fov: 40 };
    case "low":
      return { pos: [4, 0.6, 4], look: [-4, 3, -12], fov: 60 };
    default:
      return { pos: [10, 4.5, 9], look: [-3, 2.5, -10], fov: 56 };
  }
};

export const POLE: WorldSet = {
  sky: () => "#dfe9f2",
  fog: [50, 260],
  lights: "none",
  shadows: true,
  spot: (shot) => poleSpot(shot),
  Body: ({ c, shot }) => {
    const s = poleSpot(shot);
    return (
      <>
        <SkyDome colors={POLE_SKY} />
        <Clouds t={c.t} drift={0.3} y={60} />
        <hemisphereLight args={["#dbe9ff", "#c9d6e3", 1.6]} />
        <Sun x={s.look[0]} at={[s.look[0], 1, s.look[2]]} color="#ffe6cc" power={2.6} reach={shot === "close" ? 12 : 34} />
        <PartsView parts={poleParts(c)} />
        <PuffsView puffs={polePuffs(c)} fov={s.fov ?? 50} />
      </>
    );
  },
};

// ======================= woods =======================

type Pine = { x: number; z: number; h: number; n: number; lean: number };
const PINES: Pine[] = (() => {
  const list: Pine[] = [];
  let n = 0;
  for (let gx = -60; gx <= 70; gx += 4.2)
    for (let gz = -70; gz <= 2; gz += 4.4) {
      n++;
      if (gz > -3 && gx > -8 && gx < 14) continue; // a clearing where the camera stands
      const x = gx + (hash(n) - 0.5) * 3;
      const z = gz + (hash(n + 1) - 0.5) * 3;
      if (Math.abs(z + 6) < 1.6 && x > -30) continue; // the forest path
      list.push({ x, z, h: 8 + hash(n + 2) * 6, n, lean: (hash(n + 3) - 0.5) * 0.05 });
    }
  return list;
})();

const WIND_START = -75;
const WIND_SPEED = 42; // m/s on screen
const windX = (E: number) => WIND_START + WIND_SPEED * E;

// The woods' clock: E = seconds since the wind arrived at the forest's west edge (or long after, when settling).
const woodsClock = (c: Ctx) => (c.kind === "settle" ? 30 + c.t : c.kind === "flung" ? c.e : -1);

// How far a pine has gone over: a hard bend as the wind hits, then a fall to the east, some snapping halfway.
const fallOf = (pine: Pine, E: number) => {
  const hit = E - (pine.x - WIND_START) / WIND_SPEED - hash(pine.n + 6) * 0.25;
  if (hit <= 0) return { bend: 0, fall: 0, snap: false };
  const snap = hash(pine.n + 7) > 0.62;
  const bend = Math.min(0.35, hit * 1.6);
  const k = clamp01((hit - 0.15) / 1.1);
  const fall = (snap ? 1.5 : 1.42 + hash(pine.n + 8) * 0.14) * k * k;
  return { bend, fall, snap };
};

const pineTop = (p: Parts, pine: Pine, from: number) => {
  // Stepped tiers of needles, each tier two crossed slabs.
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const k = i / tiers;
    const y = pine.h * (0.3 + 0.68 * k) - from;
    const w = (1 - k * 0.85) * pine.h * 0.36;
    const c = ["#2f5d3a", "#356842", "#2a5434"][(pine.n + i) % 3];
    p.box(w, 0.9, w * 0.62, 0, y, 0, c, [0, (pine.n % 4) * 0.4, 0]);
    p.box(w * 0.62, 0.9, w, 0, y + 0.15, 0, c, [0, (pine.n % 4) * 0.4, 0]);
  }
  p.box(0.4, 0.8, 0.4, 0, pine.h - from + 0.2, 0, "#2f5d3a");
};

const woodsParts = (c: Ctx, near: boolean) => {
  const p = new Parts();
  const t = c.t;
  const E = woodsClock(c);
  // Forest floor: moss and earth, a path, rocks, ferns.
  p.box(400, 1, 400, 0, -0.5, -60, "#5b6b3a");
  p.box(120, 0.04, 2.4, 10, 0.02, -6, "#8a7452");
  for (let i = 0; i < 140; i++) {
    const x = (hash(i * 3) - 0.5) * 120;
    const z = -70 + hash(i * 3 + 1) * 74;
    if (i % 4 === 0) p.blob([0.5 + hash(i) * 0.8, 0.35, 0.5 + hash(i + 2) * 0.6], x, 0.1, z, "#8d8f86");
    else p.box(0.9, 0.35, 0.9, x, 0.17, z, i % 3 ? "#4f7a3a" : "#6a8f3f", [0, i, 0]);
  }
  // Far hills.
  for (let i = 0; i < 12; i++) p.blob([30, 12 + hash(i) * 10, 14], -170 + i * 32, 0, -190, i % 2 ? "#4f6f4a" : "#5d7d55");

  PINES.forEach((pine) => {
    if (!near && pine.z > -2) return;
    const calm = Math.sin(t * 1.3 + pine.n) * 0.012 + pine.lean;
    const { bend, fall, snap } = E < 0 ? { bend: 0, fall: 0, snap: false } : fallOf(pine, E);
    const shake = bend > 0 && fall < 0.3 ? Math.sin(t * 30 + pine.n) * 0.04 : 0;
    p.at([pine.x, 0, pine.z], [0, 0, -calm - shake], () => {
      if (snap && fall > 0.05) {
        // The stump stays; the top half falls east.
        const cut = pine.h * 0.4;
        p.cyl(0.24, cut, 0, cut / 2, 0, "#6e4f36");
        for (let i = 0; i < 5; i++) p.box(0.08, 0.5, 0.08, Math.cos(i * 1.3) * 0.18, cut + 0.1, Math.sin(i * 1.3) * 0.18, "#d9b98d", [0, 0, hash(pine.n + i) - 0.5]);
        p.at([0, cut, 0], [0, 0, -bend - fall], () => {
          p.cyl(0.2, pine.h - cut, 0, (pine.h - cut) / 2, 0, "#6e4f36");
          pineTop(p, pine, cut);
        });
        return;
      }
      p.at([0, 0, 0], [0, (hash(pine.n + 9) - 0.5) * fall * 0.5, -bend - fall], () => {
        p.cyl(0.26, pine.h, 0, pine.h / 2, 0, "#6e4f36");
        if (fall > 0.6) p.blob([0.9, 0.5, 0.9], 0, 0, 0, "#5d4330"); // roots tearing up
        pineTop(p, pine, 0);
      });
    });
  });
  return p;
};

const woodsPuffs = (c: Ctx): Puff[] => {
  const puffs: Puff[] = [];
  const E = woodsClock(c);
  if (c.kind === "flung" && E > -1) {
    // A wall of torn needles, bark and dust riding the wind front.
    const W = windX(E);
    for (let k = 0; k < 360; k++) {
      const r = (j: number) => hash(k * 1.7 + j * 2.9);
      const a = (c.t * 0.8 + r(1)) % 1;
      const x = W - 4 - r(2) * 20 + a * 14;
      if (x < WIND_START) continue;
      puffs.push({ x, y: 0.5 + r(3) * 14 * (1 - a * 0.5), z: -72 + r(4) * 80, r: 0.9 + r(5) * 2.4, a: 0.55 * (1 - a) * clamp01((x - WIND_START) / 10), c: k % 3 ? "#cdbb98" : "#9fb08a" });
    }
  }
  // Needles and leaves: whipping east in the wind, or drifting gently down once it has passed.
  for (let k = 0; k < 220; k++) {
    const r = (j: number) => hash(k * 2.1 + j * 3.3);
    if (c.kind === "settle") {
      const fall = (c.t * (0.35 + r(1) * 0.3) + r(2) * 10) % 10;
      puffs.push({ x: (r(3) - 0.5) * 30 + Math.sin(c.t * 0.9 + k) * 0.8, y: 10 - fall, z: -18 + r(4) * 20, r: 0.07 + r(5) * 0.06, a: 0.95, c: k % 2 ? "#c9a24a" : "#7a9a3f" });
    } else if (c.kind === "flung" && E > 0) {
      const W = windX(E);
      const x = W - r(1) * 40 + ((c.t * 30 + r(2) * 30) % 30);
      puffs.push({ x, y: 1 + r(3) * 10 + Math.sin(c.t * 9 + k) * 0.6, z: -40 + r(4) * 44, r: 0.08 + r(5) * 0.08, a: 0.9, c: k % 2 ? "#3f6f3a" : "#a8874e" });
    }
  }
  return puffs;
};

const woodsSpot = (shot: Shot, c: Ctx): Spot => {
  const settled = c.kind === "settle";
  switch (shot) {
    case "low":
      return { pos: [2, 1.4, 4], look: [-8, 5, -14], fov: 66 };
    case "close":
      return settled ? { pos: [7, 3.2, 5], look: [0, 0.6, -9], fov: 54 } : { pos: [3, 2, 3], look: [-2, 6, -8], fov: 58 };
    case "overhead":
      return { pos: [0, 46, 24], look: [5, 0, -24], fov: 56 };
    default:
      // Side-on (looking north), so the trees going over sweep left to right across the screen.
      return settled ? { pos: [4, 6.5, 13], look: [6, 1, -18], fov: 62 } : { pos: [2, 9, 16], look: [4, 5, -24], fov: 64 };
  }
};

export const WOODS: WorldSet = {
  sky: () => "#d9e8ee",
  fog: [40, 220],
  lights: "none",
  shadows: true,
  spot: woodsSpot,
  Body: ({ c, shot }) => {
    const s = woodsSpot(shot, c);
    const sunAt: R3 = [s.look[0], 1, s.look[2]];
    return (
      <>
        <SkyDome colors={["#f3ead6", "#b6d8ea", "#4f97d0"]} />
        <Clouds t={c.t} drift={c.kind === "flung" ? 6 : 0.6} />
        <hemisphereLight args={["#d6ecff", "#5b6b3a", 1.5]} />
        <Sun x={sunAt[0]} at={sunAt} reach={shot === "overhead" ? 70 : 40} />
        <PartsView parts={woodsParts(c, shot !== "low")} />
        <PuffsView puffs={woodsPuffs(c)} fov={s.fov ?? 50} />
      </>
    );
  },
};
