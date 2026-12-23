import React, { useMemo } from "react";
import { ExtrudeGeometry, Shape } from "three";
import { Blocky, DEFAULT_LOOK } from "./Blocky";
import { Blob, Block, Car, clamp01, easeIn, easeOut, Ground, hash, mix, Rod, Water, type V3 } from "./kit";
import type { Ctx, WorldSet } from "./World3D";

// The other low-poly places: the icy pole, the equator, a forest, the ocean, city towers and a bridge.
// In each, "flung" means the disaster happens at the action's "at" (c.e = seconds since then).

// ---------------- ice: the pole, where almost nothing happens ----------------

const PARKA = { ...DEFAULT_LOOK, shirt: "#d93a2f", pants: "#2b2f3a", hair: "#b8302a", shoes: "#3a3a3a" };

const Hut: React.FC = () => (
  <group position={[-4.5, 0, -5]} rotation={[0, 0.5, 0]}>
    <Block size={[3.4, 2.3, 3]} pos={[0, 1.15, 0]} color="#8a5a3b" />
    <mesh position={[0, 3.0, 0]} rotation={[0, Math.PI / 4, 0]} scale={[2.8, 1, 2.5]}>
      <coneGeometry args={[1, 1.5, 4]} />
      <meshStandardMaterial color="#f4f8fb" flatShading />
    </mesh>
    <Block size={[0.9, 1.7, 0.05]} pos={[0, 0.85, 1.52]} color="#4b3326" />
    <Block size={[0.7, 0.6, 0.05]} pos={[1.1, 1.5, 1.52]} color="#ffd36b" />
    <Block size={[0.4, 1.0, 0.4]} pos={[0.9, 3.4, -0.6]} color="#5a5a5a" />
  </group>
);

const Ice: React.FC<{ c: Ctx }> = ({ c }) => {
  const { t, e, kind, frame } = c;
  // The person slowly turns round on the spot (the ground under the pole just turns once a day).
  const yaw = kind === "spin" && e > 0 ? 1.5 * (e - (1 - Math.exp(-2 * e)) / 2) : 0;
  return (
    <>
      <Ground color="#eef3f7" />
      <Hut />
      {/* Flag on a pole, flapping. */}
      <group position={[3.2, 0, -3.5]}>
        <Block size={[0.12, 4, 0.12]} pos={[0, 2, 0]} color="#9aa3ab" />
        {[0, 1, 2, 3].map((i) => (
          <Block
            key={i}
            size={[0.42, 0.8, 0.04]}
            pos={[0.27 + i * 0.4, 3.55, Math.sin(frame * 0.35 - i * 0.9) * 0.12 * i]}
            rot={[0, Math.sin(frame * 0.35 - i * 0.9) * 0.3, 0]}
            color={i % 2 ? "#2f6fb3" : "#3577bd"}
          />
        ))}
      </group>
      {/* Snow drifts and distant white hills. */}
      {Array.from({ length: 26 }, (_, i) => (
        <Blob
          key={i}
          pos={[-30 + hash(i) * 60, 0, -4 - hash(i + 40) * 40]}
          size={[1 + hash(i + 7) * 2.5, 0.4 + hash(i + 9) * 0.8, 1 + hash(i + 11) * 2]}
          color={i % 2 ? "#f6fafc" : "#dde8f0"}
        />
      ))}
      {[-40, -12, 22, 48].map((x, i) => (
        <mesh key={i} position={[x, 6, -90]} rotation={[0, i, 0]}>
          <coneGeometry args={[18, 16 + i * 3, 5]} />
          <meshStandardMaterial color="#e6eef4" flatShading />
        </mesh>
      ))}
      <group rotation={[0, yaw + 0.4, 0]}>
        <Blocky look={PARKA} phase={t * 2} swing={0.08} armsUp={0.22 + 0.08 * Math.sin(t * 3)} headYaw={Math.sin(t * 1.4) * 0.4} />
      </group>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.55, 16]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.15} />
      </mesh>
      {/* Falling snow. */}
      {Array.from({ length: 160 }, (_, i) => {
        const y = (((hash(i + 5) * 10 - t * 1.1) % 10) + 10) % 10;
        return (
          <Block
            key={i}
            size={[0.07, 0.07, 0.07]}
            pos={[-12 + hash(i) * 24 + Math.sin(t + i) * 0.4, y, 6 - hash(i + 3) * 22]}
            color="#ffffff"
          />
        );
      })}
    </>
  );
};

