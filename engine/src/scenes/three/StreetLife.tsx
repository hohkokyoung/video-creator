import React from "react";
import { Blocky, DEFAULT_LOOK, type BlockyLook } from "./Blocky";
import { Blob, Block, bounceY, Car, hash, type V3 } from "./kit";
import type { Shot } from "./schema";
import { Street } from "./Street";
import type { Ctx, Spot, WorldSet } from "./World3D";

// The street with ordinary people and cars: walking, frozen, flung sideways, or lying about afterwards.
// Coordinates follow Street.tsx: x along the street, sidewalk at z = 0, road z -2.5…-7.5, houses at -16.
// When things are flung, the camera follows them, so the street slides away to the left ("shift").

const WALK = 1.3; // m/s
const CAR_SPEED = 7;

const LOOKS: BlockyLook[] = [
  { ...DEFAULT_LOOK, shirt: "#e0a43a", pants: "#3c4b63", skin: "#e2b48f", hair: "#6b4a2b" },
  { ...DEFAULT_LOOK, shirt: "#c7584f", pants: "#2b2f36", skin: "#8d5a3c", hair: "#1c1410" },
  { ...DEFAULT_LOOK, shirt: "#7a6fd0", pants: "#4a4a4a", skin: "#f0c9a5", hair: "#d8b46a" },
  { ...DEFAULT_LOOK, shirt: "#4d8fd6", pants: "#2e3440", skin: "#b07a55", hair: "#2a1d15" },
  { ...DEFAULT_LOOK },
];

// How closely each shot follows the flying crowd (1 = moves with them).
const FOLLOW: Partial<Record<Shot, number>> = { side: 0.8, chase: 0.85, wide: 0.6, overhead: 0.6, low: 0.7, front: 0.5 };

type Body = { x: number; y: number; z: number; yaw: number; tumble: number; roll: number; phase: number; swing: number; armsUp: number };

// Where every person and car is right now, in the camera's frame.
const plan = (c: Ctx, shot: Shot) => {
  const { t, at, kind, strength, seed } = c;
  const flung = kind === "flung";
  const moveT = kind === "walk" || flung ? Math.min(t, at) : 0; // walking stops at the freeze / launch
  const dt = flung ? Math.max(0, t - at) : 0;
  const groupV = 12 * strength;
  const count = 7 + Math.round(strength * 3);

  const people = Array.from({ length: count }, (_, i) => {
    const h = (k: number) => hash(seed + i * 13 + k);
    const dir = h(1) > 0.5 ? 1 : -1;
    const x0 = -12 + i * (30 / count) + (h(2) - 0.5) * 1.5 + dir * WALK * moveT;
    const z = i % 3 === 0 ? 1.9 : 0.7 - h(3) * 1.6;
    const V = (8 + h(4) * 8) * strength;
    const phase0 = h(5) * 6 + moveT * Math.PI * 2 * 1.8;
    const b: Body = {
      x: x0 + V * dt,
      y: dt > 0 ? bounceY(dt, 2 + h(6) * 4, 9, 0.35) : 0,
      z,
      yaw: dir > 0 ? Math.PI / 2 : -Math.PI / 2,
      tumble: -dt * (3 + h(7) * 5),
      roll: dt * (h(8) - 0.5) * 3,
      phase: phase0 + dt * 14,
      swing: kind === "none" ? 0 : dt > 0 ? 0.9 : 0.45,
      armsUp: dt > 0 ? 0.7 : 0,
    };
    return { b, V, look: LOOKS[(i + seed) % LOOKS.length] };
  });

  // The hero for close shots: the person nearest the middle when the scene starts.
  const hero = people.reduce((best, p, i) => (Math.abs(p.b.x - p.V * dt) < Math.abs(people[best].b.x - people[best].V * dt) ? i : best), 0);

  const cars = [
    { x0: -20, z: -3.6, dir: 1 },
    { x0: 4, z: -3.6, dir: 1 },
    { x0: 16, z: -6.4, dir: -1 },
    { x0: -6, z: -6.4, dir: -1 },
    { x0: 30, z: -3.6, dir: 1 },
  ].map((car, i) => {
    const h = (k: number) => hash(seed + i * 29 + k + 500);
    const V = (8 + h(1) * 6) * strength;
    const barrel = h(2) > 0.5;
    const spin = dt * (2 + h(3) * 3);
    return {
      x: car.x0 + car.dir * CAR_SPEED * moveT + V * dt,
      y: dt > 0 ? bounceY(dt, 1 + h(4) * 2.5, 9, 0.3) : 0,
      z: car.z,
      yaw: car.dir > 0 ? 0 : Math.PI,
      rx: barrel ? spin : 0,
      rz: barrel ? 0 : -spin * 0.6,
      n: i + seed,
    };
  });

  const shift = !flung ? 0 : shot === "close" || shot === "face" ? people[hero].V * dt : groupV * dt * (FOLLOW[shot] ?? 0.8);
  return { people, cars, hero, shift, dt, groupV, flung };
};

