import React, { useMemo } from "react";
import { BufferAttribute, BufferGeometry, DoubleSide } from "three";
import { clamp01, hash, Water } from "../kit";
import type { Shot } from "../schema";
import type { Ctx, Spot, WorldSet } from "../World3D";
import { building, farBuilding, FRONT, GROUND } from "./buildings";
import type { Building } from "./buildings";
import { boat, crate, glassTower, ironTower, jet, moped, palm, stall } from "./more";
import type { Tower } from "./more";
import { Parts, PartsView, PuffsView } from "./parts";
import type { Puff, R3 } from "./parts";
import { bench, bike, bin, board, car, chair, crockery, dog, flailPose, lamp, person, planter, postbox, sitPose, table, thrown, trafficLight, tree, umbrella, walkPose } from "./things";
import type { CarKind, Look, Pose } from "./things";
import { Board, Clouds, DAY_SKY, SkyDome, Sun } from "./world";
import type { SkyColors } from "./world";

// A detailed town street, in several looks (main street, Paris, equator, harbour, city). The ground stops at
// "at" and everything that isn't bolted down keeps going east (+x). One person in a red shirt is followed.
// x runs along the street. Shops at z = -6, pavement -6 to -1.5, road -1.5 to 6.5, park or sea beyond.
//
// Actions: walk (an ordinary morning; nothing happens), flung (the stop), restart (Earth spins up again:
// bolted things are yanked a second time and loose rubble slides west, because the ground moves east under
// it), settle (the aftermath: dust falling, the hero sitting up in the rubble).

export const HERO: Look = { shirt: "#e2392f", pants: "#2f4a73", skin: "#d99a6c", hair: "#3a2618", shoes: "#f3efe6", pack: "#f0b43c" };
const HERO_X = -1.6;
const HERO_Z = -2.5;

const PEOPLE: { x: number; z: number; dir: 1 | -1; look: Look }[] = [
  { x: 3.2, z: -3.3, dir: -1, look: { shirt: "#f4d35e", pants: "#3c3f58", skin: "#8d5a3a", hair: "#1f1714", shoes: "#5a3a2a", long: true, skirt: "#2f7f86" } },
  { x: -5.2, z: -3.4, dir: 1, look: { shirt: "#ffffff", jacket: "#39506b", pants: "#4a4d50", skin: "#f0c8a4", hair: "#a9a39a", shoes: "#23252a" } },
  { x: -9, z: -2.4, dir: 1, look: { shirt: "#58a6a0", pants: "#5d4a3c", skin: "#c98a5e", hair: "#23180f", shoes: "#e9e3d6", cap: "#2f6bbf" } },
  { x: 7.6, z: -2.5, dir: 1, look: { shirt: "#c76bb0", pants: "#33445c", skin: "#f3cfae", hair: "#c5652c", shoes: "#ffffff", long: true, pack: "#5b8f6a" } },
  { x: 12.5, z: -3.2, dir: -1, look: { shirt: "#6fb0e0", pants: "#7a6a50", skin: "#7a4b2e", hair: "#17110e", shoes: "#3a3a3a" } },
  { x: 17, z: -2.6, dir: 1, look: { shirt: "#f08a3c", pants: "#2f3a4a", skin: "#e8b88f", hair: "#4a3020", shoes: "#d9d4c6", cap: "#d2382f" } },
  { x: -13, z: -3, dir: 1, look: { shirt: "#8fc47a", pants: "#3a3d48", skin: "#b87a4e", hair: "#1f1714", shoes: "#f3efe6" } },
];
const SITTING: { t: number; side: 1 | -1; look: Look }[] = [
  { t: 0, side: -1, look: { shirt: "#f2efe6", pants: "#6b5a8a", skin: "#f0c8a4", hair: "#6b3f22", shoes: "#c8574c", long: true } },
  { t: 0, side: 1, look: { shirt: "#3f8f7a", pants: "#3a3d48", skin: "#8d5a3a", hair: "#17110e", shoes: "#e9e3d6" } },
  { t: 1, side: -1, look: { shirt: "#5a7fd0", pants: "#4a3d33", skin: "#e8b88f", hair: "#d9a441", shoes: "#23252a" } },
];
const TABLES = [3.6, 6.3];
const TABLE_Z = -4.5;

type CarDef = { kind: CarKind | "moped"; paint: string; x: number; z: number; dir: 1 | -1; v: number };
const MAIN_CARS: CarDef[] = [
  { kind: "taxi", paint: "#f7c234", x: 7, z: 4.9, dir: 1, v: 6 },
  { kind: "car", paint: "#3f86d8", x: 4, z: 0.3, dir: -1, v: 6 },
  { kind: "bus", paint: "#d8443a", x: -13, z: 4.9, dir: 1, v: 5 },
  { kind: "van", paint: "#f2efe6", x: 17, z: 0.3, dir: -1, v: 6 },
  { kind: "car", paint: "#4fb286", x: 23, z: 4.4, dir: 1, v: 6.5 },
  { kind: "car", paint: "#8a6bd1", x: 27, z: 0.8, dir: -1, v: 6 },
];

type ShopDef = Omit<Building & { name: string }, "x" | "n">;
const MAIN_SHOPS: ShopDef[] = [
  { name: "CINEMA", w: 9, floors: 3, bays: 3, wall: "#c9705a", trim: "#f1e4cf", shop: "#3a3f58", awning: ["#e2b13c", "#3a3f58"], sign: "#8a2f3a", roof: "flat" },
  { name: "FLOWERS", w: 7.5, floors: 2, bays: 3, wall: "#f0dcb4", trim: "#d8a86a", shop: "#4f8f6a", awning: ["#f7a8bd", "#ffffff"], sign: "#f25c7a", roof: "tiles", shutters: "#4f8f6a" },
  { name: "BOOKS", w: 8, floors: 3, bays: 3, wall: "#8fb3c4", trim: "#f4efe2", shop: "#2f4a73", awning: ["#2f4a73", "#e9e2d2"], sign: "#e2a14d", roof: "flat", balcony: true },
  { name: "CAFÉ", w: 8.5, floors: 3, bays: 3, wall: "#f3c9a0", trim: "#fff3df", shop: "#8a3b2f", awning: ["#d8443a", "#fff3df"], sign: "#3d2a20", roof: "tiles", balcony: true },
  { name: "TOYS", w: 7.5, floors: 2, bays: 3, wall: "#e8e2d2", trim: "#b9a98c", shop: "#e2a12f", awning: ["#3f86d8", "#ffe48a"], sign: "#d8443a", roof: "flat", shutters: "#5a8fb0" },
  { name: "BAKERY", w: 9, floors: 3, bays: 3, wall: "#d98f6f", trim: "#fbead0", shop: "#f3e3c0", awning: ["#b5663f", "#fff3df"], sign: "#7a4a2a", roof: "tiles", balcony: true, opens: 2.75 },
  // These two only open when Earth restarts (in "restart" and "settle").
  { name: "MUSIC", w: 8, floors: 2, bays: 3, wall: "#a9c7a0", trim: "#f4f1e0", shop: "#5a3f7a", awning: ["#8a6bd1", "#ffffff"], sign: "#f2b632", roof: "flat", balcony: true, opens: 5.7 },
  { name: "PIZZA", w: 8.5, floors: 3, bays: 3, wall: "#efe1c6", trim: "#c98a5a", shop: "#2f7a4f", awning: ["#2f7a4f", "#ffffff"], sign: "#d8342c", roof: "tiles", shutters: "#2f7a4f", opens: 5.35 },
];

