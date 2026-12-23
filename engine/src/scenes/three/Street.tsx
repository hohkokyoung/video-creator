import React from "react";

// A low-poly suburban street that scrolls past. The character stays at x = 0 and runs toward +x;
// the street moves the other way by `distance` metres, repeating every few metres.
// Depth (z): character's sidewalk 0, road -2.5…-7.5, hedges, trees and houses beyond.

const HOUSE_GAP = 18;
const TREE_GAP = 11;
const DASH_GAP = 6;
const BUSH_GAP = 7;
const SPAN = [-70, 110]; // x range that is drawn

const HOUSE_COLORS = ["#e9e4d8", "#cfd9e3", "#efe0c9", "#dfe8dc", "#f1d9d3"];
const ROOF_COLORS = ["#5c6470", "#7a5548", "#4e5a66", "#6b5f57", "#585058"];

const Mat: React.FC<{ color: string }> = ({ color }) => (
  <meshStandardMaterial color={color} flatShading roughness={0.9} />
);

// Positions of repeating things that are currently on screen. Each gets a stable number,
// so a house keeps its colour as it slides past.
const repeat = (distance: number, gap: number, offset = 0) => {
  const out: { x: number; n: number }[] = [];
  const first = Math.floor((distance + SPAN[0] - offset) / gap);
  const last = Math.ceil((distance + SPAN[1] - offset) / gap);
  for (let n = first; n <= last; n++) out.push({ x: n * gap + offset - distance, n });
  return out;
};

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

const House: React.FC<{ n: number }> = ({ n }) => {
  const c = Math.floor(hash(n) * HOUSE_COLORS.length);
  const w = 8 + hash(n + 3) * 3;
  const h = 3.2 + (hash(n + 7) > 0.5 ? 3 : 0);
  return (
    <group>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w, h, 7]} />
        <Mat color={HOUSE_COLORS[c]} />
      </mesh>
      {/* Roof: a four-sided cone turned 45°, stretched to fit the house. */}
      <mesh position={[0, h + 1.2, 0]} rotation={[0, Math.PI / 4, 0]} scale={[w * 0.75, 1, 5.3]}>
        <coneGeometry args={[1, 2.4, 4]} />
        <Mat color={ROOF_COLORS[c]} />
      </mesh>
      {/* Door and windows on the side facing the street. */}
      <mesh position={[0, 1.05, 3.51]}>
        <boxGeometry args={[1.1, 2.1, 0.05]} />
        <Mat color="#6d4c3d" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * w * 0.3, h > 4 ? h - 1.4 : 1.7, 3.51]}>
          <boxGeometry args={[1.4, 1.2, 0.05]} />
          <Mat color="#8fb4cf" />
        </mesh>
      ))}
    </group>
  );
};

const Tree: React.FC<{ n: number }> = ({ n }) => {
  const s = 0.8 + hash(n + 11) * 0.5;
  return (
    <group scale={s}>
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.18, 0.25, 2.4, 6]} />
        <Mat color="#6b4f3a" />
      </mesh>
      <mesh position={[0, 3.3, 0]}>
        <icosahedronGeometry args={[1.6, 0]} />
        <Mat color={hash(n) > 0.5 ? "#5f9e55" : "#4f8c4a"} />
      </mesh>
    </group>
  );
};

export const Street: React.FC<{ distance: number }> = ({ distance }) => (
  <group>
    {/* Ground layers, running the full drawn width. */}
    <mesh position={[20, -0.01, -20]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[400, 200]} />
      <Mat color="#8cc56f" />
    </mesh>
    <mesh position={[20, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[400, 2.6]} />
      <Mat color="#d9d6cf" />
    </mesh>
    <mesh position={[20, 0.005, -5]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[400, 5]} />
      <Mat color="#5d6168" />
    </mesh>
    {/* Kerb between sidewalk and road. */}
    <mesh position={[20, 0.06, -1.35]}>
      <boxGeometry args={[400, 0.12, 0.15]} />
      <Mat color="#b9b5ad" />
    </mesh>
    {/* Moving parts. */}
    {repeat(distance, DASH_GAP).map(({ x, n }) => (
      <mesh key={`d${n}`} position={[x, 0.012, -5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.4, 0.18]} />
        <Mat color="#f0e6b8" />
      </mesh>
    ))}
    {repeat(distance, HOUSE_GAP).map(({ x, n }) => (
      <group key={`h${n}`} position={[x, 0, -16]}>
        <House n={n} />
      </group>
    ))}
    {repeat(distance, TREE_GAP, 5).map(({ x, n }) => (
      <group key={`t${n}`} position={[x, 0, -10]}>
        <Tree n={n} />
      </group>
    ))}
    {/* Low hedges between the road and the lawns, behind the runner. */}
    {repeat(distance, BUSH_GAP, 3).map(({ x, n }) => (
      <mesh key={`b${n}`} position={[x, 0.35, -8.6]} scale={[1.2 + hash(n + 5), 0.7, 0.9]}>
        <icosahedronGeometry args={[0.6, 0]} />
        <Mat color="#4f8c4a" />
      </mesh>
    ))}
  </group>
);