export const ICE: WorldSet = {
  sky: () => "#d6e6f2",
  fog: [30, 120],
  spot: (shot, c) => {
    switch (shot) {
      case "close":
      case "face":
        return { pos: [1.8, 2.3, 3.8], look: [0, 1.4, 0] };
      case "overhead":
        return { pos: [0.5, 11, 3.5], look: [0, 0, 0] };
      case "orbit": {
        const a = 0.35 * c.t + 0.6;
        return { pos: [7 * Math.sin(a), 2.6, 7 * Math.cos(a)], look: [0, 1.3, 0] };
      }
      default:
        return { pos: [7, 3.5, 13], look: [-0.5, 1.4, -2] };
    }
  },
  Body: ({ c }) => <Ice c={c} />,
};

// ---------------- equator: palm trees, low buildings and a wall of dust ----------------

const WALL_SPEED = 22;
const wallFront = (c: Ctx) => -60 + WALL_SPEED * Math.max(0, c.e);

const PALMS = Array.from({ length: 9 }, (_, i) => ({ x: -22 + i * 5.5 + (hash(i + 3) - 0.5) * 2, z: -1 - hash(i + 5) * 5 }));
const HOUSES = Array.from({ length: 7 }, (_, i) => ({
  x: -24 + i * 7.5,
  z: -10 - hash(i + 21) * 6,
  w: 4 + hash(i + 22) * 2,
  h: 3 + hash(i + 23) * 2.5,
  d: 4 + hash(i + 24) * 2,
  color: ["#f2e2c4", "#e8b4a0", "#cfe3d6", "#f5d27a", "#e9d7f0"][i % 5],
}));

// A palm: a curved trunk of six pieces, leaves at the top. bend: how far the wind pushes it (+x).
// gone: seconds since the leaves were torn off (negative = still on).
const Palm: React.FC<{ bend: number; gone: number; sway: number }> = ({ bend, gone, sway }) => {
  const step = -(0.12 + bend + sway) / 6;
  const leaves = (
    <group position={[gone > 0 ? gone * 12 : 0, gone > 0 ? gone * 3 - gone * gone * 2 : 0, 0]} rotation={[0, 0, gone > 0 ? -gone * 6 : 0]}>
      {Array.from({ length: 7 }, (_, k) => (
        <group key={k} rotation={[0, (k * Math.PI * 2) / 7, 0]}>
          <Block size={[2.4, 0.08, 0.5]} pos={[1.1, -0.3, 0]} rot={[0, 0, -0.4 - sway]} color={k % 2 ? "#3f8f45" : "#4fa352"} />
        </group>
      ))}
      <Blob pos={[0.2, -0.2, 0.1]} size={0.22} color="#6b4a2b" />
    </group>
  );
  let node: React.ReactNode = leaves;
  for (let k = 5; k >= 0; k--) {
    node = (
      <group position={[0, k === 0 ? 0 : 1, 0]} rotation={[0, 0, step]}>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.16, 0.2, 1.02, 6]} />
          <meshStandardMaterial color={k % 2 ? "#8a6a48" : "#7a5c3e"} flatShading />
        </mesh>
        {k === 5 ? <group position={[0, 1, 0]}>{node}</group> : node}
      </group>
    );
  }
  return <>{node}</>;
};

const WALL_COLORS = ["#c9a46a", "#b8925a", "#d6b77f", "#bf9b63"];

