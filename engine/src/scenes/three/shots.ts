import type { ThreeSceneData } from "./schema";

// Which camera angle is on at this frame, and when it started and ends.
export const currentShot = (scene: ThreeSceneData, frame: number, total: number, fps: number) => {
  const list = scene.shots?.length ? scene.shots : [{ shot: scene.shot, at: 0 }];
  const starts = list.map((s, i) => (s.at !== undefined ? Math.round(s.at * fps) : Math.round((total * i) / list.length)));
  let i = 0;
  starts.forEach((st, k) => {
    if (frame >= st) i = k;
  });
  return { shot: list[i].shot, start: starts[i], end: starts[i + 1] ?? total };
};
