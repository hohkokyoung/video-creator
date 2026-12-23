export type Theme = {
  bg: string;
  panel: string;
  panelActive: string;
  line: string;
  text: string;
  dim: string;
  accent: string;
  font: string;
  mono: string;
};

export const makeTheme = (accent?: string): Theme => ({
  bg: "#0a0d12",
  panel: "#11161e",
  panelActive: "#172230",
  line: "#243042",
  text: "#e8edf3",
  dim: "#8a96a8",
  accent: accent ?? "#5eead4",
  font: '-apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif',
  mono: '"SF Mono", Menlo, Consolas, monospace',
});