const Equator: React.FC<{ c: Ctx }> = ({ c }) => {
  const F = wallFront(c);
  const visible = c.e > 0;
  return (
    <>
      <Ground color="#e3c98f" />
      <Ground color="#b9c97a" size={[600, 30]} center={[0, 0, -30]} y={0.01} />
      {HOUSES.map((b, i) => {
        const since = (F - b.x) / WALL_SPEED; // seconds since the dust reached it
        const fly = visible && since > 0 ? since : 0;
        return (
          <group key={i} position={[b.x, 0, b.z]}>
            <Block size={[b.w, b.h, b.d]} pos={[0, b.h / 2, 0]} color={b.color} />
            <Block size={[1, 1.6, 0.05]} pos={[0, 0.8, b.d / 2 + 0.01]} color="#6d4c3d" />
            <Block size={[b.w * 0.7, 0.7, 0.05]} pos={[0, b.h - 1, b.d / 2 + 0.01]} color="#4e7a96" />
            <Block
              size={[b.w + 0.4, 0.35, b.d + 0.4]}
              pos={[fly * 14, b.h + 0.18 + fly * 6 - fly * fly * 3, 0]}
              rot={[fly * 2, 0, -fly * 4]}
              color="#9c6b4e"
            />
          </group>
        );
      })}
      {PALMS.map((p, i) => {
        const since = (F - p.x) / WALL_SPEED;
        const bend = visible ? 1.25 * easeOut((since + 0.25) / 0.5) : 0;
        const sway = 0.06 * Math.sin(c.t * 2 + i);
        return (
          <group key={i} position={[p.x, 0, p.z]}>
            <Palm bend={bend} gone={visible ? since - 0.35 : -1} sway={sway} />
          </group>
        );
      })}
      {/* The wall of dust: rows of big puffs, thick and tall, rolling in from the left. */}
      {visible &&
        Array.from({ length: 12 * 9 * 3 }, (_, id) => {
          const k = id % 12;
          const j = Math.floor(id / 12) % 9;
          const l = Math.floor(id / 108);
          const h = (n: number) => hash(id * 3 + n);
          const x = F - k * 3 - h(1) * 2.5 - l * 1.5 + Math.sin(c.t * 2 + id) * 0.5;
          if (x < -80) return null;
          return (
            <Blob
              key={id}
              pos={[x, 1.5 + l * 3.8 + h(2) * 1.5 + Math.sin(c.t * 3 + id) * 0.3, -36 + j * 4 + h(3) * 2]}
              size={2.4 + h(4) * 2 + l * 0.4}
              rot={[c.t * (1 + h(5)), c.t * 0.7, h(6) * 3]}
              color={WALL_COLORS[id % WALL_COLORS.length]}
            />
          );
        })}
      {/* Grit flying ahead of the wall. */}
      {visible &&
        Array.from({ length: 50 }, (_, i) => {
          const h = (n: number) => hash(i * 5 + n + 40);
          const x = F + 1 + ((h(1) * 10 + c.t * 8) % 10);
          return (
            <Block
              key={i}
              size={[0.25, 0.25, 0.25]}
              pos={[x, 0.3 + h(2) * 9, -30 + h(3) * 40]}
              rot={[c.t * 7, c.t * 5, 0]}
              color="#a7844f"
            />
          );
        })}
    </>
  );
};

export const EQUATOR: WorldSet = {
  // The sky turns dusty once the wall is through.
  sky: (c) => mix("#9fd3f0", "#d2b27c", clamp01((wallFront(c) - 0) / 30)),
  fog: [30, 130],
  spot: (shot) => {
    switch (shot) {
      case "front":
        return { pos: [24, 2.5, 5], look: [-8, 4.5, -5] };
      case "low":
      case "feet":
        return { pos: [30, 1, 10], look: [5, 5, -5] };
      case "close":
      case "face":
        return { pos: [6, 3.5, 7], look: [0.5, 4, -3] };
      case "overhead":
        return { pos: [0, 40, 12], look: [0, 0, -6] };
      default:
        return { pos: [4, 9, 44], look: [0, 4, -5] };
    }
  },
  Body: ({ c }) => <Equator c={c} />,
};

// ---------------- forest: rows of pines toppling the same way ----------------

const TREES = (() => {
  const out: { x: number; z: number; s: number; n: number }[] = [];
  let n = 0;
  for (let gx = -8; gx <= 8; gx++)
    for (let gz = 0; gz < 10; gz++) {
      out.push({ x: gx * 3.6 + (hash(n) - 0.5) * 1.6, z: -3 - gz * 3.6 + (hash(n + 1) - 0.5) * 1.6, s: 0.8 + hash(n + 2) * 0.6, n });
      n++;
    }
  return out;
})();
const TOPPLE_SPEED = 14; // how fast the falling moves across the forest (m/s)

