import { z } from "zod";
import { sceneBase } from "../../shared/sceneBase";

export const shotSchema = z.enum([
  "side", "chase", "wide", "face", "feet", "front", "overhead", "passby",
  // Mostly for the other sets: close = near the main thing, low = near the ground looking up,
  // orbit = slowly circling round.
  "close", "low", "orbit",
]);
export type Shot = z.infer<typeof shotSchema>;

// A 3D scene: a blocky character doing something in a simple low-poly set.
export const threeSceneSchema = sceneBase.extend({
  type: z.literal("3d"),
  // Which place to build. More sets get added over time.
  // street: suburban street. space: the Earth turning among stars. ice: snowy pole with a hut and one
  // person in a red parka. equator: palm trees and low buildings. forest: rows of pine trees.
  // ocean: sea, beach and a small town. city-towers: tall blocky towers. bridge: a suspension bridge.
  // Detailed sets (detail/), with shadows. main-street, paris, equator-town, harbour, city: one town in five
  // looks. Actions walk, flung, restart (second jolt), settle (aftermath). Shots wide, close, front, chase,
  // globe: like space but with real continents (spin, stop, restart, none). pole: research station on
  // the ice, a researcher sipping tea (none; shots wide, close, low). woods: pine forest; flung = the wind
  // flattens it west to east, settle = still aftermath with leaves drifting down (shots wide, low, close, overhead).
  // low; paris also orbit (looking up at a jet), equator-town also overhead (the 464 m flight).
  set: z.enum(["street", "space", "ice", "equator", "forest", "ocean", "city-towers", "bridge", "main-street", "paris", "equator-town", "harbour", "city", "globe", "pole", "woods"]).default("street"),
  // What happens. "run" (street only): the character runs along the street at this speed (km/h).
  // Other kinds, by set ("at" = seconds into the scene when the event happens, default 1;
  // "strength" = how wild, 1 = normal, 2 = faster and more things):
  //   street: walk (people walk, cars drive; at = everyone freezes), flung (at = the ground stops and
  //           people, cars and bits fly sideways), settle (the aftermath: wrecks lying about, dust settling),
  //           none (an empty, still street).
  //   space: spin, stop (at = the spin halts with a jolt, clouds carry on), restart (at = spins up again
  //          with a glow ring), none (slow turn, lit from the side: half day, half night).
  //   ice: spin (the person slowly turns round on the spot), none.
  //   equator: flung (at = a wall of dust sweeps across, roofs and palm leaves fly).
  //   forest: flung (at = trees topple one row after another, all the same way).
  //   ocean: flung (at = a giant wave reaches the beach and sweeps over the town).
  //   city-towers: flung (at = towers crack and the upper pieces slide off).
  //   bridge: flung (at = the middle snaps and both halves drop into the water).
  action: z.union([
    z.object({ kind: z.literal("run"), speed: z.number().positive() }),
    z.object({
      kind: z.enum(["walk", "flung", "settle", "spin", "stop", "restart", "none"]),
      at: z.number().min(0).optional(),
      strength: z.number().positive().default(1),
    }),
  ]),
  // Where the camera is. side: beside the runner. chase: behind him, looking up the street.
  // wide: far back and high. face: close-up of his face. feet: close-up of his feet.
  // front: in front of him, he runs toward the camera. overhead: a drone view from above.
  // passby: the camera waits on the sidewalk and he rushes past it.
  shot: shotSchema.default("side"),
  // Several camera angles in one scene, cutting between them. at: seconds into the scene the angle starts.
  // Left out "at" = the scene is split evenly. Overrides "shot".
  shots: z.array(z.object({ shot: shotSchema, at: z.number().min(0).optional() })).optional(),
  // A bus in the near lane. start: metres ahead of the runner when the scene starts (negative = behind).
  bus: z.object({ speed: z.number(), start: z.number() }).optional(),
  // People on the sidewalk. at: metres ahead of the runner when the scene starts.
  // stare: heads follow him. cheer: arms up. fall: knocked over as he passes.
  people: z
    .array(z.object({ at: z.number(), reaction: z.enum(["stare", "cheer", "fall"]).default("stare") }))
    .optional(),
  // smoke: shoes smoke. dust: dust cloud behind him. shirt-rip: shirt tears off a third of the way in.
  // shoes-melt: shoes burn away 40% of the way in. sonic-boom: a shock ring, flash and shake 30% of the way
  // in, then a white vapour cone around him. vapor-cone: the cone only. flash: white flash at the start
  // (in the other sets: at the action's "at"). jolt: the camera shakes hard at the action's "at".
  effects: z
    .array(z.enum(["smoke", "dust", "shirt-rip", "shoes-melt", "sonic-boom", "vapor-cone", "flash", "jolt"]))
    .optional(),
  // Already gone from an earlier scene.
  shirtless: z.boolean().optional(),
  shoeless: z.boolean().optional(),
  // The character's colours. Left out = the default character.
  look: z
    .object({
      shirt: z.string().optional(),
      pants: z.string().optional(),
      skin: z.string().optional(),
      hair: z.string().optional(),
    })
    .optional(),
});

export type ThreeSceneData = z.infer<typeof threeSceneSchema>;
export type RunAction = Extract<ThreeSceneData["action"], { kind: "run" }>;
export type WorldAction = Exclude<ThreeSceneData["action"], { kind: "run" }>;
