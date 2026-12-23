import { useThree } from "@react-three/fiber";
import React, { useLayoutEffect, useMemo } from "react";
import { BackSide, BufferAttribute, CanvasTexture, Color, DirectionalLight, SphereGeometry, SRGBColorSpace } from "three";
import { clamp01, hash } from "../kit";
import type { R3 } from "./parts";

// Sky, clouds, sun and painted signs, shared by the detailed sets.

export type SkyColors = [string, string, string]; // horizon, middle, top
export const DAY_SKY: SkyColors = ["#f7ead2", "#a8d8f0", "#3f93d6"];

export const SkyDome: React.FC<{ colors?: SkyColors }> = ({ colors = DAY_SKY }) => {
  const geo = useMemo(() => {
    const g = new SphereGeometry(400, 32, 24);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const [low, mid, high] = colors.map((c) => new Color(c));
    const c = new Color();
    for (let i = 0; i < pos.count; i++) {
      const h = clamp01(pos.getY(i) / 400);
      if (h < 0.22) c.copy(low).lerp(mid, h / 0.22);
      else c.copy(mid).lerp(high, clamp01((h - 0.22) / 0.5));
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new BufferAttribute(col, 3));
    return g;
  }, [colors]);
  return (
    <mesh geometry={geo}>
      <meshBasicMaterial vertexColors side={BackSide} fog={false} depthWrite={false} />
    </mesh>
  );
};

export const Clouds: React.FC<{ t: number; drift?: number; y?: number }> = ({ t, drift = 0.8, y = 52 }) => (
  <>
    {Array.from({ length: 9 }, (_, i) => (
      <group key={i} position={[-110 + i * 34 + t * drift, y + hash(i) * 34, -150 - hash(i + 2) * 40]} scale={1 + hash(i + 4) * 0.7}>
        {Array.from({ length: 6 }, (_, k) => (
          <mesh key={k} position={[(k - 2.5) * 5, hash(i * 7 + k) * 3 - (k % 5 === 0 ? 1.5 : 0), hash(k + i) * 4]} scale={[5, 2.6 + hash(i + k * 3) * 2, 4]}>
            <dodecahedronGeometry args={[1, 1]} />
            <meshLambertMaterial color="#ffffff" emissive="#b9cfe0" emissiveIntensity={0.45} fog={false} />
          </mesh>
        ))}
      </group>
    ))}
  </>
);

// The sun, with real shadows. Its shadow area follows the camera's focus (at) so shadows stay sharp.
export const Sun: React.FC<{ x: number; at?: R3; color?: string; power?: number; reach?: number }> = ({ x, at, color = "#fff0d2", power = 3.1, reach = 30 }) => {
  const { scene } = useThree();
  const light = useMemo(() => {
    const l = new DirectionalLight(color, power);
    l.castShadow = true;
    l.shadow.mapSize.set(4096, 4096);
    const s = l.shadow.camera;
    [s.left, s.right, s.top, s.bottom, s.near, s.far] = [-reach, reach, reach * 0.87, -reach * 0.73, 1, 90 + reach];
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.03;
    return l;
  }, [color, power, reach]);
  useLayoutEffect(() => {
    scene.add(light, light.target);
    return () => {
      scene.remove(light, light.target);
    };
  }, [scene, light]);
  useLayoutEffect(() => {
    const [tx, ty, tz] = at ?? [x, 2, -2];
    light.position.set(tx - 17, ty + 28, tz + 27);
    light.target.position.set(tx, ty, tz);
    light.target.updateMatrixWorld();
  }, [light, x, at]);
  return null;
};

export const textTexture = (text: string, back: string, ink = "#fff3df", frame = true) => {
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 160;
  const g = cv.getContext("2d")!;
  g.fillStyle = back;
  g.fillRect(0, 0, 1024, 160);
  if (frame) {
    g.strokeStyle = ink;
    g.lineWidth = 6;
    g.strokeRect(12, 12, 1000, 136);
  }
  g.fillStyle = ink;
  const spaced = text.length <= 8 ? text.split("").join(" ") : text;
  let size = 104;
  g.font = `800 ${size}px "Avenir Next", "Helvetica Neue", Arial, sans-serif`;
  // Long names shrink to fit the board.
  while (g.measureText(spaced).width > 940 && size > 40) {
    size -= 4;
    g.font = `800 ${size}px "Avenir Next", "Helvetica Neue", Arial, sans-serif`;
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(spaced, 512, 86);
  const tx = new CanvasTexture(cv);
  tx.colorSpace = SRGBColorSpace;
  tx.anisotropy = 8;
  return tx;
};

// A painted board with words on it.
export const Board: React.FC<{ text: string; back: string; pos: R3; rot?: R3; size?: [number, number]; ink?: string }> = ({ text, back, pos, rot = [0, 0, 0], size = [4, 0.62], ink }) => {
  const map = useMemo(() => textTexture(text, back, ink), [text, back, ink]);
  return (
    <mesh position={pos} rotation={rot} castShadow>
      <boxGeometry args={[size[0], size[1], 0.12]} />
      <meshStandardMaterial map={map} roughness={0.7} />
    </mesh>
  );
};
