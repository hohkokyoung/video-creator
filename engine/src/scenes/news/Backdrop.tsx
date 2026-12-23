import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { sceneFrames } from "../../shared/sceneBase";
import { FONT } from "./look";
import type { NewsSceneData } from "./schema";

// The backdrop starts 8% larger at each cut and settles, so every cut has a punch.
const usePunch = () => {
  const frame = useCurrentFrame();
  return interpolate(frame, [0, 10], [1.08, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
};

const TONES = {
  navy: ["#1b3f73", "#060b16"],
  plum: ["#5a2160", "#12061a"],
  teal: ["#0f5a57", "#041414"],
} as const;

// Colour backdrops carry the story's key figure (the header's "figure", e.g. "RM10,000")
// as huge faint outlined text drifting across the empty middle, so the screen is never flat.
// calm: the photo is the main thing, so it moves more, and it gives a small extra punch at each time in
// "beats" (seconds: when a new statement comes in). Left out, everything is as the boxes look has it.
export const Backdrop: React.FC<{ scene: NewsSceneData; mark: string; calm?: { beats: number[] } }> = ({ scene, mark, calm }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cut = usePunch();
  const beat = (calm?.beats ?? []).reduce((k, t) => {
    const f = frame - Math.round(t * fps);
    return f < 0 ? k : interpolate(f, [0, 10], [1.05, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  }, 1);
  const punch = cut * beat;
  const photo = scene.photo;
  if (!photo) {
    const [glow, deep] = TONES[scene.bg];
    return (
      <AbsoluteFill style={{ background: deep, overflow: "hidden" }}>
        <AbsoluteFill
          style={{
            transform: `scale(${punch})`,
            background: `radial-gradient(circle at ${30 + 10 * Math.sin(frame / 60)}% ${45 + 8 * Math.cos(frame / 75)}%, ${glow} 0%, ${deep} 70%)`,
          }}
        />
        <AbsoluteFill
          style={{
            backgroundImage: "radial-gradient(rgba(255,255,255,.10) 2.2px, transparent 2.6px)",
            backgroundSize: "40px 40px",
            backgroundPosition: `0px ${-frame * 0.7}px`,
            transform: `scale(${punch})`,
          }}
        />
        {mark && (
          <div
            style={{
              position: "absolute",
              top: 940,
              left: 0,
              width: 1080,
              textAlign: "center",
              whiteSpace: "nowrap",
              fontFamily: FONT,
              fontSize: 210,
              fontWeight: 900,
              letterSpacing: -10,
              color: "transparent",
              WebkitTextStroke: "3px rgba(255,255,255,.09)",
              transform: `translateX(${30 - frame * 0.4}px) rotate(-6deg) scale(${punch})`,
            }}
          >
            {mark}
          </div>
        )}
      </AbsoluteFill>
    );
  }
  const p = interpolate(frame, [0, sceneFrames(scene.seconds)], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const zoom = calm ? 0.18 : 0.1;
  const slide = calm ? 70 : 40;
  const cam = {
    "zoom-in": { s: 1.04 + zoom * p, x: 0 },
    "zoom-out": { s: 1.04 + zoom - zoom * p, x: 0 },
    "pan-left": { s: 1.14, x: slide - 2 * slide * p },
    "pan-right": { s: 1.14, x: -slide + 2 * slide * p },
    still: { s: 1.04, x: 0 },
  }[photo.move];
  const filter = { clear: "none", dim: "brightness(.45)", blur: "blur(12px) brightness(.5)" }[photo.look];
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      <Img
        src={staticFile(photo.src)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: `${photo.focus[0]}% ${photo.focus[1]}%`,
          transform: `translateX(${cam.x}px) scale(${(photo.look === "blur" ? cam.s + 0.06 : cam.s) * punch})`,
          filter,
        }}
      />
      {/* Dark at the top for the header and at the bottom for captions. */}
      <AbsoluteFill
        style={{
          background: calm
            ? "linear-gradient(rgba(0,0,0,.88) 0%, rgba(0,0,0,.72) 26%, rgba(0,0,0,.05) 42%, rgba(0,0,0,.05) 58%, rgba(0,0,0,.8) 100%)"
            : "linear-gradient(rgba(0,0,0,.9) 0%, rgba(0,0,0,.6) 22%, rgba(0,0,0,.3) 40%, rgba(0,0,0,.3) 55%, rgba(0,0,0,.85) 100%)",
          opacity: photo.look === "clear" ? 1 : 0.7,
        }}
      />
    </AbsoluteFill>
  );
};