const Pine: React.FC<{ n: number; s: number }> = ({ n, s }) => (
  <group scale={s}>
    <Block size={[0.4, 2, 0.4]} pos={[0, 1, 0]} color="#6b4f3a" />
    <mesh position={[0, 3.2, 0]}>
      <coneGeometry args={[1.7, 2.8, 6]} />
      <meshStandardMaterial color={hash(n + 3) > 0.5 ? "#3e7d47" : "#4a8f4f"} flatShading />
    </mesh>
    <mesh position={[0, 4.9, 0]}>
      <coneGeometry args={[1.2, 2.3, 6]} />
      <meshStandardMaterial color={hash(n + 4) > 0.5 ? "#4a8f4f" : "#57a05a"} flatShading />
    </mesh>
  </group>
);

const Forest: React.FC<{ c: Ctx }> = ({ c }) => {
  const flung = c.kind === "flung";
  return (
    <>
      <Ground color="#6f9a4f" />
      {Array.from({ length: 30 }, (_, i) => (
        <Block key={i} size={[2 + hash(i) * 4, 0.05, 2 + hash(i + 1) * 3]} pos={[-30 + hash(i + 2) * 60, 0.02, -hash(i + 3) * 40]} color="#7a6a48" />
      ))}
      {TREES.map((tr) => {
        const start = c.at + (tr.x + 32) / TOPPLE_SPEED + hash(tr.n + 7) * 0.25;
        const T = 0.8 + hash(tr.n + 8) * 0.3;
        const dt = flung ? c.t - start : -1;
        const sway = 0.03 * Math.sin(c.t * 1.5 + tr.n);
        const ang =
          dt < 0 ? sway : dt < T ? -1.48 * easeIn(dt / T) : -1.48 + 0.06 * Math.sin((dt - T) * 16) * Math.exp(-(dt - T) * 5);
        const landed = dt - T;
        return (
          <React.Fragment key={tr.n}>
            <group position={[tr.x, 0, tr.z]} rotation={[0, 0, ang]}>
              <Pine n={tr.n} s={tr.s} />
            </group>
            {landed > 0 && landed < 1.6 && (
              <Blob
                pos={[tr.x + 3.5 * tr.s, 0.5 + landed * 0.6, tr.z]}
                size={0.6 + landed * 1.6}
                rot={[tr.n, landed, 0]}
                color="#b8a27a"
                opacity={0.65 * (1 - landed / 1.6)}
              />
            )}
          </React.Fragment>
        );
      })}
      {/* Birds scattering. */}
      {flung &&
        c.e > 0 &&
        Array.from({ length: 8 }, (_, i) => {
          const e = c.e;
          const flap = Math.sin(c.frame * 0.9 + i) * 0.7;
          return (
            <group key={i} position={[-14 + hash(i) * 20 + e * (7 + hash(i + 1) * 4), 6 + e * (2 + hash(i + 2) * 2), -6 - hash(i + 3) * 18]}>
              <Block size={[0.5, 0.18, 0.2]} color="#2a2a2a" />
              <Block size={[0.15, 0.05, 0.6]} pos={[0, 0, 0.3]} rot={[flap, 0, 0]} color="#2a2a2a" />
              <Block size={[0.15, 0.05, 0.6]} pos={[0, 0, -0.3]} rot={[-flap, 0, 0]} color="#2a2a2a" />
            </group>
          );
        })}
    </>
  );
};

export const FOREST: WorldSet = {
  sky: () => "#c7dbe8",
  fog: [35, 120],
  spot: (shot) => {
    switch (shot) {
      case "low":
      case "side":
        return { pos: [-21, 1.8, 9], look: [6, 3, -12] };
      case "overhead":
        return { pos: [-2, 36, 2], look: [2, 0, -17] };
      case "close":
      case "face":
        return { pos: [-3, 3, 4], look: [3, 3, -6] };
      case "front":
        return { pos: [27, 3, 6], look: [-6, 3, -12] };
      default:
        return { pos: [-6, 13, 26], look: [2, 1, -14] };
    }
  },
  Body: ({ c }) => <Forest c={c} />,
};

// ---------------- ocean: a giant wave sweeping over a seaside town ----------------

const SHORE = 12;
const WAVE_SPEED = 9;
const waveX = (c: Ctx) => SHORE + WAVE_SPEED * c.e; // the wave's front; reaches the beach at "at"

