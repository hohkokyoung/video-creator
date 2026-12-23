import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { Marked } from "./Marked";
import type { Theme } from "./theme";

// The one-line caption at the bottom of a scene. Kept above the area TikTok covers with its own text.
export const CaptionLine: React.FC<{ text: string; theme: Theme }> = ({ text, theme }) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });
  return (
    <div
      style={{
        position: "absolute",
        top: 1440,
        left: 90,
        right: 90,
        textAlign: "center",
        fontFamily: theme.font,
        fontSize: 46,
        fontWeight: 600,
        lineHeight: 1.3,
        color: theme.text,
        opacity: t,
        transform: `translateY(${interpolate(t, [0, 1], [20, 0])}px)`,
      }}
    >
      <Marked text={text} markStyle={{ color: theme.accent }} />
    </div>
  );
};
