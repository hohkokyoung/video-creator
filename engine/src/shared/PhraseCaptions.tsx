import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { Word } from "./sceneBase";
import type { Theme } from "./theme";

// Calm captions for explainers: a whole phrase at a time (up to ~7 words, broken at commas and full stops),
// so each line stays up ~2 seconds and a viewer on mute can read it without chasing it. The phrase shows
// at once; words not yet spoken are dimmer and the word being said is in the accent colour.

const MAX = 7;

const groupPhrases = (words: Word[]) => {
  const groups: Word[][] = [];
  let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const end = /[.,!?;:]$/.test(w.text);
    // Words left before the next break; a full line with only 1–2 left would leave them stranded, so keep them.
    let left = 0;
    for (let j = i + 1; j < words.length && left < 3; j++) {
      left++;
      if (/[.,!?;:]$/.test(words[j].text)) break;
    }
    if (end || (cur.length >= MAX && left > 2) || cur.length >= MAX + 2) {
      groups.push(cur);
      cur = [];
    }
  });
  if (cur.length) groups.push(cur);
  return groups;
};

// top: where the caption box starts (news scenes put it higher, under their pieces). Default 1420.
// maxWidth: the widest the box may get (news keeps it clear of the apps' right-hand buttons). Default 900.
export const PhraseCaptions: React.FC<{ words: Word[]; theme: Theme; top?: number; maxWidth?: number }> = ({
  words,
  theme,
  top = 1420,
  maxWidth = 900,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const groups = groupPhrases(words);
  if (!groups.length || t < groups[0][0].start - 0.1) return null;
  let gi = 0;
  groups.forEach((g, i) => {
    if (t >= g[0].start - 0.1) gi = i;
  });
  const group = groups[gi];
  const fade = interpolate(t, [group[0].start - 0.1, group[0].start + 0.05], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", top, left: 80, right: 80, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          maxWidth,
          padding: "16px 28px",
          borderRadius: 24,
          background: "rgba(31,35,40,0.94)",
          fontFamily: theme.font,
          fontSize: 46,
          fontWeight: 800,
          lineHeight: 1.25,
          textAlign: "center",
          opacity: fade,
          transform: `translateY(${(1 - fade) * 8}px)`,
        }}
      >
        {group.map((w, i) => {
          const said = t >= w.start;
          const saying = said && t < (group[i + 1]?.start ?? w.end + 0.3);
          return (
            <span key={i} style={{ color: saying ? theme.accent : "#fff", opacity: said ? 1 : 0.5 }}>
              {w.text}
              {i < group.length - 1 ? " " : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
};