const TOWN = (() => {
  const out: { x: number; z: number; w: number; h: number; d: number; n: number }[] = [];
  let n = 0;
  for (let gx = 0; gx < 5; gx++)
    for (let gz = 0; gz < 5; gz++) {
      out.push({ x: 19 + gx * 7, z: -24 + gz * 8, w: 4 + hash(n) * 1.5, h: 4 + hash(n + 1) * 9, d: 4 + hash(n + 2) * 1.5, n });
      n++;
    }
  return out;
})();
const TOWN_COLORS = ["#e9e4d8", "#cfd9e3", "#efe0c9", "#dfe8dc", "#f1d9d3", "#d7d2e8"];

const useWave = () =>
  useMemo(() => {
    const s = new Shape();
    // The wave's side view, front at x = 0, moving toward +x: a long back slope, a tall curling crest.
    const pts: [number, number][] = [[-34, 0], [-14, 6], [-6, 10.5], [0, 11.5], [2.6, 10.4], [3.0, 8.8], [1.6, 8.2], [0.8, 5], [1.8, 0]];
    s.moveTo(...pts[0]);
    pts.slice(1).forEach((p) => s.lineTo(...p));
    s.closePath();
    // From z = -90 to 30, so cameras in front (z > 30) see its curl side-on.
    const g = new ExtrudeGeometry(s, { depth: 120, bevelEnabled: false });
    g.translate(0, 0, -90);
    return g;
  }, []);

const Ocean: React.FC<{ c: Ctx }> = ({ c }) => {
  const wave = useWave();
  const W = waveX(c);
  return (
    <>
      <Water frame={c.frame} size={[300, 300]} pos={[SHORE - 150, 0, -40]} color="#2f74a8" amp={0.25} />
      <Block size={[12, 0.6, 300]} pos={[SHORE + 6, 0.05, -40]} color="#e6d29a" />
      <Block size={[200, 0.6, 300]} pos={[SHORE + 112, 0.1, -40]} color="#9db88a" />
      {TOWN.map((b) => {
        const since = (W - (b.x - b.w / 2)) / WAVE_SPEED;
        const hit = c.kind === "flung" && since > 0 ? easeOut(since / 1.3) : 0;
        const topple = hash(b.n + 5) > 0.55 ? 1.35 : 0.4 + hash(b.n + 6) * 0.3;
        return (
          <group key={b.n} position={[b.x + hit * 4, 0.4 - hit * 1.4, b.z]} rotation={[0, 0, -hit * topple]}>
            <group position={[0, b.h / 2, 0]}>
              <Block size={[b.w, b.h, b.d]} color={TOWN_COLORS[b.n % TOWN_COLORS.length]} />
              {Array.from({ length: Math.floor(b.h / 2.2) }, (_, k) => (
                <Block key={k} size={[b.w + 0.04, 0.6, b.d + 0.04]} pos={[0, -b.h / 2 + 1.5 + k * 2.2, 0]} color="#5d7f99" />
              ))}
            </group>
          </group>
        );
      })}
      {/* The wave and its white crest. */}
      <mesh geometry={wave} position={[W, 0, 0]}>
        <meshStandardMaterial color="#3d93c4" flatShading roughness={0.5} />
      </mesh>
      {Array.from({ length: 30 }, (_, i) => (
        <Blob
          key={i}
          pos={[W + 1.4 + Math.sin(c.t * 4 + i) * 0.3, 10.6 + Math.sin(c.t * 5 + i * 2) * 0.3, -88 + i * 4]}
          size={[1.6, 0.8, 1.8]}
          rot={[i, c.t * 2, 0]}
          color="#f2f7fa"
        />
      ))}
      {/* Spray thrown ahead of the crest. */}
      {Array.from({ length: 60 }, (_, i) => {
        const h = (n: number) => hash(i * 4 + n + 70);
        const a = (c.t * 1.2 + h(1)) % 1;
        return (
          <Blob
            key={`s${i}`}
            pos={[W + 2 + a * 6, 10 + a * 3 - a * a * 6, -60 + h(2) * 88]}
            size={0.25 + h(3) * 0.35}
            color="#ffffff"
            opacity={0.85 * (1 - a)}
          />
        );
      })}
      {/* The flood behind the wave, over the land. */}
      {W > SHORE + 4 && (
        <Block size={[W - SHORE - 2, 3.4, 120]} pos={[SHORE + (W - SHORE - 2) / 2, 1.7, -30]} color="#3a80b0" />
      )}
    </>
  );
};

