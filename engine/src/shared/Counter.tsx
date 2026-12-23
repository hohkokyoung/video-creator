import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { Theme } from "./theme";

export type CounterData = {
  kicker?: string; // small line on top, e.g. "LAP #3"
  value: string; // the big number, e.g. "40 km/h"
  note?: string; // what the number means, e.g. "as fast as top sprinters"
  tag?: string; // the red rule, e.g. "2× faster every lap"
};

// The climbing counter at the top of a scene. The big number pops in when it changes
// (animate = true); when a scene keeps the same number, it just stays.
export const Counter: React.FC<{ data: CounterData; theme: Theme; dark: boolean; animate: boolean }> = ({
  data,
  theme,
  dark,
  animate,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = animate ? spring({ frame, fps, config: { damping: 12, stiffness: 160 } }) : 1;
  const ink = dark ? "#1d2733" : theme.text;
  return (
    <div
      style={{
        position: "absolute",
        top: 230,
        left: 90,
        right: 90,
        fontFamily: theme.font,
        color: ink,
        textShadow: dark ? "0 0 14px rgba(255,255,255,0.8)" : undefined,
      }}
    >
      {data.kicker && (
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: 6 }}>{data.kicker.toUpperCase()}</div>
      )}
      <div
        style={{
          fontSize: 170,
          fontWeight: 300,
          lineHeight: 1.05,
          letterSpacing: -4,
          transformOrigin: "left center",
          transform: `scale(${interpolate(pop, [0, 1], [0.7, 1])})`,
          opacity: pop,
        }}
      >
        {data.value}
      </div>
      {data.note && (
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: 4, marginTop: 6 }}>{data.note.toUpperCase()}</div>
      )}
      {data.tag && (
        <div
          style={{
            display: "inline-block",
            marginTop: 16,
            padding: "6px 14px",
            borderRadius: 6,
            background: "#e0413a",
            color: "white",
            fontSize: 24,
            fontWeight: 800,
            letterSpacing: 3,
          }}
        >
          {data.tag.toUpperCase()}
        </div>
      )}
    </div>
  );
};
