import React, { useLayoutEffect, useMemo } from "react";
import { PlaneGeometry } from "three";

// Small shared pieces for the 3D sets: materials, boxes, cars, water and maths helpers.
// Everything is worked out from the frame number, so the same frame always looks the same.

export type V3 = [number, number, number];

export const Mat: React.FC<{ color: string; opacity?: number }> = ({ color, opacity = 1 }) => (
  <meshStandardMaterial
    color={color}
    flatShading
    roughness={0.9}
    transparent={opacity < 1}
    opacity={opacity}
    depthWrite={opacity >= 1}
  />
);

// A coloured box at a spot, optionally turned.
export const Block: React.FC<{ size: V3; pos?: V3; rot?: V3; color: string; opacity?: number }> = ({
  size,
  pos = [0, 0, 0],
  rot = [0, 0, 0],
  color,
  opacity,
}) => (
  <mesh position={pos} rotation={rot}>
    <boxGeometry args={size} />
    <Mat color={color} opacity={opacity} />
  </mesh>
);

// A soft low-poly blob: dust, spray, snow, cloud.
export const Blob: React.FC<{ pos: V3; size: number | V3; color: string; opacity?: number; rot?: V3 }> = ({
  pos,
  size,
  color,
  opacity = 1,
  rot = [0, 0, 0],
}) => (
  <mesh position={pos} scale={size} rotation={rot}>
    <icosahedronGeometry args={[1, 0]} />
    <Mat color={color} opacity={opacity} />
  </mesh>
);

// A random-looking but fixed number from 0 to 1 for each n.
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
export const easeIn = (x: number) => clamp01(x) * clamp01(x);

// Height of something thrown up at vy (m/s) that falls back and bounces, keeping `keep` of its speed.
export const bounceY = (dt: number, vy: number, g: number, keep = 0.4) => {
  let v = vy;
  let tt = dt;
  for (let i = 0; i < 6; i++) {
    const T = (2 * v) / g;
    if (tt < T) return v * tt - (g * tt * tt) / 2;
    tt -= T;
    v *= keep;
  }
  return 0;
};

// Mixes two #rrggbb colours: k = 0 gives a, 1 gives b.
export const mix = (a: string, b: string, k: number) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * clamp01(k)));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
};

const CAR_COLORS = ["#d9483b", "#3f7fd1", "#f2c14e", "#f1f1ee", "#4caf7a", "#7d5bc4"];

// A small car facing +x, wheels on the ground at y = 0.
export const Car: React.FC<{ n: number }> = ({ n }) => {
  const color = CAR_COLORS[n % CAR_COLORS.length];
  return (
    <group>
      <Block size={[3.8, 0.85, 1.7]} pos={[0, 0.75, 0]} color={color} />
      <Block size={[2.0, 0.7, 1.5]} pos={[-0.25, 1.5, 0]} color={color} />
      <Block size={[2.05, 0.45, 1.55]} pos={[-0.25, 1.52, 0]} color="#34495e" />
      {[-1.25, 1.25].map((x) =>
        [-0.82, 0.82].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.36, z]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.36, 0.36, 0.3, 8]} />
            <Mat color="#222428" />
          </mesh>
        )),
      )}
    </group>
  );
};

// Low-poly water that rolls gently. The surface is moved every frame from the frame number.
export const Water: React.FC<{ frame: number; size: [number, number]; pos: V3; color: string; amp?: number }> = ({
  frame,
  size,
  pos,
  color,
  amp = 0.25,
}) => {
  const geo = useMemo(() => {
    const g = new PlaneGeometry(size[0], size[1], 48, 48);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [size]);
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array as Float32Array), [geo]);
  useLayoutEffect(() => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3];
      const z = base[i * 3 + 2];
      const y =
        amp *
        (Math.sin(x * 0.35 + frame * 0.08) + Math.cos(z * 0.4 - frame * 0.06) + 0.5 * Math.sin((x + z) * 0.9 + frame * 0.11));
      p.setY(i, y);
    }
    p.needsUpdate = true;
  }, [geo, base, frame, amp]);
  return (
    <mesh geometry={geo} position={pos}>
      <meshStandardMaterial color={color} flatShading roughness={0.4} metalness={0.1} />
    </mesh>
  );
};

// A flat ground plane.
export const Ground: React.FC<{ color: string; y?: number; size?: [number, number]; center?: V3 }> = ({
  color,
  y = 0,
  size = [600, 400],
  center = [0, 0, -40],
}) => (
  <mesh position={[center[0], y, center[2]]} rotation={[-Math.PI / 2, 0, 0]}>
    <planeGeometry args={size} />
    <Mat color={color} />
  </mesh>
);

// A thin box from point a to point b (in the x-y plane at depth z): cables, ropes.
export const Rod: React.FC<{ a: [number, number]; b: [number, number]; z: number; w?: number; color: string }> = ({
  a,
  b,
  z,
  w = 0.25,
  color,
}) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  return (
    <Block
      size={[Math.hypot(dx, dy) + 0.05, w, w]}
      pos={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z]}
      rot={[0, 0, Math.atan2(dy, dx)]}
      color={color}
    />
  );
};
