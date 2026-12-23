import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { Word } from "./sceneBase";
import type { Theme } from "./theme";

// The narrator's line as a short italic sentence under the counter.
// Words appear as they are spoken, so the eye follows the voice.
export const StoryLine: React.FC<{ text: string; words?: Word[]; theme: Theme; dark: boolean }> = ({
  text,
  words,
  theme,
  dark,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const ink = dark ? "#1d2733" : theme.text;
  const style: React.CSSProperties = {
    position: "absolute",
    top: 640,
    left: 90,
    right: 90,
    fontFamily: '"New York", Georgia, "Times New Roman", serif',
    fontStyle: "italic",
    fontSize: 54,
    lineHeight: 1.22,
    color: ink,
    // A soft glow, so the words stay readable over houses and trees.
    textShadow: dark ? "0 0 14px rgba(255,255,255,0.9), 0 0 4px rgba(255,255,255,0.9)" : undefined,
  };
  if (!words?.length) {
    const o = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });
    return <div style={{ ...style, opacity: o }}>{text}</div>;
  }
  return (
    <div style={style}>
      {words.map((w, i) => (
        <span key={i} style={{ opacity: t >= w.start - 0.05 ? 1 : 0.18 }}>
          {w.text}{" "}
        </span>
      ))}
    </div>
  );
};
