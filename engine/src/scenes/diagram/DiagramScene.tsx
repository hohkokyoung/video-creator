import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { Recipe } from "../../recipe";
import { sceneFrames } from "../../shared/sceneBase";
import type { Theme } from "../../shared/theme";
import { layoutDiagram, TOKEN_W, type BoxPlace } from "./layout";
import type { DiagramDef, DiagramSceneData } from "./schema";

const FALLBACK_CHIP_COLORS = ["#f5b041", "#a78bfa", "#60a5fa", "#f472b6", "#34d399", "#fb923c"];
const isBits = (s: string) => /^[01 ]+$/.test(s);

const chipColor = (word: string, def: DiagramDef) => {
  if (def.chipColors?.[word]) return def.chipColors[word];
  if (isBits(word)) return "#5eead4";
  let h = 0;
  for (const ch of word) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK_CHIP_COLORS[h % FALLBACK_CHIP_COLORS.length];
};

// Where the packet is at this frame, which box it is at, and what it carries.
const tokenState = (
  frame: number,
  totalFrames: number,
  token: NonNullable<DiagramSceneData["token"]>,
  boxes: Map<string, BoxPlace>,
) => {
  const n = token.path.length;
  const step = totalFrames / n;
  const i = Math.min(n - 1, Math.floor(frame / step));
  const local = frame - i * step;
  const moveFrames = Math.min(step * 0.45, 14);
  const p =
    i === 0
      ? 1
      : interpolate(local, [0, moveFrames], [0, 1], {
          extrapolateRight: "clamp",
          easing: Easing.inOut(Easing.cubic),
        });
  const at = (k: number) => boxes.get(token.path[k])!.anchor;
  const from = at(Math.max(0, i - 1));
  const to = at(i);
  const chipsAt = (k: number) => (token.chips.length === 1 ? token.chips[0] : token.chips[k]);
  const current = p >= 0.5 ? i : i - 1;
  return {
    x: from.x + (to.x - from.x) * p,
    y: from.y + (to.y - from.y) * p,
    activeBox: token.path[current],
    chips: chipsAt(current).split("|"),
    // When the packet gains a new chip at this stop, the new top chip pops in.
    chipsChangedAt: i > 0 && chipsAt(i) !== chipsAt(i - 1) ? i * step + moveFrames / 2 : null,
  };
};

