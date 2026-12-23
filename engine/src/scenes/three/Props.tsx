import React from "react";
import { Blocky, DEFAULT_LOOK, type BlockyLook } from "./Blocky";

// Things that share the street with the runner. All positions are in metres, relative to the runner
// (runner at x = 0, running toward +x).

const Mat: React.FC<{ color: string; opacity?: number }> = ({ color, opacity = 1 }) => (
  <meshStandardMaterial
    color={color}
    flatShading
    roughness={0.85}
    transparent={opacity < 1}
    opacity={opacity}
  />
);

const rand = (n: number) => {
  const s = Math.sin(n * 91.7 + 13.3) * 43758.5453;
  return s - Math.floor(s);
};

// ---------- bus ----------

// A city bus in the near lane. wheelTurn: how far the wheels have rolled (radians).
export const Bus: React.FC<{ x: number; wheelTurn: number }> = ({ x, wheelTurn }) => (
  <group position={[x, 0, -3.6]}>
    <mesh position={[0, 1.75, 0]}>
      <boxGeometry args={[11, 2.9, 2.6]} />
      <Mat color="#f3f1ea" />
    </mesh>
    <mesh position={[0, 0.75, 1.31]}>
      <boxGeometry args={[11, 0.35, 0.02]} />
      <Mat color="#2bb3a3" />
    </mesh>
    {/* Side windows. */}
    <mesh position={[-0.6, 2.3, 1.31]}>
      <boxGeometry args={[8.6, 1.0, 0.02]} />
      <Mat color="#3d5468" />
    </mesh>
    {/* Windscreen and driver. */}
    <mesh position={[5.51, 2.1, 0]}>
      <boxGeometry args={[0.02, 1.5, 2.3]} />
      <Mat color="#3d5468" />
    </mesh>
    <mesh position={[4.6, 2.35, 0.6]}>
      <boxGeometry args={[0.4, 0.42, 0.4]} />
      <Mat color="#b98463" />
    </mesh>
    {[-3.6, 3.4].map((wx) =>
      [-1, 1].map((side) => (
        <mesh key={`${wx}${side}`} position={[wx, 0.5, side * 1.25]} rotation={[Math.PI / 2, 0, -wheelTurn]}>
          <cylinderGeometry args={[0.5, 0.5, 0.35, 10]} />
          <Mat color="#222428" />
        </mesh>
      )),
    )}
  </group>
);

// ---------- bystanders ----------

const PEOPLE_LOOKS: BlockyLook[] = [
  { ...DEFAULT_LOOK, shirt: "#e0a43a", pants: "#3c4b63", skin: "#e2b48f", hair: "#6b4a2b" },
  { ...DEFAULT_LOOK, shirt: "#c7584f", pants: "#2b2f36", skin: "#8d5a3c", hair: "#1c1410" },
  { ...DEFAULT_LOOK, shirt: "#7a6fd0", pants: "#4a4a4a", skin: "#f0c9a5", hair: "#d8b46a" },
  { ...DEFAULT_LOOK, shirt: "#4d8fd6", pants: "#2e3440", skin: "#b07a55", hair: "#2a1d15" },
];

export type Reaction = "stare" | "cheer" | "fall";

// A person on the sidewalk behind the runner's path, facing the street.
// x: where they are relative to the runner right now. speedMs: runner speed, used to time the fall.
export const Bystander: React.FC<{ x: number; n: number; reaction: Reaction; frame: number; speedMs: number }> = ({
  x,
  n,
  reaction,
  frame,
  speedMs,
}) => {
  const look = PEOPLE_LOOKS[n % PEOPLE_LOOKS.length];
  // Heads follow the runner. They face +z, so turning toward +x (where he is coming from or going) is +yaw.
  const headYaw = Math.max(-1.2, Math.min(1.2, Math.atan2(x, 2.5)));
  // Falling: starts once the runner has gone past, takes about 0.4 s, tips them the way he went.
  const fall = reaction === "fall" && x < 0 ? Math.min(1, -x / Math.max(speedMs * 0.4, 1)) : 0;
  const cheer = reaction === "cheer" ? 0.8 + Math.sin(frame * 0.5 + n) * 0.2 : 0;
  const hop = reaction === "cheer" ? Math.abs(Math.sin(frame * 0.35 + n)) * 0.15 : 0;
  return (
    <group position={[x, hop, -1.0 - (n % 2) * 0.5]} rotation={[0, 0, -fall * 1.45]}>
      <Blocky look={look} phase={0} swing={0} armsUp={cheer || fall * 0.7} headYaw={fall ? 0 : headYaw} />
    </group>
  );
};

// ---------- particles ----------

// Puffs that leave a point near the runner's feet and drift backward while growing and fading.
// Deterministic: puff k is born on frame k * every, so the same frame always looks the same.
export const Puffs: React.FC<{
  frame: number;
  fps: number;
  startFrame: number;
  every: number;
  life: number; // seconds
  drift: number; // metres per second, backward
  rise: number; // metres per second, upward
  size: [number, number]; // start and end size
  color: string;
  opacity: number;
  spread: number; // sideways scatter (m)
  y: number;
}> = ({ frame, fps, startFrame, every, life, drift, rise, size, color, opacity, spread, y }) => {
  const lifeFrames = life * fps;
  const first = Math.max(Math.ceil((frame - lifeFrames) / every), Math.ceil(startFrame / every));
  const last = Math.floor(frame / every);
  const puffs = [];
  for (let k = first; k <= last; k++) {
    const age = (frame - k * every) / fps;
    if (age < 0 || age > life) continue;
    const p = age / life;
    const s = size[0] + (size[1] - size[0]) * p;
    puffs.push(
      <mesh
        key={k}
        position={[-0.2 - age * drift, y + age * rise + rand(k) * 0.1, (rand(k + 3) - 0.5) * spread]}
        scale={s}
        rotation={[rand(k + 5) * 3, rand(k + 7) * 3, 0]}
      >
        <icosahedronGeometry args={[1, 0]} />
        <Mat color={color} opacity={opacity * (1 - p)} />
      </mesh>,
    );
  }
  return <>{puffs}</>;
};

// Pieces of shirt flying off and tumbling behind the runner, starting at ripFrame.
export const ShirtBits: React.FC<{ frame: number; fps: number; ripFrame: number; color: string }> = ({
  frame,
  fps,
  ripFrame,
  color,
}) => {
  const age = (frame - ripFrame) / fps;
  if (age < 0 || age > 1.6) return null;
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => {
        const vx = -(4 + rand(i) * 7);
        const vy = 2 + rand(i + 11) * 3;
        const vz = (rand(i + 23) - 0.5) * 4;
        return (
          <mesh
            key={i}
            position={[vx * age, 1.25 + vy * age - 4.9 * age * age * 0.5, vz * age]}
            rotation={[age * (5 + i), age * (3 + i), age * 4]}
          >
            <boxGeometry args={[0.22 + rand(i + 2) * 0.15, 0.03, 0.18 + rand(i + 4) * 0.12]} />
            <Mat color={color} />
          </mesh>
        );
      })}
    </>
  );
};