type Theme = {
  shops: ShopDef[];
  towers?: Omit<Tower, "n">[];
  road: string;
  centreLine: boolean;
  pave: [string, string, string];
  side: "park" | "sea";
  trees: "tree" | "palm";
  props: "cafe" | "market";
  cars: CarDef[];
  sky: SkyColors;
  skyColor: string;
  fog: [number, number];
  far: string[];
  ironTower?: boolean;
  jet?: boolean;
  boom?: boolean;
  ruler?: boolean;
  wave?: boolean;
  // Camera spots that differ from the main street's.
  spots?: (shot: Shot, c: Ctx, h: R3) => Spot | undefined;
};

const MAIN: Theme = {
  shops: MAIN_SHOPS,
  road: "#565b63",
  centreLine: true,
  pave: ["#ded8ca", "#d5cebf", "#e4dfd3"],
  side: "park",
  trees: "tree",
  props: "cafe",
  cars: MAIN_CARS,
  sky: DAY_SKY,
  skyColor: "#dcebf2",
  fog: [45, 170],
  far: ["#b9c4cf", "#cabfb2", "#aebfc0", "#c9c3d2"],
};

const stone = (name: string, w: number, floors: number, shop: string, awning: [string, string], extra: Partial<ShopDef> = {}): ShopDef => ({
  name, w, floors, bays: 3, wall: ["#ece2cd", "#e6d9bf", "#f0e8d6"][name.length % 3], trim: "#f8f2e6", shop, awning, sign: shop, roof: "mansard", balcony: true, ...extra,
});
const PARIS: Theme = {
  ...MAIN,
  shops: [
    stone("BOULANGERIE", 9, 3, "#2f5a46", ["#2f5a46", "#f3ead8"]),
    stone("FLEURISTE", 7.5, 3, "#7a2f3a", ["#c8574c", "#fff3df"]),
    stone("LIBRAIRIE", 8.5, 3, "#273a5c", ["#273a5c", "#e9e2d2"]),
    stone("CAFÉ", 9, 3, "#8a2f2a", ["#d8443a", "#fff3df"]),
    stone("FROMAGERIE", 8, 3, "#5a4a2a", ["#e2b13c", "#fff3df"]),
    stone("BISTRO", 9, 3, "#2f2f3a", ["#2f6bbf", "#fff3df"], { opens: 2.9 }),
    stone("PHARMACIE", 8, 3, "#2f7a4f", ["#3f9a5f", "#ffffff"]),
    stone("CHOCOLAT", 8.5, 3, "#4a2a20", ["#7a4a2a", "#f3e3c0"]),
  ],
  road: "#6e6c69",
  centreLine: false,
  pave: ["#d9d1c0", "#cfc6b3", "#e0d9c9"],
  fog: [80, 420],
  far: ["#e3d8c2", "#d9ccb2", "#cfc4b1", "#e8dfcc"],
  ironTower: true,
  jet: true,
  spots: (shot, c, h) => {
    if (shot === "wide") return { pos: [-16, 19, 15], look: [18, 9, -22], fov: 60 };
    if (shot === "orbit")
      // Looking up from just behind the flying hero: the jet overhead falls behind.
      return { pos: [h[0] - 5, h[1] - 0.2, h[2] + 4.5], look: [h[0] + 7, h[1] + 9, h[2] + 2], fov: 74 };
    return undefined;
  },
};

const tin = (name: string, w: number, wall: string, shop: string, awning: [string, string]): ShopDef => ({
  name, w, floors: 1, bays: 3, wall, trim: "#f7f0de", shop, awning, sign: shop, roof: "tin", shutters: shop,
});
const EQUATOR: Theme = {
  ...MAIN,
  shops: [
    tin("PHONES", 8, "#f2c14e", "#2f6bbf", ["#2f6bbf", "#ffffff"]),
    tin("FRUIT", 7.5, "#7fc4b0", "#d8443a", ["#d8443a", "#fff3df"]),
    tin("TAILOR", 8.5, "#f08a6c", "#3f8f45", ["#3f8f45", "#f7e7a8"]),
    tin("MARKET", 9, "#c9b2e8", "#e2a12f", ["#e2a12f", "#ffffff"]),
    tin("BARBER", 7.5, "#f5e6c4", "#2f7a8a", ["#d8443a", "#ffffff"]),
    tin("SNACKS", 9, "#8fd0e8", "#c8574c", ["#f2c14e", "#c8574c"]),
    tin("PHARMACY", 8, "#a5d68f", "#2f7a4f", ["#2f7a4f", "#ffffff"]),
    tin("RICE", 8.5, "#f3b38a", "#7a4a2a", ["#b5663f", "#fff3df"]),
  ],
  road: "#a87d58",
  centreLine: false,
  pave: ["#d9c19c", "#ccb28c", "#e0caa6"],
  trees: "palm",
  props: "market",
  cars: [
    { kind: "moped", paint: "#d8443a", x: 6, z: 4.6, dir: 1, v: 7 },
    { kind: "taxi", paint: "#4fb286", x: 3, z: 0.4, dir: -1, v: 6 },
    { kind: "moped", paint: "#2f6bbf", x: -6, z: 5.2, dir: 1, v: 7 },
    { kind: "van", paint: "#f2efe6", x: 17, z: 0.3, dir: -1, v: 6 },
    { kind: "moped", paint: "#f2c14e", x: 14, z: 4.8, dir: 1, v: 7 },
    { kind: "car", paint: "#f08a3c", x: 24, z: 0.5, dir: -1, v: 6 },
  ],
  sky: ["#fbe9c8", "#9fd6f2", "#2f8fd8"],
  skyColor: "#e3f0f2",
  fog: [60, 600],
  far: ["#f3d9a8", "#e8b9a0", "#cfe3d6", "#f5d27a"],
  boom: true,
  ruler: true,
  spots: (shot, c) => {
    if (shot === "overhead") {
      // Rising up and back to show how far the crate goes.
      // Alongside the crate as the distance boards flash past, then pulling back at the end.
      const cr = crateAt(c.e).pos;
      const back = clamp01((c.e - 2.6) / 1.2);
      return { pos: [cr[0] - 7 - 40 * back, 3.2 + cr[1] * 0.5 + 22 * back, 9 + 30 * back], look: [cr[0] + 5, cr[1] * 0.7 + 1.5 - back, -3], fov: 60 + 6 * back };
    }
    return undefined;
  },
};