const Person: React.FC<{ b: Body; look: BlockyLook; shift: number }> = ({ b, look, shift }) => (
  // Turned round its middle (0.9 m up) so it tumbles like a thrown doll.
  <group position={[b.x - shift, b.y + 0.9, b.z]} rotation={[b.roll, 0, b.tumble]}>
    <group position={[0, -0.9, 0]} rotation={[0, b.yaw, 0]}>
      <Blocky look={look} phase={b.phase} swing={b.swing} armsUp={b.armsUp} />
    </group>
  </group>
);

const DEBRIS_COLORS = ["#5c6470", "#7a5548", "#e9e4d8", "#8a8f96", "#c7584f", "#6b4f3a", "#4f8c4a"];

// Bins, signs, roof tiles, hedge bits: all flung the same way as the people.
const Debris: React.FC<{ c: Ctx; dt: number; shift: number }> = ({ c, dt, shift }) => {
  if (dt <= 0) return null;
  const n = Math.round(14 * c.strength);
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const h = (k: number) => hash(c.seed + i * 7 + k + 900);
        const roof = i % 3 === 0 && c.strength >= 1.5;
        const x0 = -25 + h(1) * 50;
        const y0 = roof ? 5.5 + h(2) : h(2) * 1.2;
        const z = roof ? -14 + h(3) * 3 : -1.5 - h(3) * 8;
        const V = (10 + h(4) * 10) * c.strength;
        const y = Math.max(0.2, y0 + (2 + h(5) * 4) * dt - 4.5 * dt * dt * 0.6);
        const s: V3 = roof ? [1.8, 0.2, 1.3] : [0.3 + h(6) * 0.7, 0.3 + h(7) * 0.6, 0.3 + h(8) * 0.6];
        return (
          <Block
            key={i}
            size={s}
            pos={[x0 + V * dt - shift, y, z]}
            rot={[dt * (2 + h(9) * 6), dt * 3, -dt * (3 + h(10) * 5)]}
            color={roof ? "#5c6470" : DEBRIS_COLORS[i % DEBRIS_COLORS.length]}
          />
        );
      })}
    </>
  );
};

// Dust kicked up along the street as everything scrapes past. Each puff stays where it was born.
const Dust: React.FC<{ c: Ctx; dt: number; shift: number; groupV: number }> = ({ c, dt, shift, groupV }) => {
  if (dt <= 0) return null;
  const every = 0.04;
  const life = 1.3;
  const out = [];
  for (let k = Math.max(0, Math.floor((dt - life) / every)); k * every <= dt; k++) {
    const born = k * every;
    const age = dt - born;
    const p = age / life;
    const h = (n: number) => hash(c.seed + k * 5 + n + 300);
    out.push(
      <Blob
        key={k}
        pos={[groupV * born * 0.85 + (h(1) - 0.5) * 16 - shift, 0.3 + age * 1.2, -h(2) * 9 + 1.5]}
        size={0.5 + p * 2.4}
        rot={[h(3) * 3, h(4) * 3, 0]}
        color="#cdbf9f"
        opacity={0.6 * (1 - p)}
      />,
    );
  }
  return <>{out}</>;
};

