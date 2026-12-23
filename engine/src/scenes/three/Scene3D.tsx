import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useLayoutEffect } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { PerspectiveCamera } from "three";
import type { Recipe } from "../../recipe";
import { sceneFrames } from "../../shared/sceneBase";
import type { Theme } from "../../shared/theme";
import { Blocky, DEFAULT_LOOK } from "./Blocky";
import { Bus, Bystander, Puffs, ShirtBits } from "./Props";
import type { RunAction, Shot, ThreeSceneData } from "./schema";
import { currentShot } from "./shots";
import { World3D } from "./World3D";
import { Street } from "./Street";

const SKY = "#c9dced";
const RAMP_SECONDS = 0.8; // how long the speed-up from the last scene takes

// Speed (km/h) at a frame: eases from the previous scene's speed up to this scene's.
const speedAt = (frame: number, fps: number, from: number, to: number) =>
  interpolate(frame, [0, RAMP_SECONDS * fps], [from, to], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

// How fast things move ON SCREEN for a given real speed. Real 160 km/h would whip people past in
// a split second, so on-screen speed grows more slowly than the number: 10→10, 40→23, 160→53, 320→80.
// The counter, speed lines, shake and camera still show the real number climbing.
const screenKmh = (kmh: number) => 10 * Math.pow(Math.max(kmh, 0) / 10, 0.6);

// Strides per second: faster running means faster legs, up to a limit that still reads on screen.
const cadence = (kmh: number) => Math.min(1.3 + kmh * 0.045, 6);

// Adds up distance, stride position and the bus's position frame by frame, so nothing jumps
// when the speed changes.
const motionAt = (frame: number, fps: number, from: number, to: number, busSpeed: number) => {
  let distance = 0;
  let phase = 0;
  let busGain = 0;
  for (let f = 0; f < frame; f++) {
    const kmh = speedAt(f, fps, from, to);
    distance += screenKmh(kmh) / 3.6 / fps;
    busGain += (screenKmh(busSpeed) - screenKmh(kmh)) / 3.6 / fps;
    phase += (cadence(kmh) * Math.PI * 2) / fps;
  }
  return { distance, phase, busGain, kmh: speedAt(frame, fps, from, to) };
};

// Camera spots for each shot: where it sits and what it looks at. head = where the runner's head is
// (it moves forward as he leans). passX = where the pass-by camera's spot on the street is right now.
type V3 = [number, number, number];
const shotSpot = (shot: Shot, head: V3, passX: number): { pos: V3; look: V3; pullBack: boolean } => {
  switch (shot) {
    case "side":
      return { pos: [0.8, 2, 13], look: [0.8, 2.8, 0], pullBack: true };
    case "chase":
      return { pos: [-8, 3, 5.5], look: [5, 3.6, -2], pullBack: true };
    case "wide":
      return { pos: [3, 5, 20], look: [5, 2.6, -2], pullBack: true };
    case "face":
      // Aimed above his head, so the face sits in the lower half, clear of the text at the top.
      return { pos: [head[0] + 2.6, head[1] + 0.2, 2.3], look: [head[0], head[1] + 0.75, 0], pullBack: false };
    case "feet":
      // A low medium shot: the whole runner, feet and smoke big in the lower half.
      return { pos: [5.5, 1.0, 5.0], look: [0.3, 1.6, 0], pullBack: false };
    case "front":
      return { pos: [10, 1.7, 0.8], look: [0, 1.5, 0], pullBack: false };
    case "overhead":
      return { pos: [-1, 18, 5], look: [2, 0, -1.5], pullBack: false };
    case "passby":
      return { pos: [passX + 3.5, 1.4, 3.6], look: [passX - 2.5, 1.3, -0.8], pullBack: false };
    case "close":
      return shotSpot("face", head, passX);
    case "low":
      return shotSpot("feet", head, passX);
    case "orbit":
      return shotSpot("wide", head, passX);
  }
};

// Places the camera for the shot. Wide shots pull back as speed rises; all shots shake when fast.
const Camera: React.FC<{ spot: ReturnType<typeof shotSpot>; kmh: number; frame: number; jolt: number }> = ({
  spot,
  kmh,
  frame,
  jolt,
}) => {
  const { camera } = useThree();
  useLayoutEffect(() => {
    const cam = camera as PerspectiveCamera;
    const { pos, look, pullBack } = spot;
    const fast = Math.min(kmh / 200, 1);
    const back = pullBack ? 1 + fast * 0.25 : 1;
    const shake = Math.max(0, (kmh - 70) / 130) * (pullBack ? 0.08 : 0.03) + jolt * 0.35;
    cam.fov = pullBack ? 42 + fast * 7 : 42;
    cam.position.set(
      look[0] + (pos[0] - look[0]) * back + Math.sin(frame * 2.1) * shake,
      look[1] + (pos[1] - look[1]) * back + Math.cos(frame * 1.7) * shake,
      look[2] + (pos[2] - look[2]) * back,
    );
    cam.lookAt(...look);
    cam.updateProjectionMatrix();
  }, [camera, spot, kmh, frame, jolt]);
  return null;
};

// White streaks across the screen once the runner is going fast.
const SpeedLines: React.FC<{ kmh: number; frame: number }> = ({ kmh, frame }) => {
  const strength = interpolate(kmh, [60, 160], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (strength <= 0) return null;
  const lines = Array.from({ length: 18 }, (_, i) => {
    const r = (n: number) => {
      const s = Math.sin((i + 1) * n) * 43758.5453;
      return s - Math.floor(s);
    };
    const len = 120 + r(3.1) * 260;
    const speed = 40 + r(7.7) * 50;
    const x = 1300 - ((frame * speed + r(1.3) * 2000) % 2400);
    return { x, y: 700 + r(5.9) * 1000, len, w: 2 + r(9.2) * 3 };
  });
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", opacity: 0.55 * strength }}>
      {lines.map((l, i) => (
        <rect key={i} x={l.x} y={l.y} width={l.len} height={l.w} rx={l.w / 2} fill="white" />
      ))}
    </svg>
  );
};

type Props = { scene: ThreeSceneData; recipe: Recipe; theme: Theme; index: number };

// A 3D scene: the runner on the street ("run"), or one of the other sets and actions (World3D).
export const Scene3D: React.FC<Props> = (props) =>
  props.scene.action.kind === "run" ? <RunScene {...props} /> : <World3D scene={props.scene} index={props.index} />;

const RunScene: React.FC<Props> = ({ scene, recipe, index }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const total = sceneFrames(scene.seconds);
  const prev = recipe.scenes[index - 1];
  const action = scene.action as RunAction;
  const fromSpeed = prev && prev.type === "3d" && prev.action.kind === "run" ? prev.action.speed : action.speed;
  const busSpeed = scene.bus?.speed ?? 0;
  const { distance, phase, busGain, kmh } = motionAt(frame, fps, fromSpeed, action.speed, busSpeed);
  const speedMs = screenKmh(kmh) / 3.6;
  const look = { ...DEFAULT_LOOK, ...scene.look };
  const swing = Math.min(0.5 + kmh * 0.006, 1.05);
  const lean = Math.min(kmh / 400, 0.32);
  const bob = Math.abs(Math.sin(phase)) * 0.07;

  const fx = new Set(scene.effects ?? []);
  const ripFrame = Math.round(total * 0.35);
  const meltFrame = Math.round(total * 0.4);
  const boomFrame = Math.round(total * 0.3);
  const shirtless = Boolean(scene.shirtless) || (fx.has("shirt-rip") && frame >= ripFrame);
  const shoeless = Boolean(scene.shoeless) || (fx.has("shoes-melt") && frame >= meltFrame);
  const sinceBoom = fx.has("sonic-boom") ? (frame - boomFrame) / fps : -1;
  const flashFrom = (f0: number) => interpolate(frame, [f0, f0 + 14], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const flash = Math.max(
    fx.has("flash") ? flashFrom(0) : 0,
    sinceBoom >= 0 ? flashFrom(boomFrame) : 0,
  );
  const jolt = sinceBoom >= 0 ? Math.max(0, 1 - sinceBoom / 0.6) : 0;
  const vapor = fx.has("vapor-cone") || sinceBoom >= 0;

  // Camera: which angle, and for the pass-by shot, where on the street the camera waits
  // (so he passes it halfway through the shot).
  const cur = currentShot(scene, frame, total, fps);
  const head: [number, number, number] = [1.75 * Math.sin(lean), 1.75 * Math.cos(lean) + bob, 0];
  const passX =
    cur.shot === "passby"
      ? motionAt(Math.round((cur.start + cur.end) / 2), fps, fromSpeed, action.speed, busSpeed).distance - distance
      : 0;
  const spot = shotSpot(cur.shot, head, passX);

  return (
    <AbsoluteFill style={{ backgroundColor: SKY }}>
      <ThreeCanvas width={1080} height={1920} camera={{ fov: 42, position: spot.pos }}>
        <color attach="background" args={[SKY]} />
        <fog attach="fog" args={[SKY, 35, 110]} />
        <hemisphereLight args={["#ffffff", "#7a9a6a", 1.3]} />
        <directionalLight position={[-8, 14, 10]} intensity={1.6} />
        <Camera spot={spot} kmh={kmh} frame={frame} jolt={jolt} />
        <Street distance={distance} />

        {scene.bus && (
          <Bus x={scene.bus.start + busGain} wheelTurn={((screenKmh(busSpeed) / 3.6) * frame) / fps / 0.5} />
        )}
        {scene.people?.map((p, n) => (
          <Bystander key={n} n={n + index} x={p.at - distance} reaction={p.reaction} frame={frame} speedMs={speedMs} />
        ))}

        {/* The runner: faces +x (to the right), leans forward more as speed rises. */}
        <group position={[0, bob, 0]} rotation={[0, Math.PI / 2, 0]}>
          <group rotation={[lean, 0, 0]}>
            <Blocky look={shoeless ? { ...look, shoes: look.skin } : look} phase={phase} swing={swing} shirtless={shirtless} />
          </group>
        </group>
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.3, 0.55, 1]}>
          <circleGeometry args={[0.45, 20]} />
          <meshBasicMaterial color="#000000" transparent opacity={0.22} />
        </mesh>

        {fx.has("smoke") && (
          <Puffs
            frame={frame} fps={fps} startFrame={Math.round(total * 0.25)} every={2} life={0.9}
            drift={5} rise={0.9} size={[0.08, 0.45]} color="#8d8d8d" opacity={0.75} spread={0.3} y={0.12}
          />
        )}
        {fx.has("dust") && (
          <Puffs
            frame={frame} fps={fps} startFrame={0} every={1} life={0.7}
            drift={14} rise={0.6} size={[0.2, 1.1]} color="#cdbf9f" opacity={0.6} spread={1.6} y={0.2}
          />
        )}
        {fx.has("shirt-rip") && <ShirtBits frame={frame} fps={fps} ripFrame={ripFrame} color={look.shirt} />}
        {fx.has("shoes-melt") && (
          <Puffs
            frame={frame} fps={fps} startFrame={meltFrame - 6} every={1} life={1.1}
            drift={3} rise={1.4} size={[0.15, 0.7]} color="#5e5e5e" opacity={0.85} spread={0.5} y={0.1}
          />
        )}
        {sinceBoom >= 0 && sinceBoom < 1.2 && (
          // The shock ring: grows out from him and fades.
          <mesh position={[0.5, 1.2, 0]} rotation={[0, Math.PI / 2, 0]} scale={1 + sinceBoom * 30}>
            <torusGeometry args={[0.6, 0.05, 8, 40]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={Math.max(0, 0.9 - sinceBoom * 0.75)} />
          </mesh>
        )}
        {vapor && (
          // The white vapour cone that forms around things going faster than sound, pointing forward.
          <mesh position={[0.2, 1.1, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[1.5, 2.8, 24, 1, true]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.32} side={2} depthWrite={false} />
          </mesh>
        )}
      </ThreeCanvas>
      <SpeedLines kmh={kmh} frame={frame} />
      {/* A soft sky-coloured fade behind the counter and story line, so text stays readable over
          close-ups, houses and trees. */}
      <AbsoluteFill
        style={{ background: `linear-gradient(${SKY} 0%, ${SKY}e6 30%, ${SKY}99 42%, transparent 54%)` }}
      />
      {flash > 0 && <AbsoluteFill style={{ backgroundColor: "white", opacity: flash }} />}
    </AbsoluteFill>
  );
};