export const OCEAN: WorldSet = {
  sky: () => "#a9bccb",
  fog: [40, 160],
  spot: (shot, c) => {
    const W = waveX(c);
    switch (shot) {
      case "side":
      case "chase":
        return { pos: [W - 8, 15, 42], look: [W + 4, 5, -4] };
      case "low":
      case "front":
        return { pos: [64, 17, 30], look: [30, 6, -4] };
      case "overhead":
        return { pos: [22, 48, 22], look: [18, 0, -4] };
      default:
        return { pos: [2, 13, 58], look: [2, 5, -6] };
    }
  },
  Body: ({ c }) => <Ocean c={c} />,
};

// ---------------- city towers: cracking and splitting apart ----------------

const TOWER_LIST = [
  { x: -12, z: -14, w: 6, h: 40, color: "#b9c4cf" },
  { x: -3, z: -6, w: 5, h: 28, color: "#d8cfc0" },
  { x: 6, z: -17, w: 7, h: 46, color: "#a9b8c6" },
  { x: 13, z: -5, w: 5.5, h: 32, color: "#cfd6dc" },
  { x: -9, z: -30, w: 6.5, h: 36, color: "#c3bdb4" },
  { x: 18, z: -27, w: 6, h: 42, color: "#b6c2b9" },
];
const SEG = 4;

const Towers: React.FC<{ c: Ctx }> = ({ c }) => {
  const flung = c.kind === "flung";
  return (
    <>
      <Ground color="#9aa0a6" />
      {[-8, 2, 10].map((z) => (
        <Block key={z} size={[300, 0.03, 4]} pos={[0, 0.01, z + 0.5]} color="#5d6168" />
      ))}
      {TOWER_LIST.map((tw, ti) => {
        const n = Math.round(tw.h / SEG);
        const cuts = [Math.round(n * 0.38), Math.round(n * 0.7)];
        const dt = flung ? c.e - hash(ti + 3) * 0.6 : -1;
        const k = dt > 0 ? easeOut(dt / 1.4) : 0;
        // Three chunks: the bottom stays, the middle shifts a little, the top slides off and falls.
        const chunks = [
          { from: 0, to: cuts[0], dx: 0, dy: 0, tilt: 0 },
          { from: cuts[0], to: cuts[1], dx: 2.2 * k, dy: 0.7 * k, tilt: -0.1 * k },
          {
            from: cuts[1],
            to: n,
            dx: 5.5 * k + (dt > 1.2 ? 6 * (dt - 1.2) : 0),
            dy: 1.4 * k - (dt > 1.2 ? Math.min(4.9 * (dt - 1.2) ** 2, cuts[1] * SEG * 0.8) : 0),
            tilt: -0.3 * k - (dt > 1.2 ? Math.min(0.9, (dt - 1.2) * 0.8) : 0),
          },
        ];
        return (
          <group key={ti} position={[tw.x, 0, tw.z]}>
            {chunks.map((ch, ci) => (
              <group key={ci} position={[ch.dx, ch.from * SEG + ch.dy, 0]} rotation={[0, ci * 0.04 * k, ch.tilt]}>
                {Array.from({ length: ch.to - ch.from }, (_, s) => (
                  <group key={s} position={[0, s * SEG + SEG / 2, 0]}>
                    <Block size={[tw.w, SEG - 0.04, tw.w]} color={tw.color} />
                    {[-0.9, 0.9].map((y) => (
                      <Block key={y} size={[tw.w + 0.06, 0.7, tw.w + 0.06]} pos={[0, y, 0]} color="#56718a" />
                    ))}
                  </group>
                ))}
              </group>
            ))}
            {/* Broken bits falling from the cracks, and dust at the foot. */}
            {dt > 0 &&
              Array.from({ length: 14 }, (_, i) => {
                const h = (m: number) => hash(ti * 50 + i * 3 + m);
                const y0 = cuts[i % 2] * SEG;
                const y = y0 + (1 + h(1) * 2) * dt - 4.9 * dt * dt;
                if (y < 0) return null;
                return (
                  <Block
                    key={i}
                    size={[0.4 + h(2) * 0.8, 0.4 + h(3) * 0.6, 0.4 + h(4) * 0.8]}
                    pos={[(h(5) - 0.3) * tw.w + dt * (3 + h(6) * 4), y, (h(7) - 0.5) * tw.w]}
                    rot={[dt * 4, dt * 3, dt * 5]}
                    color={i % 3 ? tw.color : "#56718a"}
                  />
                );
              })}
            {dt > 0.3 &&
              Array.from({ length: 8 }, (_, i) => {
                const age = dt - 0.3;
                return (
                  <Blob
                    key={`d${i}`}
                    pos={[(hash(ti + i) - 0.5) * tw.w * 2 + age * 2, 1 + age * 1.2, (hash(ti + i + 9) - 0.5) * tw.w * 2]}
                    size={1 + age * 2.2}
                    rot={[i, age, 0]}
                    color="#c9c1b3"
                    opacity={Math.max(0, 0.7 - age * 0.2)}
                  />
                );
              })}
          </group>
        );
      })}
    </>
  );
};

