import { z } from "zod";
import { sceneBase } from "../../shared/sceneBase";

// A scene that shows one AI picture with a slow camera move.
export const pictureSceneSchema = sceneBase.extend({
  type: z.literal("picture"),
  // What the picture shows. The recipe's pictureStyle and character description are added in front.
  prompt: z.string(),
  // How the "camera" moves over the picture.
  move: z.enum(["zoom-in", "zoom-out", "pan-left", "pan-right", "shake"]).default("zoom-in"),
  // Added by tools/prepare.py: the picture file under engine/public.
  image: z.string().optional(),
});

export type PictureSceneData = z.infer<typeof pictureSceneSchema>;