const HARBOUR: Theme = {
  ...MAIN,
  shops: MAIN_SHOPS.map((b, i) => ({
    ...b,
    name: ["FISH", "NETS", "CHIPS", "ICE", "SHELLS", "BOATS", "TACKLE", "HOTEL"][i],
    wall: ["#f3efe4", "#9cc5d8", "#f2d2a4", "#e8b4a0", "#cfe3d6", "#f5d27a", "#d4cbe8", "#f3efe4"][i],
    opens: undefined,
  })),
  side: "sea",
  wave: true,
  sky: ["#e9eef2", "#b5cddd", "#5d8fb8"],
  skyColor: "#d6e2ea",
  fog: [60, 260],
  spots: (shot, c) => {
    if (shot === "wide") return { pos: [20, 7, 22], look: [-18, 6.5, 0], fov: 64 };
    if (shot === "low") {
      // The camera backs away east ahead of the wave (and lifts a little), so it is never swallowed.
      const W = waveX(clocks(c).E);
      const x = Math.max(16, W + 24);
      return { pos: [x, 1.9 + clamp01((x - 16) / 30) * 2.5, 3], look: [Math.max(-8, W + 6), 7.5, 0], fov: 68 };
    }
    return undefined;
  },
};

const CITY: Theme = {
  ...MAIN,
  shops: [],
  towers: [
    { x: -22, z: -13, w: 14, d: 14, floors: 18, glass: "#7fb3cf", frame: "#d9dde0" },
    { x: -5, z: -14, w: 16, d: 16, floors: 24, glass: "#6aa3c4", frame: "#3c4650", shear: 16 },
    { x: 13, z: -13, w: 14, d: 14, floors: 15, glass: "#93c2d4", frame: "#e8e4dc" },
    { x: 30, z: -14, w: 16, d: 16, floors: 21, glass: "#76a9c9", frame: "#c8ccd0" },
    { x: 47, z: -13, w: 14, d: 14, floors: 12, glass: "#8bbcd0", frame: "#d9dde0" },
  ],
  props: "cafe",
  fog: [80, 400],
  spots: (shot) => {
    if (shot === "wide") return { pos: [-24, 2, 10], look: [-2, 22, -14], fov: 70 };
    if (shot === "low") return { pos: [-11, 1.5, 4], look: [-4, 40, -14], fov: 72 };
    return undefined;
  },
};

const withPlaces = (shops: ShopDef[], start = -24) =>
  shops.reduce<(Building & { name: string })[]>((list, b, i) => {
    const last = list[i - 1];
    list.push({ ...b, n: i + 1, x: last ? last.x + last.w / 2 + b.w / 2 : start });
    return list;
  }, []);

// ---------------- clocks ----------------

// Each action is turned into two clocks: E = seconds since the ground stopped, R = seconds since Earth
// restarted (negative = not yet).
const clocks = (c: Ctx) => {
  switch (c.kind) {
    case "walk":
      return { E: Math.min(c.e, -0.02), R: -1 };
    case "restart":
      return { E: 4.2 + c.t, R: c.e };
    case "settle":
      return { E: 9 + c.t * 0.2, R: 3 + c.t * 0.2 };
    default:
      return { E: c.e, R: -1 };
  }
};
// Loose things have come to rest by 5 s after the stop.
const REST = 5;
// How far loose things slide west once Earth spins up under them.
const westSlide = (R: number, seed: number) => (R > 0 ? -(1.2 + hash(seed + 0.7) * 2.4) * (1 - Math.exp(-2.4 * R)) : 0);

const WAVE_START = -75;
const WAVE_SPEED = 17;
const FLOOD = 2.4;
const waveX = (E: number) => WAVE_START + WAVE_SPEED * E;

// The crate whose flight shows the half-kilometre (equator).
const crateAt = (E: number): { pos: R3; rot: R3 } => {
  const k = clamp01(E / 3.4);
  const along = 1 - Math.pow(1 - k, 1.7);
  return { pos: [2 + 464 * along, 0.5 + 4 * 6 * along * (1 - along), -4.5 + 6 * along], rot: [E * 3, E * 2, -E * 4] };
};

const heroFlight = (E: number): { pos: R3; rot: R3; d: number } => {
  if (E <= 0) return { pos: [HERO_X + E * 1.35, 0.9, HERO_Z], rot: [0, Math.PI / 2, 0], d: 0 };
  const f = thrown(E, 3);
  return { pos: [HERO_X + f.x, 1.1 + f.y * 1.25 + clamp01(E * 2) * 0.4, HERO_Z + Math.min(1.6, E * 0.8)], rot: [f.rot[0] * 0.15, Math.PI / 2 - clamp01(E * 1.5) * 0.95, f.rot[2] * 0.42], d: f.dt };
};
// Where the hero is: walking, flying, lying in the rubble, or sitting up.
const heroAt = (c: Ctx): { pos: R3; rot: R3; d: number; pose?: Pose } => {
  if (c.kind === "flung" || c.kind === "walk") return heroFlight(clocks(c).E);
  const { R } = clocks(c);
  const land = heroFlight(REST).pos;
  const x = land[0] + westSlide(R, 3);
  if (c.kind === "settle")
    return {
      pos: [x, 0.25, land[2]],
      rot: [0, Math.PI / 2 - 0.5, 0],
      d: 0,
      pose: { hip: [1.45, 1.3], knee: [0.15, 0.5], arm: [2.5 + Math.sin(c.t * 2) * 0.15, 0.3], out: [0.2, 0.35], elbow: [1.9, 0.4], lean: -0.15, head: Math.sin(c.t * 1.4) * 0.35 },
    };
  return {
    pos: [x, 0.3, land[2]],
    rot: [-Math.PI / 2, Math.PI / 2, R > 0 ? Math.sin(R * 18) * 0.1 * Math.exp(-2 * R) : 0],
    d: 0,
    pose: { hip: [0.2, -0.1], knee: [0.3, 0.1], arm: [0.4, 1.4], out: [0.9, 0.5], elbow: [0.4, 0.8], head: 0.4, shocked: true },
  };
};

const heroWalk = (ph: number) => {
  const w = walkPose(ph);
  return { ...w, arm: [w.arm[0], 0.35] as [number, number], elbow: [0.45, 1.1] as [number, number] };
};

// ---------------- the wave (harbour) ----------------