export const TOWERS: WorldSet = {
  sky: () => "#c5d3df",
  fog: [60, 200],
  spot: (shot) => {
    switch (shot) {
      case "low":
      case "feet":
        return { pos: [7, 1.5, 17], look: [0, 22, -14], fov: 55 };
      case "close":
      case "face":
        return { pos: [22, 34, 8], look: [6, 30, -15] };
      case "overhead":
        return { pos: [0, 75, 22], look: [2, 0, -14] };
      default:
        return { pos: [4, 20, 62], look: [2, 17, -14] };
    }
  },
  Body: ({ c }) => <Towers c={c} />,
};

// ---------------- bridge: a suspension bridge snapping in the middle ----------------

const DECK_Y = 10;
const TOWER_X = 20;
const TOP_Y = 33;

// Points along a sagging cable from a to b, lowest at `low` metres below the straight line's middle.
const sag = (a: [number, number], b: [number, number], low: number, n = 14): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - low * 4 * u * (1 - u)];
  });

const Cable: React.FC<{ pts: [number, number][]; z: number }> = ({ pts, z }) => (
  <>
    {pts.slice(1).map((p, i) => (
      <Rod key={i} a={pts[i]} b={p} z={z} w={0.35} color="#d0d4d8" />
    ))}
  </>
);

const DeckPiece: React.FC<{ len: number }> = ({ len }) => (
  <group>
    <Block size={[len, 0.9, 7]} color="#8f949a" />
    <Block size={[len, 0.05, 6]} pos={[0, 0.47, 0]} color="#4f545a" />
    {[-3.4, 3.4].map((z) => (
      <Block key={z} size={[len, 0.6, 0.2]} pos={[0, 0.75, z]} color="#c0392b" />
    ))}
  </group>
);

const BridgeTower: React.FC<{ x: number }> = ({ x }) => (
  <group position={[x, 0, 0]}>
    {[-3.6, 3.6].map((z) => (
      <Block key={z} size={[1.8, TOP_Y + 1, 1.8]} pos={[0, (TOP_Y + 1) / 2, z]} color="#5a6b7d" />
    ))}
    {[16, 27, TOP_Y].map((y) => (
      <Block key={y} size={[1.4, 1.4, 7.2]} pos={[0, y, 0]} color="#5a6b7d" />
    ))}
    <Block size={[4, 2, 10]} pos={[0, 0.5, 0]} color="#7d7a73" />
  </group>
);

