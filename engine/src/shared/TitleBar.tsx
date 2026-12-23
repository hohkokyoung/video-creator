import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Marked } from "./Marked";
import type { Theme } from "./theme";

// The big title at the top. Stays on screen for the whole video.
export const TitleBar: React.FC<{ title: string; theme: Theme }> = ({ title, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 200 } });
  return (
    <div
      style={{
        position: "absolute",
        top: 190,
        left: 70,
        right: 70,
        textAlign: "center",
        fontFamily: theme.font,
        fontSize: 64,
        fontWeight: 800,
        color: theme.text,
        lineHeight: 1.25,
        opacity: enter,
        transform: `translateY(${interpolate(enter, [0, 1], [-30, 0])}px)`,
      }}
    >
      <Marked
        text={title}
        markStyle={{
          background: theme.accent,
          color: theme.bg,
          padding: "0 14px",
          borderRadius: 12,
        }}
      />
    </div>
  );
};
