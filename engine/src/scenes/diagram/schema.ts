import { z } from "zod";
import { sceneBase } from "../../shared/sceneBase";

// A diagram is drawn once in the recipe ("diagrams") and reused by many scenes,
// so the boxes stay in the same place from scene to scene.
const box = z.object({
  id: z.string(),
  label: z.string(),
  sub: z.string().optional(),
  badge: z.string().optional(),
});

const column = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string().optional(),
  boxes: z.array(box).min(1),
});

export const diagramDefSchema = z.object({
  columns: z.array(column).min(1),
  // A dashed line joining the bottom box of the first and last column, with a label under it.
  bridge: z.object({ label: z.string() }).optional(),
  // Colour for each chip word, e.g. { "TCP": "#a78bfa" }.
  chipColors: z.record(z.string(), z.string()).optional(),
});

export const diagramSceneSchema = sceneBase.extend({
  type: z.literal("diagram"),
  diagram: z.string(),
  // Boxes appear one by one.
  reveal: z.boolean().default(false),
  // A packet that moves from box to box. chips[i] is what it carries at path[i];
  // "TCP|DATA" means two chips stacked. One entry means "the same at every stop".
  token: z
    .object({
      path: z.array(z.string()).min(1),
      chips: z.array(z.string()).min(1),
    })
    .optional(),
});

export type DiagramDef = z.infer<typeof diagramDefSchema>;
export type DiagramSceneData = z.infer<typeof diagramSceneSchema>;