const Bridge: React.FC<{ c: Ctx }> = ({ c }) => {
  const snapped = c.kind === "flung" && c.e > 0;
  const dt = snapped ? c.e : 0;
  // How far each half has dropped: speeds up like a falling hinge, settles with the tip under water.
  const phi = snapped ? -0.62 * easeIn(dt / 1.4) : 0;
  const tipL: [number, number] = [-TOWER_X + 20 * Math.cos(phi), DECK_Y + 20 * Math.sin(phi)];
  const tipR: [number, number] = [TOWER_X - 20 * Math.cos(phi), tipL[1]];
  const splash = snapped && tipL[1] < 1.5 ? dt - 1.15 : -1;
  const cars = [
    { local: 7, side: -1, n: 0, z: -1.5 },
    { local: 13, side: -1, n: 1, z: 1.5 },
    { local: 10, side: 1, n: 2, z: -1.5 },
  ];
  return (
    <>
      <Water frame={c.frame} size={[400, 400]} pos={[0, 0, -60]} color="#3d7fb0" amp={0.3} />
      {[-1, 1].map((s) => (
        <Block key={s} size={[60, 14, 200]} pos={[s * 95, 4, -40]} color="#6f9a4f" />
      ))}
      {[-1, 1].map((s) => (
        <BridgeTower key={s} x={s * TOWER_X} />
      ))}
      {/* Side spans, from the shore to each tower: they stay up. */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 45, DECK_Y, 0]}>
          <DeckPiece len={50} />
        </group>
      ))}
      {/* The two halves of the main span, hinged at the towers. */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * TOWER_X, DECK_Y, 0]} rotation={[0, 0, s * -phi]}>
          <group position={[-s * 10, 0, 0]}>
            <DeckPiece len={20} />
          </group>
          {cars
            .filter((car) => car.side === s)
            .map((car) => {
              // Cars roll toward the gap once it breaks, then drop off the end.
              const x = car.local + (snapped ? 2 * dt + 4 * dt * dt : 2 * c.t);
              const off = Math.max(0, x - 21);
              return (
                <group key={car.n} position={[-s * Math.min(x, 21), 0.45 - 4.9 * (off / 6) ** 2 * 6, car.z]} rotation={[0, s > 0 ? Math.PI : 0, -off * 0.3]}>
                  <Car n={car.n + 3} />
                </group>
              );
            })}
        </group>
      ))}
      {/* Main cables: one sag across the middle before; two loose halves after. */}
      {[-3.6, 3.6].map((z) => (
        <React.Fragment key={z}>
          <Cable pts={sag([-64, DECK_Y + 0.5], [-TOWER_X, TOP_Y], 3)} z={z} />
          <Cable pts={sag([TOWER_X, TOP_Y], [64, DECK_Y + 0.5], 3)} z={z} />
          {snapped ? (
            <>
              <Cable pts={sag([-TOWER_X, TOP_Y], tipL, 2)} z={z} />
              <Cable pts={sag([TOWER_X, TOP_Y], tipR, 2)} z={z} />
            </>
          ) : (
            <Cable pts={sag([-TOWER_X, TOP_Y], [TOWER_X, TOP_Y], 21.5, 20)} z={z} />
          )}
          {/* Hangers on the main span: they snap and fall when it breaks. */}
          {Array.from({ length: 11 }, (_, i) => {
            const x = -15 + i * 3;
            const top = TOP_Y - 21.5 * 4 * ((x + TOWER_X) / 40) * (1 - (x + TOWER_X) / 40);
            const fall = snapped ? 4.9 * dt * dt + 3 * dt : 0;
            if (DECK_Y + 0.5 - fall + (top - DECK_Y) < 0) return null;
            return (
              <Block
                key={i}
                size={[0.12, top - DECK_Y, 0.12]}
                pos={[x + (snapped ? Math.sign(x) * dt * 2 : 0), (top + DECK_Y) / 2 - fall, z]}
                rot={[0, 0, snapped ? Math.sign(x || 1) * dt * 1.2 : 0]}
                color="#d0d4d8"
              />
            );
          })}
        </React.Fragment>
      ))}
      {/* Splash where the broken ends hit the water. */}
      {splash > 0 &&
        Array.from({ length: 30 }, (_, i) => {
          const h = (n: number) => hash(i * 3 + n + 400);
          const a = splash * (0.8 + h(1) * 0.6);
          const y = (5 + h(2) * 7) * a - 4.9 * a * a;
          if (y < 0) return null;
          return (
            <Blob
              key={i}
              pos={[(i % 2 ? 1 : -1) * (2 + h(3) * 3) + (h(4) - 0.5) * 4 * a, y, (h(5) - 0.5) * 9]}
              size={0.4 + h(6) * 0.8}
              color="#ffffff"
              opacity={0.9}
            />
          );
        })}
    </>
  );
};

export const BRIDGE: WorldSet = {
  sky: () => "#bcd3e3",
  fog: [60, 220],
  spot: (shot) => {
    switch (shot) {
      case "close":
      case "face":
        return { pos: [9, 15, 20], look: [0, 8, 0] };
      case "low":
      case "feet":
        return { pos: [16, 1.8, 36], look: [0, 13, 0], fov: 50 };
      case "overhead":
        return { pos: [0, 75, 34], look: [0, 6, 0] };
      case "front":
        return { pos: [-52, 15, 3], look: [0, 10, 0] };
      default:
        return { pos: [-36, 20, 56], look: [4, 13, -2] };
    }
  },
  Body: ({ c }) => <Bridge c={c} />,
};
