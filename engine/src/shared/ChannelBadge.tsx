import React from "react";

// The channel's badge (e.g. "TECH CHECK"): a yellow tag, the same on every format of the channel.
// News scenes draw it inside their header line; other scenes get it top-right at y=150 (phone apps cover the
// top ~130 px), from the recipe's "badge", which tools/prepare.py fills in from channels/<name>.json.
export const BADGE_STYLE: React.CSSProperties = {
  background: "#ffd21f",
  color: "#111",
  padding: "10px 18px",
  borderRadius: 10,
  fontFamily: '"Helvetica Neue", -apple-system, Arial, sans-serif',
  fontSize: 30,
  fontWeight: 900,
  letterSpacing: 1,
  lineHeight: 1.15,
  textShadow: "none",
};

export const ChannelBadge: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ position: "absolute", top: 150, right: 60, ...BADGE_STYLE, boxShadow: "0 4px 14px rgba(0,0,0,.18)" }}>{text}</div>
);
