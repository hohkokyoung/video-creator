import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { Recipe } from "../../recipe";
import { sceneFrames } from "../../shared/sceneBase";
import type { Theme } from "../../shared/theme";
import type { PictureSceneData } from "./schema";

// The picture area: between the title and TikTok's own text at the bottom.
const BAND = { top: 360, height: 1200 };

// Scale and shift of the picture at progress p (0 → 1 over the scene).
const camera = (move: PictureSceneData["move"], p: number, frame: number) => {
  switch (move) {
    case "zoom-in":
      return { scale: 1.02 + 0.14 * p, x: 0, y: 0 };
    case "zoom-out":
      return { scale: 1.16 - 0.14 * p, x: 0, y: 0 };
    case "pan-left":
      return { scale: 1.15, x: 50 - 100 * p, y: 0 };
    case "pan-right":
      return { scale: 1.15, x: -50 + 100 * p, y: 0 };
    case "shake": {
      // Two mixed waves, so the shake doesn't look like a steady wobble.
      const x = Math.sin(frame * 1.7) * 7 + Math.sin(frame * 0.63) * 5;
      const y = Math.cos(frame * 1.3) * 6 + Math.sin(frame * 0.41) * 4;
      return { scale: 1.12 + 0.04 * p, x, y };
    }
  }
};

export const PictureScene: React.FC<{ scene: PictureSceneData; recipe: Recipe; theme: Theme }> = ({
  scene,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!scene.image) {
    throw new Error("This picture scene has no picture yet. Run it through ./make-video.sh, which makes the pictures.");
  }
  const total = sceneFrames(scene.seconds);
  const p = interpolate(frame, [0, total], [0, 1], {
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  const cam = camera(scene.move, p, frame);
  // A quick punch-in when the scene starts, so cuts feel lively.
  const punch = spring({ frame, fps, config: { damping: 20, stiffness: 180 } });
  const scale = cam.scale * interpolate(punch, [0, 1], [1.06, 1]);

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          top: BAND.top,
          left: 0,
          width: 1080,
          height: BAND.height,
          overflow: "hidden",
        }}
      >
        <Img
          src={staticFile(scene.image)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `translate(${cam.x}px, ${cam.y}px) scale(${scale})`,
          }}
        />
        {/* Soft fades at the top and bottom edges, and a darker bottom so captions stay readable. */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(${theme.bg} 0%, transparent 10%, transparent 62%, ${theme.bg}cc 88%, ${theme.bg} 100%)`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
