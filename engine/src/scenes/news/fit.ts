// How many lines a piece of text takes on screen: its distinct line positions (coloured words are boxes of their
// own on the same line). 0 while the scene is mounted but hidden, as Remotion does with the next scene.
export const linesOf = (el: HTMLElement) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  const tops: number[] = [];
  Array.from(range.getClientRects())
    .filter((b) => b.width > 0)
    .forEach((b) => {
      if (!tops.some((t) => Math.abs(t - b.top) < 8)) tops.push(b.top);
    });
  return tops.length;
};
