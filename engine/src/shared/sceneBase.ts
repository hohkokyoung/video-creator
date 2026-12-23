import { z } from "zod";

export const wordSchema = z.object({ text: z.string(), start: z.number(), end: z.number() });
export type Word = z.infer<typeof wordSchema>;

// Fields every scene has, whatever its type. Each building block extends this.
export const sceneBase = z.object({
  // How long the scene lasts. With a voice line, tools/prepare.py fills this in to fit the voice.
  seconds: z.number().positive(),
  // One line shown at the bottom. Wrap words in *stars* to colour them.
  caption: z.string().optional(),
  // What the narrator says during this scene.
  say: z.string().optional(),
  // Added by tools/prepare.py: the voice clip and when each word is spoken.
  audio: z.object({ src: z.string(), words: z.array(wordSchema) }).optional(),
  // A climbing counter at the top, e.g. { kicker: "LAP #3", value: "40 km/h", note: "…", tag: "2× faster every lap" }.
  counter: z
    .object({
      kicker: z.string().optional(),
      value: z.string(),
      note: z.string().optional(),
      tag: z.string().optional(),
    })
    .optional(),
  // Sound effects at set moments: { "sound": "thump", "at": 1.2 } plays sound/thump.wav 1.2 s into the scene.
  sfx: z.array(z.object({ sound: z.string(), at: z.number().min(0) })).optional(),
  // A big call-out that pops in, e.g. { "text": "Follow for part 2", "at": 2.5 }.
  banner: z.object({ text: z.string(), at: z.number().min(0).default(0) }).optional(),
});

export const FPS = 30;

export const sceneFrames = (seconds: number) => Math.round(seconds * FPS);