// The aftermath: wrecked cars, people on the ground, junk everywhere, dust slowly sinking.
const After: React.FC<{ c: Ctx }> = ({ c }) => {
  const { t, seed } = c;
  return (
    <>
      <Street distance={0} />
      {[
        { pos: [6, 0.9, -4] as V3, rot: [Math.PI / 2, 0.3, 0] as V3, n: 0 },
        { pos: [-6, 1.9, -5.6] as V3, rot: [0, 0.6, Math.PI] as V3, n: 1 },
        { pos: [15, 0, -6.8] as V3, rot: [0, -0.9, 0.08] as V3, n: 2 },
        { pos: [-15, 0.9, -2.8] as V3, rot: [-Math.PI / 2, -0.4, 0] as V3, n: 3 },
      ].map((car) => (
        <group key={car.n} position={car.pos} rotation={car.rot}>
          <Car n={car.n + 2} />
        </group>
      ))}
      {/* People: some lying flat, one sitting up and looking round, one getting up. */}
      {[
        { x: -3, z: 0.4, lie: true, n: 0 },
        { x: 3.5, z: 1.4, lie: true, n: 1 },
        { x: 9, z: 0.2, lie: true, n: 2 },
        { x: 0.6, z: -0.3, lie: false, n: 3 },
        { x: -9, z: 1.0, lie: false, n: 4 },
      ].map((p) => (
        <group
          key={p.n}
          position={[p.x, p.lie ? 0.15 : 0, p.z]}
          rotation={p.lie ? [-Math.PI / 2, 0, (hash(p.n) - 0.5) * 2] : [0, 0.8 * (hash(p.n) - 0.5), 0]}
        >
          <Blocky
            look={LOOKS[p.n % LOOKS.length]}
            phase={0}
            swing={0}
            armsUp={p.lie ? 0.4 : 0.15 + 0.15 * Math.sin(t * 2 + p.n)}
            headYaw={p.lie ? 0 : Math.sin(t * 1.1 + p.n) * 0.7}
          />
        </group>
      ))}
      {Array.from({ length: 40 }, (_, i) => {
        const h = (k: number) => hash(seed + i * 11 + k + 1300);
        return (
          <Block
            key={i}
            size={[0.3 + h(1) * 0.9, 0.15 + h(2) * 0.4, 0.3 + h(3) * 0.8]}
            pos={[-24 + h(4) * 48, 0.12, 2.5 - h(5) * 11]}
            rot={[0, h(6) * 3, (h(7) - 0.5) * 0.5]}
            color={DEBRIS_COLORS[i % DEBRIS_COLORS.length]}
          />
        );
      })}
      {/* A fallen tree across the road. */}
      <group position={[-1, 0.3, -6]} rotation={[0, 0.5, Math.PI / 2]}>
        <Block size={[0.45, 4.5, 0.45]} pos={[0, 2.25, 0]} color="#6b4f3a" />
        <Blob pos={[0, 5, 0]} size={1.6} color="#5f9e55" />
      </group>
      {/* Dust hanging in the air, slowly sinking and drifting. */}
      {Array.from({ length: 36 }, (_, i) => {
        const h = (k: number) => hash(seed + i * 3 + k + 1700);
        return (
          <Blob
            key={i}
            pos={[-22 + h(1) * 44 + t * 0.5, Math.max(0.3, 1 + h(2) * 6 - t * 0.6), 4 - h(3) * 20]}
            size={1.4 + h(4) * 2}
            rot={[h(5) * 3, t * 0.2, 0]}
            color="#d8ccb2"
            opacity={Math.max(0, 0.45 - t * 0.06) * (0.6 + h(6) * 0.4)}
          />
        );
      })}
    </>
  );
};

const Life: React.FC<{ c: Ctx; shot: Shot }> = ({ c, shot }) => {
  if (c.kind === "settle") return <After c={c} />;
  const { people, cars, shift, dt, groupV } = plan(c, shot);
  return (
    <>
      <Street distance={shift} />
      {people.map((p, i) => (
        <Person key={i} b={p.b} look={p.look} shift={shift} />
      ))}
      {cars.map((car, i) => (
        <group key={i} position={[car.x - shift, car.y + 0.9, car.z]} rotation={[car.rx, car.yaw, car.rz]}>
          <group position={[0, -0.9, 0]}>
            <Car n={car.n} />
          </group>
        </group>
      ))}
      <Debris c={c} dt={dt} shift={shift} />
      <Dust c={c} dt={dt} shift={shift} groupV={groupV} />
    </>
  );
};

const spot = (shot: Shot, c: Ctx): Spot => {
  if (c.kind === "settle") {
    switch (shot) {
      case "low":
      case "feet":
        return { pos: [-7, 0.7, 5], look: [3, 1.3, -3] };
      case "overhead":
        return { pos: [0, 20, 7], look: [1, 0, -3] };
      case "close":
      case "face":
        return { pos: [2.4, 1.8, 3.4], look: [0.6, 1.0, -0.3] };
      case "side":
        return { pos: [2, 2.6, 14], look: [2, 1.6, -2] };
      default:
        return { pos: [-6, 6, 22], look: [3, 1.2, -4] };
    }
  }
  switch (shot) {
    case "side":
      return { pos: [1, 2.4, 15], look: [1, 1.8, -1.5] };
    case "chase":
      return { pos: [-11, 3.2, 6], look: [4, 1.8, -2] };
    case "overhead":
      return { pos: [0, 24, 7], look: [2, 0, -3] };
    case "low":
    case "feet":
      return { pos: [-4, 0.5, 6.5], look: [3, 2, -2] };
    case "front":
      return { pos: [14, 2.2, 2], look: [0, 1.8, -1.5] };
    case "close":
    case "face": {
      const { people, hero, shift } = plan(c, shot);
      const b = people[hero].b;
      const x = b.x - shift;
      return { pos: [x - 1.2, b.y + 2.0, b.z + 4.6], look: [x, b.y + 1.1, b.z] };
    }
    default:
      return { pos: [-2, 8, 27], look: [5, 1.8, -4] };
  }
};

export const STREET: WorldSet = {
  sky: (c) => (c.kind === "settle" ? "#d9d2c3" : "#c9dced"),
  fog: [35, 110],
  spot,
  Body: Life,
};
