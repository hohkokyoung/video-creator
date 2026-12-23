import React from "react";

export type BlockyLook = { shirt: string; pants: string; skin: string; hair: string; shoes: string };

export const DEFAULT_LOOK: BlockyLook = {
  shirt: "#2bb3a3",
  pants: "#2f3a4a",
  skin: "#c98f6b",
  hair: "#3b2a20",
  shoes: "#f2f2f2",
};

const Box: React.FC<{
  size: [number, number, number];
  position?: [number, number, number];
  color: string;
}> = ({ size, position = [0, 0, 0], color }) => (
  <mesh position={position}>
    <boxGeometry args={size} />
    <meshStandardMaterial color={color} flatShading roughness={0.85} />
  </mesh>
);

// A blocky person built from boxes, about 1.8 m tall, facing +z, feet at y = 0.
// phase: where the legs and arms are in the running stride (radians).
// swing: how far the limbs swing (0 = standing still).
// armsUp: 0 = arms down, 1 = both arms straight up. headYaw: head turned left/right (radians).
// shirtless: the shirt is gone (shows skin).
export const Blocky: React.FC<{
  look: BlockyLook;
  phase: number;
  swing: number;
  armsUp?: number;
  headYaw?: number;
  shirtless?: boolean;
}> = ({ look, phase, swing, armsUp = 0, headYaw = 0, shirtless = false }) => {
  const legA = Math.sin(phase) * swing;
  const armA = -Math.sin(phase) * swing * 0.9;
  const shirt = shirtless ? look.skin : look.shirt;
  return (
    <group>
      {/* Legs: pivot at the hip, so they swing like real legs. */}
      {[-1, 1].map((side) => (
        <group key={`leg${side}`} position={[0.13 * side, 0.86, 0]} rotation={[side * legA, 0, 0]}>
          <Box size={[0.22, 0.74, 0.24]} position={[0, -0.37, 0]} color={look.pants} />
          <Box size={[0.24, 0.12, 0.34]} position={[0, -0.8, 0.05]} color={look.shoes} />
        </group>
      ))}
      {/* Body and head. */}
      <Box size={[0.56, 0.66, 0.32]} position={[0, 1.2, 0]} color={shirt} />
      {shirtless && <Box size={[0.57, 0.1, 0.33]} position={[0, 0.9, 0]} color={look.pants} />}
      <group position={[0, 1.55, 0]} rotation={[0, headYaw, 0]}>
        <Box size={[0.42, 0.42, 0.4]} position={[0, 0.21, 0]} color={look.skin} />
        <Box size={[0.45, 0.13, 0.43]} position={[0, 0.44, -0.01]} color={look.hair} />
        <Box size={[0.45, 0.25, 0.1]} position={[0, 0.31, -0.18]} color={look.hair} />
        {/* Eyes. */}
        {[-1, 1].map((side) => (
          <Box key={`eye${side}`} size={[0.06, 0.07, 0.02]} position={[0.1 * side, 0.23, 0.205]} color="#1b1b1b" />
        ))}
      </group>
      {/* Arms: pivot at the shoulder, swing opposite to the legs. */}
      {[-1, 1].map((side) => (
        <group
          key={`arm${side}`}
          position={[0.36 * side, 1.48, 0]}
          rotation={[side * armA * (1 - armsUp) - armsUp * 2.9, 0, side * armsUp * 0.25]}
        >
          <Box size={[0.16, 0.6, 0.18]} position={[0, -0.28, 0]} color={shirt} />
          <Box size={[0.15, 0.12, 0.16]} position={[0, -0.63, 0]} color={look.skin} />
        </group>
      ))}
    </group>
  );
};
