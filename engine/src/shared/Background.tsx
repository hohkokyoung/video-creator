import React from "react";
import { AbsoluteFill } from "remotion";
import type { Theme } from "./theme";

export const Background: React.FC<{ theme: Theme }> = ({ theme }) => (
  <AbsoluteFill
    style={{
      backgroundColor: theme.bg,
      backgroundImage: [
        `radial-gradient(ellipse at 50% 35%, ${theme.accent}14 0%, transparent 60%)`,
        `linear-gradient(${theme.line}33 1px, transparent 1px)`,
        `linear-gradient(90deg, ${theme.line}33 1px, transparent 1px)`,
      ].join(", "),
      backgroundSize: "100% 100%, 60px 60px, 60px 60px",
    }}
  />
);
