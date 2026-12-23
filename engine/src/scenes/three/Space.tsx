import React, { useMemo } from "react";
import { BackSide, BufferAttribute, BufferGeometry, Color, Euler, IcosahedronGeometry, Quaternion, Vector3 } from "three";
import { hash, type V3 } from "./kit";
import { realGlobe } from "./detail/globe";
import type { Ctx, WorldSet } from "./World3D";

// The Earth turning in space: a low-poly globe with flat land and sea faces, clouds, stars.
// Earth radius 5, centred at the origin, tilted 23°. The sun lights it from the front-right
// (or from the side for "none": half day, half night).

const R = 5;
const TILT = 0.41;
const SPIN = 0.9; // radians per second on screen

const landNoise = (x: number, y: number, z: number) =>
  Math.sin(3.1 * x + 1.3) * Math.cos(2.7 * y - 0.4) +
  Math.sin(2.3 * z + 2.1) * Math.cos(3.3 * x + 0.7) +
  0.5 * Math.sin(5.1 * y + 4.4 * z);

// The globe: each triangle coloured sea, land, desert or ice. Also returns the land face centres,
// for city lights on the night side.
const useGlobe = () =>
  useMemo(() => {
    const g = new IcosahedronGeometry(R, 4);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    const c = new Color();
    const land: Vector3[] = [];
    for (let i = 0; i < p.count; i += 3) {
      const v = new Vector3(
        p.getX(i) + p.getX(i + 1) + p.getX(i + 2),
        p.getY(i) + p.getY(i + 1) + p.getY(i + 2),
        p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2),
      ).normalize();
      const r = hash(i);
      const isLand = landNoise(v.x, v.y, v.z) > 0.35;
      if (Math.abs(v.y) > 0.86) c.set(r > 0.5 ? "#f4f8fb" : "#dfeaf2");
      else if (isLand) c.set(Math.abs(v.y) < 0.35 && r > 0.6 ? "#d9c27c" : r > 0.5 ? "#5aa04a" : "#6fb253");
      else c.set(r > 0.5 ? "#2f6fb3" : "#3577bd");
      if (isLand && Math.abs(v.y) < 0.8 && r > 0.55) land.push(v.clone().multiplyScalar(R * 1.01));
      for (let k = 0; k < 3; k++) {
        col[(i + k) * 3] = c.r;
        col[(i + k) * 3 + 1] = c.g;
        col[(i + k) * 3 + 2] = c.b;
      }
    }
    g.setAttribute("color", new BufferAttribute(col, 3));
    return { geo: g, land };
  }, []);

const Stars: React.FC = () => {
  const geo = useMemo(() => {
    const pts = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      const u = hash(i * 3 + 1) * 2 - 1;
      const a = hash(i * 3 + 2) * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const r = 140 + hash(i * 3 + 3) * 40;
      pts.set([r * s * Math.cos(a), r * u, r * s * Math.sin(a)], i * 3);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(pts, 3));
    return g;
  }, []);
  return (
    <points geometry={geo}>
      <pointsMaterial color="#ffffff" size={0.9} sizeAttenuation />
    </points>
  );
};

// Flattened cloud puffs sitting just above the surface.
// count 22: the old look (big single puffs). Above that: small puffs gathered into cloud banks.
const useClouds = (count = 22) =>
  useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const banks = count > 22;
        const b = banks ? Math.floor(i / 5) : i;
        const lat = (hash(b + 50) - 0.5) * 2.2 + (banks ? (hash(i + 7) - 0.5) * 0.22 : 0);
        const lon = hash(b + 80) * Math.PI * 2 + (banks ? (hash(i + 11) - 0.5) * 0.3 : 0);
        const n = new Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
        const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), n);
        const e = new Euler().setFromQuaternion(q);
        const s = count > 22 ? 0.22 + hash(i + 9) * 0.3 : 0.5 + hash(i + 9) * 0.6;
        return {
          pos: n.clone().multiplyScalar(R * 1.07).toArray() as V3,
          rot: [e.x, e.y, e.z] as V3,
          scale: [s * 1.4, 0.12, s] as V3,
        };
      }),
    [count],
  );

// How far the Earth (and the clouds) have turned at this moment.
const angles = (c: Ctx) => {
  const { t, e, at, kind } = c;
  if (kind === "stop") {
    if (e < 0) return { earth: SPIN * t, clouds: SPIN * t };
    // Stops dead with a small wobble; the air keeps going for a while.
    const wobble = 0.08 * Math.sin(e * 22) * Math.exp(-e * 5);
    return { earth: SPIN * at + wobble, clouds: SPIN * at + SPIN * (1 - Math.exp(-e * 0.8)) / 0.8 };
  }
  if (kind === "restart") {
    if (e < 0) return { earth: 0, clouds: 0 };
    const a = SPIN * (e - (1 - Math.exp(-2 * e)) / 2);
    return { earth: a, clouds: a * 0.9 };
  }
  if (kind === "none") return { earth: 0.12 * t, clouds: 0.15 * t };
  return { earth: SPIN * t, clouds: SPIN * t };
};

