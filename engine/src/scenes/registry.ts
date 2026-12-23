import type React from "react";
import type { Recipe } from "../recipe";
import type { Theme } from "../shared/theme";
import { BoardScene } from "./board/BoardScene";
import { DiagramScene } from "./diagram/DiagramScene";
import { NewsScene } from "./news/NewsScene";
import { PictureScene } from "./picture/PictureScene";
import { Scene3D } from "./three/Scene3D";

// Every building block, by the "type" a recipe scene uses.
// To add a new kind of scene: make a folder under scenes/, add its schema to recipe.ts,
// and add one line here.
type Block = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: React.FC<{ scene: any; recipe: Recipe; theme: Theme; index: number }>;
  // True when the block draws a light picture, so text on top must be dark.
  light?: boolean;
};

export const blocks: Record<string, Block> = {
  diagram: { component: DiagramScene },
  picture: { component: PictureScene },
  "3d": { component: Scene3D, light: true },
  board: { component: BoardScene, light: true },
  news: { component: NewsScene },
};
