import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { Theme } from "./theme";

// A big call-out that pops in part-way through a scene, e.g. "Follow for part 2".
export const Banner: React.FC<{ text: string; at: number; theme: Theme }> = ({ text, at, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = Math.round(at * fps);
  if (frame < start) return null;
  const pop = spring({ frame: frame - start, fps, config: { damping: 11, stiffness: 170 } });
  return (
    <div
      style={{
        position: "absolute",
        top: 1180,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        transform: `scale(${interpolate(pop, [0, 1], [0.5, 1])}) rotate(-3deg)`,
        opacity: pop,
      }}
    >
      <div
        style={{
          background: "#e0413a",
          color: "white",
          fontFamily: theme.font,
          fontSize: 64,
          fontWeight: 900,
          letterSpacing: 2,
          padding: "18px 40px",
          borderRadius: 18,
          boxShadow: "0 12px 40px rgba(0,0,0,0.25)",
        }}
      >
        {text.toUpperCase()}
      </div>
    </div>
  );
};
