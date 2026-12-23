import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useLayoutEffect } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { PerspectiveCamera } from "three";
import { sceneFrames } from "../../shared/sceneBase";
import type { V3 } from "./kit";
import { CITY_TOWN, EQUATOR_TOWN, HARBOUR_TOWN, MAIN_STREET, PARIS_TOWN } from "./detail/town";
import { BRIDGE, EQUATOR, FOREST, ICE, OCEAN, TOWERS } from "./Places";
import type { Shot, ThreeSceneData, WorldAction } from "./schema";
import { currentShot } from "./shots";
import { GLOBE, SPACE } from "./Space";
import { POLE, WOODS } from "./detail/wild";
import { STREET } from "./StreetLife";

// Everything a set needs to know about the moment: t = seconds into the scene, e = seconds since the
// event ("at"; negative before it), strength = how wild, seed = differs per scene.
export type Ctx = {
  t: number;
  e: number;
  at: number;
  frame: number;
  fps: number;
  kind: WorldAction["kind"];
  strength: number;
  seed: number;
};

export type Spot = { pos: V3; look: V3; fov?: number };

// A set: its sky, where the camera sits for each shot, and what is in it.
export type WorldSet = {
  sky: (c: Ctx) => string;
  fog?: [number, number] | null; // null = no fog (space)
  lights?: "day" | "none"; // none = the set lights itself
  shadows?: boolean; // real shadows (the set must bring its own sun)
  spot: (shot: Shot, c: Ctx) => Spot;
  Body: React.FC<{ c: Ctx; shot: Shot }>;
};

const SETS: Record<ThreeSceneData["set"], WorldSet> = {
  street: STREET,
  space: SPACE,
  globe: GLOBE,
  pole: POLE,
  woods: WOODS,
  ice: ICE,
  equator: EQUATOR,
  forest: FOREST,
  ocean: OCEAN,
  "city-towers": TOWERS,
  bridge: BRIDGE,
  "main-street": MAIN_STREET,
  paris: PARIS_TOWN,
  "equator-town": EQUATOR_TOWN,
  harbour: HARBOUR_TOWN,
  city: CITY_TOWN,
};

// Places the camera: the shot's spot, creeping in a little over the shot, shaking after a jolt.
const Camera: React.FC<{ spot: Spot; progress: number; jolt: number; frame: number }> = ({
  spot,
  progress,
  jolt,
  frame,
}) => {
  const { camera } = useThree();
  useLayoutEffect(() => {
    const cam = camera as PerspectiveCamera;
    const { pos, look } = spot;
    const k = 0.1 * progress;
    const shake = jolt * 0.45;
    cam.fov = spot.fov ?? 42;
    cam.position.set(
      pos[0] + (look[0] - pos[0]) * k + Math.sin(frame * 2.1) * shake,
      pos[1] + (look[1] - pos[1]) * k + Math.cos(frame * 1.7) * shake,
      pos[2] + (look[2] - pos[2]) * k,
    );
    cam.lookAt(look[0], look[1] + Math.sin(frame * 1.3) * shake * 0.5, look[2]);
    cam.updateProjectionMatrix();
  }, [camera, spot, progress, jolt, frame]);
  return null;
};

export const World3D: React.FC<{ scene: ThreeSceneData; index: number }> = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const total = sceneFrames(scene.seconds);
  const action = scene.action as WorldAction;
  const at = action.at ?? 1;
  const t = frame / fps;
  // Recipe defaults are not filled in at render time, so fall back here too.
  const c: Ctx = { t, e: t - at, at, frame, fps, kind: action.kind, strength: action.strength ?? 1, seed: index * 17 };
  const set = SETS[scene.set ?? "street"];

  const cur = currentShot(scene, frame, total, fps);
  const spot = set.spot(cur.shot, c);
  const progress = (frame - cur.start) / Math.max(1, cur.end - cur.start);

  const fx = new Set(scene.effects ?? []);
  const atFrame = Math.round(at * fps);
  const jolt = fx.has("jolt") && c.e >= 0 ? Math.max(0, 1 - c.e / 0.8) : 0;
  const flash =
    fx.has("flash") && frame >= atFrame
      ? interpolate(frame, [atFrame, atFrame + 14], [1, 0], { extrapolateRight: "clamp" })
      : 0;
  const sky = set.sky(c);
  const fog = set.fog === undefined ? [40, 140] : set.fog;

  return (
    <AbsoluteFill style={{ backgroundColor: sky }}>
      <ThreeCanvas width={1080} height={1920} shadows={set.shadows ?? false} camera={{ fov: 42, position: spot.pos, far: 600 }}>
        <color attach="background" args={[sky]} />
        {fog && <fog attach="fog" args={[sky, fog[0], fog[1]]} />}
        {set.lights !== "none" && (
          <>
            <hemisphereLight args={["#ffffff", "#7a9a6a", 1.3]} />
            <directionalLight position={[-8, 14, 10]} intensity={1.6} />
          </>
        )}
        <Camera spot={spot} progress={progress} jolt={jolt} frame={frame} />
        <set.Body c={c} shot={cur.shot} />
      </ThreeCanvas>
      {scene.counter && (
        // A soft sky-coloured fade behind the counter, so it stays readable.
        <AbsoluteFill style={{ background: `linear-gradient(${sky} 0%, ${sky}e6 26%, ${sky}99 36%, transparent 48%)` }} />
      )}
      {flash > 0 && <AbsoluteFill style={{ backgroundColor: "white", opacity: flash }} />}
    </AbsoluteFill>
  );
};