export const DiagramScene: React.FC<{ scene: DiagramSceneData; recipe: Recipe; theme: Theme }> = ({
  scene,
  recipe,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const def = recipe.diagrams?.[scene.diagram];
  if (!def) throw new Error(`Scene uses diagram "${scene.diagram}", but the recipe has no such diagram.`);
  const layout = layoutDiagram(def);
  const total = sceneFrames(scene.seconds);

  const tok = scene.token ? tokenState(frame, total, scene.token, layout.boxes) : null;

  const appear = (delay: number) =>
    scene.reveal ? spring({ frame: frame - delay, fps, config: { damping: 200 } }) : 1;

  // The dashed bridge between the bottom boxes of the first and last column.
  const firstCol = layout.columns[0];
  const lastCol = layout.columns[layout.columns.length - 1];
  const bottomA = layout.boxes.get(firstCol.boxes[firstCol.boxes.length - 1].id)!.rect;
  const bottomB = layout.boxes.get(lastCol.boxes[lastCol.boxes.length - 1].id)!.rect;
  const bridgeY = Math.max(bottomA.y + bottomA.h, bottomB.y + bottomB.h) + 40;
  const bridgeOpacity = appear(def.columns[0].boxes.length * 3 + 6);

  return (
    <AbsoluteFill style={{ fontFamily: theme.font }}>
      {def.bridge && layout.columns.length > 1 && (
        <>
          <svg width={1080} height={1920} style={{ position: "absolute", opacity: bridgeOpacity }}>
            <path
              d={`M ${bottomA.x + bottomA.w / 2} ${bottomA.y + bottomA.h} V ${bridgeY} H ${
                bottomB.x + bottomB.w / 2
              } V ${bottomB.y + bottomB.h}`}
              fill="none"
              stroke={theme.line}
              strokeWidth={3}
              strokeDasharray="10 10"
              strokeDashoffset={-frame * 1.5}
            />
          </svg>
          <div
            style={{
              position: "absolute",
              top: bridgeY + 14,
              left: 0,
              right: 0,
              textAlign: "center",
              fontSize: 20,
              letterSpacing: 5,
              color: theme.dim,
              opacity: bridgeOpacity,
            }}
          >
            {def.bridge.label.toUpperCase()}
          </div>
        </>
      )}

      {layout.columns.map((c, col) => {
        const o = appear(col * 2);
        return (
          <div
            key={c.id}
            style={{
              position: "absolute",
              left: c.x,
              top: layout.headerY,
              width: c.w,
              textAlign: col === layout.columns.length - 1 && col > 0 ? "right" : "left",
              opacity: o,
            }}
          >
            <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: 4, color: theme.text }}>
              {c.title.toUpperCase()}
            </div>
            {c.subtitle && (
              <div style={{ fontSize: 18, letterSpacing: 3, color: theme.dim, marginTop: 2 }}>
                {c.subtitle.toUpperCase()}
              </div>
            )}
          </div>
        );
      })}

      {layout.columns.flatMap((c, col) =>
        c.boxes.map((b, row) => {
          const place = layout.boxes.get(b.id)!;
          const active = tok?.activeBox === b.id;
          const o = appear(row * 3 + col * 2 + 4);
          return (
            <div
              key={b.id}
              style={{
                position: "absolute",
                left: place.rect.x,
                top: place.rect.y,
                width: place.rect.w,
                height: place.rect.h,
                boxSizing: "border-box",
                borderRadius: 16,
                border: `2px solid ${active ? theme.accent : theme.line}`,
                background: active ? theme.panelActive : theme.panel,
                boxShadow: active ? `0 0 36px ${theme.accent}55` : "none",
                display: "flex",
                alignItems: "center",
                gap: 16,
                padding: "0 18px",
                opacity: o * (tok && !active ? 0.75 : 1),
                transform: `translateY(${interpolate(o, [0, 1], [24, 0])}px)`,
              }}
            >
              {b.badge && (
                <div
                  style={{
                    width: 46,
                    height: 46,
                    flexShrink: 0,
                    borderRadius: 12,
                    background: active ? theme.accent : theme.line,
                    color: active ? theme.bg : theme.text,
                    fontSize: 24,
                    fontWeight: 800,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {b.badge}
                </div>
              )}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 30, fontWeight: 700, color: theme.text, whiteSpace: "nowrap" }}>
                  {b.label}
                </div>
                {b.sub && (
                  <div style={{ fontSize: 21, color: theme.dim, marginTop: 2, whiteSpace: "nowrap" }}>
                    {b.sub}
                  </div>
                )}
              </div>
            </div>
          );
        }),
      )}

      {tok && (
        <div
          style={{
            position: "absolute",
            left: tok.x - TOKEN_W / 2,
            top: tok.y,
            width: TOKEN_W,
            transform: "translateY(-50%)",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          {tok.chips.map((word, k) => {
            const bits = isBits(word);
            const color = chipColor(word, def);
            const changedAt = tok.chipsChangedAt;
            const pop =
              k === 0 && changedAt !== null && frame >= changedAt
                ? spring({ frame: frame - changedAt, fps, config: { damping: 14 } })
                : 1;
            return (
              <div
                key={`${k}-${word}`}
                style={{
                  height: 36,
                  borderRadius: 8,
                  background: `${color}26`,
                  border: `2px solid ${color}`,
                  color,
                  fontFamily: bits ? theme.mono : theme.font,
                  fontSize: bits ? 17 : 20,
                  fontWeight: 800,
                  letterSpacing: bits ? 0 : 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: `scale(${interpolate(pop, [0, 1], [0.6, 1])})`,
                }}
              >
                {word}
              </div>
            );
          })}
        </div>
      )}
    </AbsoluteFill>
  );
};
