import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { Word } from "./sceneBase";
import type { Theme } from "./theme";

const MAX_WORDS = 3;

// Splits the spoken words into small groups: at most 3 words, and a new group after . , ! ?
const groupWords = (words: Word[]) => {
  const groups: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= MAX_WORDS || /[.,!?;:]$/.test(w.text)) {
      groups.push(cur);
      cur = [];
    }
  }
  if (cur.length) groups.push(cur);
  return groups;
};

// Captions that follow the voice: one small group of words at a time, the word being said lit up.
// light: for scenes on a light background (dark words, the spoken word on a coloured highlight).
export const WordCaptions: React.FC<{ words: Word[]; theme: Theme; light?: boolean }> = ({ words, theme, light }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const groups = groupWords(words);
  if (!groups.length || t < groups[0][0].start) return null;

  // The last group that has started stays up until the next one starts.
  let gi = 0;
  groups.forEach((g, i) => {
    if (t >= g[0].start) gi = i;
  });
  const group = groups[gi];
  const groupIn = spring({ frame: frame - group[0].start * fps, fps, config: { damping: 18 } });

  return (
    <div
      style={{
        position: "absolute",
        top: 1430,
        left: 70,
        right: 70,
        // Flex with wrap, so a long group breaks onto a second line instead of running off the edge.
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        columnGap: 20,
        fontFamily: theme.font,
        fontSize: 64,
        fontWeight: 900,
        lineHeight: 1.2,
        textTransform: "uppercase",
        transform: `scale(${0.85 + 0.15 * groupIn})`,
        textShadow: light ? undefined : "0 4px 18px rgba(0,0,0,0.6)",
      }}
    >
      {group.map((w, i) => {
        const saying = t >= w.start && t < (group[i + 1]?.start ?? w.end + 0.3);
        return (
          <span
            key={i}
            style={
              light
                ? {
                    color: saying ? "#fff" : "#1f2328",
                    background: saying ? theme.accent : "transparent",
                    borderRadius: 12,
                    padding: "0 12px",
                    margin: "0 -12px",
                  }
                : { color: saying ? theme.accent : theme.text }
            }
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};