// A breaking wave: a curled sheet of water, the same along the whole shore, a little wavy so it isn't a wall.
const PROFILE: [number, number][] = [[-46, 0.4], [-31, 3], [-19, 6.6], [-10, 11], [-4, 14.6], [0.6, 16.2], [4, 15.6], [6.4, 13.4], [7.2, 11], [6.3, 9.1], [5, 8.5]];
const WaveSheet: React.FC<{ x: number; t: number }> = ({ x, t }) => {
  const geo = useMemo(() => {
    const zs = 60;
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const deep = [0.1, 0.4, 0.62];
    const light = [0.3, 0.78, 0.84];
    const foam = [0.93, 0.97, 0.98];
    for (let j = 0; j <= zs; j++) {
      const z = -30 + (j / zs) * 160;
      const wob = Math.sin(z * 0.11) * 2.2 + Math.sin(z * 0.37) * 0.7;
      PROFILE.forEach(([px, py], i) => {
        const k = i / (PROFILE.length - 1);
        pos.push(px + wob * (0.3 + k * 0.7), py * (1 + Math.sin(z * 0.05) * 0.08), z);
        const c = k > 0.82 ? foam : deep.map((v, n) => v + (light[n] - v) * Math.min(1, k * 1.25));
        col.push(...c);
      });
    }
    const w = PROFILE.length;
    for (let j = 0; j < zs; j++)
      for (let i = 0; i < w - 1; i++) {
        const a = j * w + i;
        idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <mesh geometry={geo} position={[x, Math.sin(t * 2) * 0.2, 0]} castShadow receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={0.35} metalness={0.05} side={DoubleSide} />
    </mesh>
  );
};

// ---------------- building the town ----------------

const fill = (c: Ctx, shot: Shot, th: Theme, SHOPS: (Building & { name: string })[], TOWERS: Tower[]) => {
  const p = new Parts();
  const { t } = c;
  const { E: e, R } = clocks(c);
  const puffs: Puff[] = [];
  const d = Math.max(0, e);
  const LE = c.kind === "restart" || c.kind === "settle" ? Math.min(e, REST) : e; // clock for loose things
  const W = th.wave ? waveX(c.kind === "walk" ? c.t - 0.3 : e) : -Infinity;
  const BAKERY = SHOPS.find((b) => b.opens !== undefined && b.opens < 4);

  // Ground.
  const long = th.ruler ? 1100 : 260;
  const mid = th.ruler ? 400 : 40;
  p.box(long, 0.2, 60, mid, -0.22, -30, th.ruler ? "#c9b48a" : "#a9a497");
  p.box(long, 0.2, 8, mid, -0.1, 2.5, th.road); // road
  p.box(long, 0.16, 4.5, mid, 0, -3.75, "#c4beb0"); // pavement bed
  p.box(long, 0.16, 2.6, mid, 0, 7.8, "#c4beb0");
  if (th.side === "park") p.box(th.ruler ? 1100 : 260, 0.2, 60, th.ruler ? 400 : 40, -0.02, 39, th.trees === "palm" ? "#b9b06a" : "#7fb45f");
  [-1.5, 6.5].forEach((z) => {
    for (let i = 0; i < 46; i++) p.box(1.94, 0.2, 0.22, -38 + i * 2, 0.02, z, i % 2 ? "#dcd7cb" : "#d2ccbe"); // kerb stones
  });
  for (let i = 0; i < 62; i++)
    for (let k = 0; k < 3; k++) {
      const n = i * 3 + k;
      p.box(1.36, 0.06, 1.36, -38 + i * 1.42 + (k % 2) * 0.7, 0.085, -5.2 + k * 1.42, th.pave[Math.floor(hash(n) * 3)]);
      if (k < 1) p.box(1.36, 0.06, 2, -38 + i * 1.42, 0.085, 7.8, th.pave[n % 2]);
    }
  if (th.centreLine) for (let i = 0; i < 30; i++) p.box(1.8, 0.02, 0.16, -38 + i * 3.6, 0.005, 2.55, "#f4efdc");
  else for (let i = 0; i < 140; i++) p.box(0.5 + hash(i) * 0.6, 0.02, 0.5 + hash(i + 1) * 0.6, -38 + i * 0.95, 0.004, -1.2 + hash(i + 2) * 7.5, i % 2 ? "#00000012" : th.pave[i % 3]); // worn patches
  for (let i = 0; i < 9; i++) p.box(3, 0.02, 0.48, 9.5, 0.008, -0.95 + i * 0.86, "#f7f4ea"); // crossing
  for (let i = 0; i < 7; i++) {
    p.box(0.7, 0.03, 0.4, -30 + i * 10, 0.005, -1.2, "#2f3236"); // drains
    for (let k = 0; k < 4; k++) p.box(0.08, 0.04, 0.34, -30.22 + i * 10 + k * 0.15, 0.01, -1.2, "#7a7f85");
  }
  p.cyl(0.42, 0.03, 1.5, 0.005, 1.2, "#3c4046");
  p.cyl(0.34, 0.04, 1.5, 0.005, 1.2, "#4b5057");
  if (th.centreLine) for (let i = 0; i < 14; i++) p.box(1 + hash(i) * 2, 0.015, 0.5 + hash(i + 3), -30 + i * 5.2, 0.003, hash(i + 8) * 7 - 1, "#4d525a"); // road patches
  if (d > 0)
    for (let k = 0; k < 5; k++) {
      let x = -10 + k * 8;
      let z = -5.5;
      for (let i = 0; i < 16; i++) {
        if (d < 0.1 + i * 0.03) break;
        const a = (hash(k * 20 + i) - 0.5) * 1.6;
        p.box(0.1 + 0.08 * hash(i + k), 0.03, 0.95, x, 0.12 - (z > -1.5 ? 0.1 : 0), z, "#2d2f33", [0, a, 0]);
        x += Math.sin(a) * 0.8;
        z += Math.cos(a) * 0.75;
      }
    }

  // Far away.
  for (let i = 0; i < 14; i++) farBuilding(p, i * 7, -34 + i * 11, -30 - hash(i) * 12, 7 + hash(i + 2) * 4, (13 + hash(i + 5) * 17) * (th.trees === "palm" ? 0.45 : 1), th.far[i % 4]);
  for (let i = 0; i < 8; i++) farBuilding(p, i * 5, 44.5 + i * 9, FRONT - 3, 8.6, (8 + hash(i + 31) * 6) * (th.trees === "palm" ? 0.6 : 1), th.far[(i + 1) % 4]);
  if (th.ironTower) p.at([110, 0, -170], [0, 0.5, 0], () => ironTower(p));
  if (th.ruler) {
    // Low houses and palms all the way out past the half-kilometre.
    for (let i = 0; i < 46; i++) {
      const x = 120 + i * 9.5;
      farBuilding(p, i * 3, x, -12 - hash(i) * 4, 6 + hash(i + 1) * 2, 3.5 + hash(i + 2) * 2.5, th.far[i % 4]);
      if (i % 2) p.at([x + 4, 0, -2.4], [0, 0, 0], () => palm(p, i + 300, e - (x - 2) / 470, t));
    }
    for (let k = 1; k <= 5; k++) {
      const x = 2 + (k === 5 ? 464 : k * 100);
      [-3.4, 3.4].forEach((dx) => p.box(0.3, 3.4, 0.3, x + dx, 1.7, -2.3, "#3a3d41"));
      for (let j = 0; j < 8; j++) p.box(0.3, 0.04, 8, x, 0.02, 2.5, j % 2 ? "#ffffff" : "#d8342c");
    }
  }

  // Buildings: yanked again when Earth restarts.
  const yank = R > 0 ? Math.sin(R * 28) * 0.22 * Math.exp(-2.2 * R) : 0;
  p.at([yank, 0, 0], [0, 0, yank * 0.02], () => {
    SHOPS.forEach((b) => {
      if (!th.wave) return building(p, b, e);
      // Each building's own clock starts when the wave reaches it.
      const hit = (W - (b.x - b.w / 2)) / WAVE_SPEED;
      building(p, { ...b, opens: 0.35 }, hit > 0 ? hit : -1);
    });
    TOWERS.forEach((T) => {
      const r = glassTower(p, T, e);
      if (r.slide > 0)
        for (let k = 0; k < 60; k++) {
          const a = r.slide - hash(k + T.n) * 0.8;
          if (a > 0) puffs.push({ x: T.x - T.w / 2 + hash(k * 3) * T.w + a * 2, y: r.shearY + (hash(k + 5) - 0.6) * 2 - a * 0.5, z: T.z + T.d / 2 + hash(k * 7) * 2, r: 0.8 + a * 1.6, a: 0.3 * Math.max(0, 1 - a / 3), c: "#cfc8bd" });
        }
    });
  });

  // Trees and lamps on the pavement, and in the park opposite.
  const pavement: [number, "bend" | "snap" | "uproot"][] = [[-11.5, "bend"], [-0.4, "snap"], [8.6, "uproot"], [16.8, "bend"], [26, "snap"]];
  if (th.trees === "palm") pavement.forEach(([x], i) => p.at([x, 0.1, -2.05], [0, 0, 0], () => palm(p, i * 17 + 2, e, t), 0.9));
  else pavement.forEach(([x, how], i) => p.at([x, 0.1, -2.05], [0, 0, 0], () => tree(p, i * 17 + 2, e, t, how), 0.86));
  if (th.side === "park")
    for (let i = 0; i < 9; i++)
      p.at([-20 + i * 8 + hash(i) * 3, 0, 12 + hash(i + 4) * 8], [0, 0, 0], () => (th.trees === "palm" ? palm(p, i * 23 + 60, e, t) : tree(p, i * 23 + 60, e, t, i % 3 === 1 ? "uproot" : "bend")), 1.2);
  const snapAgain = R > 0 ? 0.55 * (1 - Math.exp(-4 * R)) : 0;
  [-16.5, -6.4, 12.6, 22].forEach((x, i) => {
    const bend = (d > 0 ? 0.75 * (1 - Math.exp(-6 * d)) + Math.sin(d * 14 + i) * 0.1 * Math.exp(-1.2 * d) : 0) + snapAgain;
    p.at([x, 0.1, -1.95], [0, 0, 0], () => lamp(p, bend));
    if (i > 0) p.at([x + 5, 0.1, 7.4], [0, 0, 0], () => lamp(p, bend));
  });
  if (th.side === "park") for (let i = 0; i < 44; i++) p.blob([0.75, 0.55, 0.5], -38 + i * 1.7, 0.5, 9.6, i % 3 ? "#5b9a4c" : "#4d8a42", [i, 0, i]); // hedge
  p.at([7.4, 0.1, -1.9], [0, 0, 0], () => trafficLight(p, (d > 0 ? 0.9 * (1 - Math.exp(-5 * d)) : 0) + snapAgain, e));

  // The sea: quay wall, rails and boats. The wave and flood are drawn in Body.
  if (th.side === "sea") {
    p.box(260, 1.4, 0.6, 40, -0.6, 9.1, "#9b958a");
    for (let i = 0; i < 46; i++) {
      p.box(1.94, 0.25, 0.7, -38 + i * 2, 0.12, 9.1, i % 2 ? "#b8b2a6" : "#aca59a");
      if (i % 3 === 0) p.cyl(0.16, 0.5, -38 + i * 2, 0.4, 8.7, "#2f3336");
      p.box(0.06, 1, 0.06, -38 + i * 2, 0.6, 9.35, "#e9e2d2");
    }
    p.box(92, 0.06, 0.06, 8, 1.05, 9.35, "#e9e2d2");
    p.box(92, 0.05, 0.05, 8, 0.6, 9.35, "#e9e2d2");
  }

  // Everything loose. h: how high its middle is, so it spins about its middle.
  const swept = (x: number, seed: number): { x: number; y: number; on: boolean } => {
    if (!th.wave || W - 5 < x) return { x, y: 0, on: false };
    return { x: Math.max(x, W - 5 - hash(seed) * 7), y: FLOOD - 0.2 + Math.sin(t * 3 + seed) * 0.25, on: true };
  };
  const heroNow = heroAt(c).pos;
  const inTheWay = (x: number, z: number) => shot === "close" && (c.kind === "restart" || c.kind === "settle") && Math.abs(x - heroNow[0]) < 4 && z > heroNow[2] - 0.6;
  const loose = (seed: number, x: number, y: number, z: number, h: number, yaw: number, heavy: number, draw: () => void) => {
    const f = LE > 0 ? thrown(LE, seed, heavy) : null;
    const sx = x + (f?.x ?? 0) + westSlide(R, seed);
    if (inTheWay(sx, z + (f?.z ?? 0))) return;
    const w = swept(sx, seed);
    const rot: R3 = f?.rot ?? [0, 0, 0];
    p.at([w.x, (w.on ? w.y : y) + h + (w.on ? 0 : f?.y ?? 0), z + (f?.z ?? 0)], w.on ? [rot[0] + t * 2, rot[1] + t, rot[2]] : rot, () => p.at([0, -h, 0], [0, yaw, 0], draw));
  };
  TABLES.forEach((x, i) => {
    if (th.props === "market") {
      loose(40 + i, x, 0.12, TABLE_Z, 0.9, 0, 0.3, () => stall(p, i, i ? ["#f2c14e", "#ffffff"] : ["#d8443a", "#fff3df"]));
      for (let k = 0; k < 6; k++) loose(44 + i * 7 + k, x - 0.8 + k * 0.32, 0.12, TABLE_Z + 0.6, 0.15, k, 0, () => p.blob(0.13, 0, 0.15, 0, ["#f2a32b", "#e8382e", "#f5d33f"][k % 3]));
      return;
    }
    loose(40 + i, x, 0.12, TABLE_Z, 0.4, 0, 0, () => table(p, "#f3ead8"));
    loose(44 + i, x, 0.12, TABLE_Z, 0.8, 0, 0, () => (LE > 0 ? p.apart(Math.max(0, LE) * 0.9, i, () => crockery(p)) : crockery(p)));
    loose(48 + i, x - 0.85, 0.12, TABLE_Z, 0.5, Math.PI / 2, 0, () => chair(p, "#c8574c"));
    loose(52 + i, x + 0.85, 0.12, TABLE_Z, 0.5, -Math.PI / 2, 0, () => chair(p, "#c8574c"));
    loose(56 + i, x, 0.12, TABLE_Z - 0.55, 1.6, 0, 0, () => umbrella(p, i ? "#f0b43c" : "#d8443a", "#fff3df"));
  });
  loose(60, 0.6, 0.12, -5.1, 0.45, 0.3, 0.3, () => board(p));
  loose(61, -3.6, 0.12, -5.3, 0.5, 0, 1, () => bench(p));
  loose(62, -8.4, 0.12, -5.3, 0.5, 0, 1, () => bench(p));
  loose(63, -5.5, 0.12, -1.95, 0.45, 0, 0.5, () => bin(p));
  loose(64, 11.4, 0.12, -1.95, 0.45, 0, 0.5, () => bin(p));
  loose(65, 1.5, 0.12, -1.95, 0.6, 0, 1, () => postbox(p));
  [["#3f86d8", 5.6], ["#4fb286", 4.8], ["#e2392f", 13.6], ["#f0b43c", 14.4]].forEach(([col, x], i) => loose(70 + i, x as number, 0.12, -1.95 + i * 0.02, 0.5, 0.25, 0, () => bike(p, col as string)));
  [-7.2, 2.2, 10.4, 15.4, 19.5].forEach((x, i) => loose(80 + i, x, 0.12, -5.5, 0.35, 0, 1, () => planter(p, i * 5)));
  if (th.ruler) {
    // A streak of dust behind the flying crate, so its path reads.
    for (let k = 1; k < 60; k++) {
      const back = crateAt(e - k * 0.03).pos;
      if (e - k * 0.03 > 0) puffs.push({ x: back[0], y: back[1], z: back[2], r: 0.5 + k * 0.03, a: 0.5 * (1 - k / 60), c: "#f4e9d4" });
    }
    const cr = crateAt(e);
    p.at(cr.pos, cr.rot, () => p.at([0, -0.45, 0], [0, 0, 0], () => crate(p)));
  }
  if (th.side === "sea")
    [[-14, 16, "#2f6bbf"], [3, 22, "#d8443a"], [20, 15, "#3f8f45"], [-30, 26, "#f2c14e"], [36, 24, "#f4efe2"]].forEach(([x, z, col], i) => {
      const bx = x as number;
      const w = swept(bx, 400 + i);
      const bob = Math.sin(t * 1.4 + i) * 0.15;
      p.at([w.x, w.on ? w.y + 0.3 : -0.55 + bob, z as number], [Math.sin(t + i) * 0.05 + (w.on ? t * 0.8 : 0), i * 0.7, Math.sin(t * 1.2 + i) * 0.06 + (w.on ? -t : 0)], () => boat(p, col as string));
    });

  // People.
  const hero = heroAt(c);
  p.at(hero.pos, hero.rot, () =>
    p.at([0, c.kind === "flung" && e > 0 ? -0.9 : c.kind === "flung" || c.kind === "walk" ? -0.78 : -0.9, 0], [0, 0, 0], () =>
      person(p, HERO, hero.pose ?? (e > 0 ? flailPose(hero.d, 3) : heroWalk(t * 6.4))),
    ),
  );
  if (c.kind === "flung" || c.kind === "walk") {
    if (e <= 0) p.at([hero.pos[0] + 0.43, 1.37, HERO_Z + 0.3], [0, 0, 0], () => { p.cyl(0.05, 0.15, 0, 0, 0, "#ffffff"); p.cyl(0.055, 0.03, 0, 0.08, 0, "#7a4a2a"); });
    else loose(90, HERO_X + 0.42, 1.18, HERO_Z + 0.3, 0, 0, 0, () => { p.cyl(0.05, 0.15, 0, 0, 0, "#ffffff"); p.apart(d * 1.1, 4, () => { for (let k = 0; k < 14; k++) p.blob(0.04, 0.1, 0.1, 0, "#6b3f22"); }); });
  }
  const lying = (n: number): Pose => ({ hip: [0.3, -0.2], knee: [0.5, 0.2], arm: [0.8, 1.6], out: [0.9, 0.6], elbow: [0.5, 0.7], head: Math.sin(n) * 0.4, shocked: true });
  const restingPerson = (seed: number, x: number, z: number, look: Look, n: number) => {
    const f = thrown(LE, seed, 0);
    const w = swept(x + f.x + westSlide(R, seed), seed);
    p.at([w.x, w.on ? w.y : 0.3, z + f.z], [-Math.PI / 2, hash(seed) * 6, 0], () => p.at([0, -0.9, 0], [0, 0, 0], () => person(p, look, lying(n))));
  };
  PEOPLE.forEach((q, i) => {
    const x = q.x + Math.min(0, e) * 1.25 * q.dir;
    const yaw = (q.dir * Math.PI) / 2;
    const sw = swept(x, 100 + i * 3);
    if (e <= 0 && sw.on) p.at([sw.x, sw.y, q.z + 1], [t * 2 + i, yaw, t * 3], () => p.at([0, -0.9, 0], [0, 0, 0], () => person(p, q.look, flailPose(t, i * 9 + 20))));
    else if (e <= 0) p.at([x, 0.12, q.z], [0, yaw, 0], () => person(p, q.look, walkPose(t * 6 + i * 1.7)), 0.94 + hash(i) * 0.1);
    else if (LE >= REST - 0.6 && c.kind !== "flung") restingPerson(100 + i * 3, x, q.z, q.look, i);
    else loose(100 + i * 3, x, 0.12, q.z, 0.9, yaw, 0, () => person(p, q.look, flailPose(d, i * 9 + 20)));
  });
  SITTING.forEach((q, i) => {
    const x = TABLES[q.t] + q.side * 0.82;
    const yaw = (-q.side * Math.PI) / 2;
    if (e <= 0) {
      if (th.props === "market") p.at([TABLES[q.t] + q.side * 0.4, 0.12, TABLE_Z - 0.9], [0, 0, 0], () => person(p, q.look, walkPose(0)));
      else p.at([x, -0.3, TABLE_Z], [0, yaw, 0], () => person(p, q.look, sitPose(i * 2, t)));
    } else if (LE >= REST - 0.6 && c.kind !== "flung") restingPerson(130 + i * 3, x, TABLE_Z, q.look, i + 9);
    else loose(130 + i * 3, x, 0.1, TABLE_Z, 0.8, yaw, 0, () => person(p, q.look, flailPose(d, i * 7 + 50)));
  });
  const dx = -7.9 + Math.min(0, e) * 1.25;
  if (e <= 0) p.at([dx, 0.12, -2], [0, 0, 0], () => dog(p, t, "#b9804a"));
  else loose(150, dx, 0.12, -2, 0.4, 0, 0, () => dog(p, t * (c.kind === "flung" ? 1.6 : 0.3), "#b9804a"));

  // Cars: thrown forwards (or backwards), rolling, shedding parts.
  th.cars.forEach((q, i) => {
    const x = q.x + Math.min(0, e) * q.v * q.dir;
    const draw = (gone: number) => (q.kind === "moped" ? moped(p, q.paint) : car(p, q.kind, q.paint, i * 30, gone));
    const sw = swept(x, 200 + i);
    if (e <= 0 && sw.on) return p.at([sw.x, sw.y + 0.5, q.z], [t * 0.7 + i, i, t * 1.3], () => draw(1));
    if (e <= 0) return p.at([x, 0, q.z], [0, q.dir > 0 ? 0 : Math.PI, 0], () => draw(-1));
    const big = q.kind === "bus";
    const f = thrown(LE, 200 + i, big ? 1.6 : q.kind === "moped" ? 0.2 : 1);
    const roll = -f.dt * (big ? 0.45 : 1.5 + hash(i + 70)) * Math.exp(-f.dt * 0.16);
    const h = big ? 1.5 : q.kind === "moped" ? 0.5 : 0.85;
    const lift = Math.abs(Math.sin(roll)) * (big ? 2.2 : 1.1);
    const w = swept(x + f.x * (big ? 0.8 : 1) + westSlide(R, 200 + i), 200 + i);
    const cx = w.x;
    if ((shot === "chase" || shot === "orbit") && Math.abs(cx - heroAt(c).pos[0]) < 7) return;
    if (th.wave && shot === "low" && cx > 0 && cx < 22) return;
    const jolt = R > 0 ? Math.sin(R * 20 + i) * 0.4 * Math.exp(-2.5 * R) : 0;
    p.at([cx, (w.on ? w.y + 0.6 : h + lift + f.y * (big ? 0.15 : 0.8)) + Math.abs(jolt), q.z + Math.abs(f.z) * (q.dir > 0 ? 0.35 : -0.5)], [big ? roll * 1.4 : roll * 0.5, f.rot[1] * 0.12 + jolt, (big ? roll * 0.2 : roll) + (w.on ? t : 0)], () =>
      p.at([0, -h, 0], [0, q.dir > 0 ? 0 : Math.PI, 0], () => draw(f.dt - 0.35)),
    );
    if (c.kind === "flung")
      for (let k = 0; k < 12; k++) {
        const a = f.dt - k * 0.12;
        if (a > 0) puffs.push({ x: x + thrown(Math.max(0, e - k * 0.12), 200 + i, 1).x, y: 0.4 + a * 0.2, z: q.z + (hash(k + i) - 0.5) * 2, r: 0.5 + k * 0.13, a: 0.2 * (1 - k / 12), c: "#cfc4b0" });
      }
  });

  // Small stuff in the air: leaves, paper, splinters and grit.
  if (d > 0 && c.kind === "flung")
    for (let k = 0; k < 420; k++) {
      const r = (j: number) => hash(k * 1.37 + j * 5.1);
      const dt = d - r(1) * 1.1;
      if (dt <= 0) continue;
      const kind = k % 6;
      const light = kind < 4;
      const x = -26 + r(2) * 56 + (light ? 5 + r(3) * 8 : 9 + r(3) * 7) * dt;
      const y = 0.3 + r(4) * (light ? 6 : 3) + (light ? Math.sin(dt * 3 + k) * 0.5 + dt * 0.5 : 3.5 * dt - 4.9 * dt * dt);
      if (y < 0.1) continue;
      const z = -5 + r(5) * 12 + (r(6) - 0.4) * 2 * dt;
      const rot: R3 = [dt * 7 * r(7), dt * 5, dt * 6 * r(8)];
      if (kind < 3) p.box(0.13, 0.015, 0.09, x, y, z, th.trees === "palm" ? ["#5cb35a", "#d9b35c", "#3f8f45"][kind] : ["#5fae55", "#8fc45a", "#3f8442"][kind], rot);
      else if (kind === 3) p.box(0.22, 0.008, 0.3, x, y, z, "#fbf8ef", rot);
      else p.box(0.1 + r(9) * 0.14, 0.08, 0.1, x, y, z, kind === 4 ? "#8d8577" : "#a8713f", rot);
    }
  // Rubble lying about once things have landed.
  if (c.kind === "restart" || c.kind === "settle")
    for (let k = 0; k < 160; k++) {
      const r = (j: number) => hash(k * 2.9 + j * 1.3);
      p.box(0.15 + r(1) * 0.35, 0.08 + r(2) * 0.12, 0.12 + r(3) * 0.3, 18 + r(4) * 30 + westSlide(R, k), 0.13, -5.5 + r(5) * 11, ["#8d8577", "#a8713f", "#c9705a", "#d9ceb9", "#5c6470"][k % 5], [0, r(6) * 6, 0]);
    }

  // Dust.
  const dust = (since: number, n: number, alpha: number, drift: number) => {
    for (let k = 0; k < n; k++) {
      const r = (j: number) => hash(k * 2.13 + j * 3.7);
      const dt = since - r(1) * 1.6;
      if (dt <= 0) continue;
      puffs.push({ x: -28 + r(2) * 60 + (3 + r(3) * 4) * dt * drift, y: 0.15 + r(4) * 0.7 + dt * 0.28, z: -5.5 + r(5) * 13, r: 0.35 + dt * 0.75, a: alpha * clamp01(dt * 4) * Math.max(0, 1 - dt / 4), c: r(6) > 0.5 ? "#d9ceb9" : "#c8bba3" });
    }
  };
  if (c.kind === "flung" && d > 0) dust(d, 330, 0.27, 1);
  if (c.kind === "restart" && R > 0) dust(R, 260, 0.3, -0.6);
  if (c.kind === "settle")
    for (let k = 0; k < 160; k++) {
      const r = (j: number) => hash(k * 3.3 + j * 2.1);
      puffs.push({ x: 14 + r(1) * 40 + Math.sin(t * 0.3 + k) * 0.6, y: 0.4 + r(2) * 5 - t * 0.25 * r(3), z: -6 + r(4) * 14, r: 1.4 + r(5) * 1.8, a: 0.1 * Math.max(0, 1 - t / 9), c: "#d9ceb9" });
    }
  const pour = (b: Building | undefined) => {
    if (!b) return;
    const s = e - b.opens!;
    for (let k = 0; k < 260 && s > 0; k++) {
      const r = (j: number) => hash(k * 1.71 + j * 4.3);
      const dt = s - r(1) * 1.5;
      if (dt <= 0) continue;
      const low = k % 3 === 0;
      puffs.push({ x: b.x - b.w / 2 + r(2) * b.w + (1.5 + r(3) * 3) * dt, y: low ? 0.3 + dt * 0.6 : GROUND + r(4) * 8 - dt * 1.2, z: FRONT + 0.3 + (0.8 + r(5) * 2.6) * dt, r: 0.3 + dt * (low ? 1.2 : 0.8), a: 0.2 * clamp01(dt * 4) * Math.max(0, 1 - dt / 2.6), c: r(6) > 0.5 ? "#e3cfb8" : "#cdb39a" });
    }
  };
  if (d > 0) pour(BAKERY);
  if (c.kind === "restart") SHOPS.filter((b) => b.opens !== undefined && b.opens > 5).forEach(pour);

  // The sonic boom (equator): a white ring of vapour that bursts out round the hero and trails behind.
  if (th.boom && c.kind === "flung" && d > 0.15 && d < 1.6) {
    const s = d - 0.15;
    const h = heroAt(c).pos;
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * Math.PI * 2;
      const ring = 0.5 + s * 5.5;
      puffs.push({ x: h[0] - s * 3 - (k % 3) * 0.6, y: h[1] + Math.sin(a) * ring * 0.8, z: h[2] + Math.cos(a) * ring, r: 0.5 + s * 0.8, a: 0.55 * Math.max(0, 1 - s / 1.45), c: "#ffffff" });
    }
  }
  // Foam on the lip, spray off the crest, and white water churning at the foot of the wave.
  if (th.wave) {
    for (let k = 0; k < 110; k++) {
      const z = -28 + k * 1.45;
      const wob = Math.sin(z * 0.11) * 2.2 + Math.sin(z * 0.37) * 0.7;
      p.blob(0.9 + hash(k) * 0.7, W + 6.2 + wob + Math.sin(t * 5 + k) * 0.3, 12.8 + hash(k + 3) * 2.5 + Math.sin(t * 4 + k * 2) * 0.3, z, k % 3 ? "#f4f9fb" : "#dcecf2", [k, t * 2, 0]);
    }
    for (let k = 0; k < 320; k++) {
      const r = (j: number) => hash(k * 1.9 + j * 2.7);
      const a = (t * 0.9 + r(1)) % 1;
      const foot = k % 2 === 0;
      puffs.push(
        foot
          ? { x: W + 5 + a * 6 + r(2) * 3, y: 0.6 + r(5) * 4 + a * 2, z: -26 + r(3) * 150, r: 1.2 + r(4) * 1.6, a: 0.65 * (1 - a), c: "#ffffff" }
          : { x: W + 5 + a * 9 + r(2) * 2, y: 14 + a * 4 - a * a * 7, z: -26 + r(3) * 150, r: 0.7 + r(4) * 1, a: 0.6 * (1 - a), c: "#ffffff" },
      );
    }
  }

  puffs.sort((a, b) => a.z - b.z);
  return { p, puffs, W };
};

// ---------------- the set ----------------

const makeTown = (th: Theme): WorldSet => {
  const SHOPS = withPlaces(th.shops);
  const TOWERS: Tower[] = (th.towers ?? []).map((T, i) => ({ ...T, n: i + 1 }));
  // The city look has towers and no shops: the cameras then aim at the tower that breaks.
  const shear = TOWERS.find((T) => T.shear) ?? TOWERS[0];
  const stand = shear ? { x: shear.x, w: shear.w } : { x: 0, w: 8 };
  const focusShop = SHOPS.find((b) => b.opens !== undefined && b.opens < 4) ?? SHOPS[5] ?? stand;
  const afterShop = SHOPS.find((b) => b.name === "PIZZA") ?? SHOPS[SHOPS.length - 1] ?? stand;

  const spot = (shot: Shot, c: Ctx): Spot => {
    const h = heroAt(c).pos;
    const own = th.spots?.(shot, c, h);
    if (own) return own;
    if (c.kind === "restart" || c.kind === "settle") {
      const X = heroFlight(REST).pos[0];
      switch (shot) {
        case "close":
          return { pos: [h[0] + 2.6, 1.5, h[2] + 3.2], look: [h[0] - 0.2, 0.8, h[2]], fov: 46 };
        case "low":
          return { pos: [afterShop.x - 7, 1.5, 8], look: [afterShop.x + 0.5, 6.2, FRONT], fov: 62 };
        default:
          return { pos: [X - 17, 4.6, 10.5], look: [X - 3, 3, -4], fov: 60 };
      }
    }
    switch (shot) {
      case "close":
        return { pos: [h[0] + 3.1, 1.75, HERO_Z + 3.3], look: [h[0] + 0.1, 1.25, HERO_Z], fov: 40 };
      case "front":
        return { pos: [15.5, 2.2, 2.7], look: [0, 3.7, -2.6], fov: 64 };
      case "chase":
        return { pos: [h[0] + 2.2, Math.max(1, h[1] + 0.5), h[2] + 4.6], look: [h[0] + 0.3, h[1] + 0.35, h[2]], fov: 50 };
      case "low":
        return { pos: [focusShop.x - 6.5, 1.5, 8], look: [focusShop.x + 0.6, 6.2, FRONT], fov: 62 };
      default:
        return { pos: [-11.5, 3.4, 7.8], look: [0.2, 3.5, -4.4], fov: 60 };
    }
  };

  const Body: React.FC<{ c: Ctx; shot: Shot }> = ({ c, shot }) => {
    const { p, puffs, W } = fill(c, shot, th, SHOPS, TOWERS);
    const s = spot(shot, c);
    const { E } = clocks(c);
    const sunAt = shot === "chase" || shot === "close" ? s.look[0] : shot === "low" ? (c.kind === "restart" || c.kind === "settle" ? afterShop.x : focusShop.x) : c.kind === "restart" || c.kind === "settle" ? heroFlight(REST).pos[0] : 3;
    const h = heroAt(c).pos;
    return (
      <>
        <SkyDome colors={th.sky} />
        <Clouds t={c.t} />
        <hemisphereLight args={["#cfe6ff", "#b59f80", 1.5]} />
        <Sun x={sunAt} at={shot === "overhead" ? [s.look[0], 2, -2] : shot === "orbit" ? [h[0], h[1], h[2]] : undefined} reach={shot === "overhead" ? 90 : TOWERS.length && shot !== "chase" && shot !== "close" ? 60 : 30} />
        <PartsView parts={p} />
        {SHOPS.map((b) => {
          const dd = Math.max(0, E - 0.25 - hash(b.n + 8) * 0.5);
          const y = GROUND - 0.34 + 2.5 * dd - 4.2 * dd * dd;
          if (y < -2) return null;
          return <Board key={b.n} text={b.name} back={b.sign} pos={[b.x + dd * 9, y, FRONT + 0.2 + dd * 2.4]} rot={[dd * 2, dd * 0.8, -dd * 3]} />;
        })}
        {th.ruler &&
          [100, 200, 300, 400, 464].map((m) => <Board key={m} text={m === 464 ? "464 m" : `${m} m`} back={m === 464 ? "#d8342c" : "#2f3a4a"} pos={[2 + m, 4.2, -2.2]} size={[8, 2]} />)}
        {th.side === "sea" && <Water frame={c.frame} size={[400, 140]} pos={[40, -0.7, 80]} color="#2f74a8" amp={0.22} />}
        {th.wave && W > -200 && <WaveSheet x={W} t={c.t} />}
        {th.wave && W > -60 && <Water frame={c.frame} size={[160, 180]} pos={[W - 84, FLOOD, 40]} color="#3a86b6" amp={0.35} />}
        {th.jet && shot === "orbit" && <JetFlying c={c} h={h} />}
        <PuffsView puffs={puffs} fov={s.fov ?? 42} />
      </>
    );
  };

  return {
    sky: () => th.skyColor,
    fog: th.fog,
    lights: "none",
    shadows: true,
    spot,
    Body,
  };
};

// A passenger jet low overhead, flying east too, but slower than the hero: it slides back across the sky.
const JetFlying: React.FC<{ c: Ctx; h: R3 }> = ({ c, h }) => {
  const p = new Parts();
  const E = Math.max(0, clocks(c).E);
  p.at([h[0] + 26 - 9 * E, h[1] + 21, h[2] + 4], [0.05, 0, 0.04], () => jet(p));
  return <PartsView parts={p} />;
};

export const MAIN_STREET = makeTown(MAIN);
export const PARIS_TOWN = makeTown(PARIS);
export const EQUATOR_TOWN = makeTown(EQUATOR);
export const HARBOUR_TOWN = makeTown(HARBOUR);
export const CITY_TOWN = makeTown(CITY);