// real: the "globe" set, with the hand-typed continents; its spin starts with Africa and Europe facing us.
const FACE_EUROPE = -1.83;
const Earth: React.FC<{ c: Ctx; real?: boolean }> = ({ c, real }) => {
  const plain = useGlobe();
  // Only the real globe paints its maps (and only once); the old space set never needs them.
  const painted = real ? realGlobe() : null;
  const { geo, land } = painted ?? plain;
  const clouds = useClouds(22);
  const turned = angles(c);
  const earth = turned.earth + (real ? FACE_EUROPE : 0);
  const cloudAng = turned.clouds + (real ? FACE_EUROPE : 0);
  const sun = c.kind === "none" ? new Vector3(1, 0, 0.05).normalize() : new Vector3(0.6, 0.25, 0.75).normalize();
  // City lights: only the land points that are on the night side right now.
  const lights = land.filter((p) => {
    const w = p.clone().applyAxisAngle(new Vector3(0, 1, 0), earth).applyAxisAngle(new Vector3(0, 0, 1), TILT);
    return w.normalize().dot(sun) < -0.08;
  });
  const glow = c.kind === "restart" && c.e >= 0 ? c.e : -1;
  return (
    <>
      <ambientLight intensity={0.16} />
      <directionalLight position={sun.clone().multiplyScalar(40).toArray()} intensity={2.8} />
      <Stars />
      <group rotation={[0, 0, TILT]}>
        <group rotation={[0, earth, 0]}>
          {real ? (
            <mesh geometry={geo}>
              <meshStandardMaterial map={painted!.map} roughness={0.85} metalness={0} />
            </mesh>
          ) : (
            <mesh geometry={geo}>
              <meshStandardMaterial vertexColors flatShading roughness={1} />
            </mesh>
          )}
          {lights.map((p, i) => (
            <mesh key={i} position={p.toArray()}>
              <boxGeometry args={real ? [0.055, 0.055, 0.055] : [0.09, 0.09, 0.09]} />
              <meshBasicMaterial color="#ffd36b" />
            </mesh>
          ))}
        </group>
        <group rotation={[0, cloudAng, 0]}>
          {real && (
            <mesh scale={1.018}>
              <sphereGeometry args={[R, 128, 64]} />
              <meshStandardMaterial map={painted!.clouds} transparent depthWrite={false} roughness={1} />
            </mesh>
          )}
          {!real && clouds.map((cl, i) => (
            <mesh key={i} position={cl.pos} rotation={cl.rot} scale={cl.scale}>
              <icosahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color="#ffffff" flatShading transparent opacity={0.9} />
            </mesh>
          ))}
        </group>
        {glow >= 0 &&
          [0, 0.7].map((d) => {
            const g = glow - d;
            if (g < 0) return null;
            return (
              <mesh key={d} rotation={[Math.PI / 2, 0, 0]} scale={1 + g * 0.9}>
                <torusGeometry args={[R * 1.1, 0.09, 6, 64]} />
                <meshBasicMaterial color="#bfe3ff" transparent opacity={Math.max(0, 0.95 - g * 0.4)} />
              </mesh>
            );
          })}
      </group>
      {/* Thin blue air around the planet; brighter while it spins up again. */}
      <mesh scale={1.09}>
        <sphereGeometry args={[R, 32, 16]} />
        <meshBasicMaterial
          color="#7fb8ff"
          transparent
          opacity={0.16 + (glow >= 0 ? 0.4 * Math.exp(-glow * 1.2) : 0)}
          side={BackSide}
          depthWrite={false}
        />
      </mesh>
    </>
  );
};

export const SPACE: WorldSet = {
  sky: () => "#05070f",
  fog: null,
  lights: "none",
  spot: (shot, c) => {
    switch (shot) {
      case "close":
      case "face":
        return { pos: [3.5, 5, 15], look: [0, 2.2, 0] };
      case "front":
        return { pos: [0, 0.5, 27], look: [0, 0, 0] };
      case "orbit": {
        const a = 0.22 * c.t + c.seed;
        return { pos: [30 * Math.sin(a), 5, 30 * Math.cos(a)], look: [0, 0, 0] };
      }
      default:
        return { pos: [0, 1.5, 36], look: [0, 0.3, 0] };
    }
  },
  Body: ({ c }) => <Earth c={c} />,
};

// The same planet with real continents (Africa and Europe face the camera as it spins).
export const GLOBE: WorldSet = {
  ...SPACE,
  // The close-up stands a little further back than space's: the painted map turns soft when too near.
  spot: (shot, c) => (shot === "close" || shot === "face" ? { pos: [3, 4, 19], look: [0, 1.4, 0] } : SPACE.spot(shot, c)),
  Body: ({ c }) => <Earth c={c} real />,
};
