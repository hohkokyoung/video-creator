import { z } from "zod";
import { boardDefSchema, boardSceneSchema } from "./scenes/board/schema";
import { diagramDefSchema, diagramSceneSchema } from "./scenes/diagram/schema";
import { newsHeaderSchema, newsSceneSchema } from "./scenes/news/schema";
import { pictureSceneSchema } from "./scenes/picture/schema";
import { threeSceneSchema } from "./scenes/three/schema";

// The recipe: one file per video, written by Claude, read by the engine.
// Each scene's "type" picks the building block that draws it.
const sceneSchema = z.discriminatedUnion("type", [
  diagramSceneSchema,
  pictureSceneSchema,
  threeSceneSchema,
  boardSceneSchema,
  newsSceneSchema,
]);

export const recipeSchema = z
  .object({
    style: z.string(),
    // Wrap words in *stars* to highlight them. Leave out for no title.
    title: z.string().optional(),
    voice: z.boolean().default(false),
    // Which Kokoro voice reads the lines, and how fast (1 = normal).
    narrator: z.object({ name: z.string().optional(), speed: z.number().optional() }).optional(),
    // "line": the scene's caption as one line. "words": the spoken words, a few at a time.
    // "story": the spoken line as an italic sentence under the counter.
    captions: z.enum(["line", "words", "phrases", "story"]).default("line"),
    theme: z.object({ accent: z.string().optional() }).optional(),
    // Background music from engine/public/sound/, looped under the whole video. volume 0–1.
    music: z.object({ track: z.string(), volume: z.number().min(0).max(1).default(0.18) }).optional(),
    // A sound played at every cut between scenes, e.g. "whoosh".
    cutSound: z.string().optional(),
    // How loud the cut sound plays (0–1).
    cutVolume: z.number().min(0).max(1).default(0.45),
    // Allowed length in seconds, e.g. [62, 75]. tools/prepare.py stops with an error if the video is outside it.
    length: z.tuple([z.number(), z.number()]).optional(),
    diagrams: z.record(z.string(), diagramDefSchema).optional(),
    // Smooth tech diagrams for "board" scenes, by name (see scenes/board/schema.ts).
    boards: z.record(z.string(), boardDefSchema).optional(),
    // For picture scenes: the look added to every picture, and the recurring character.
    pictureStyle: z.string().optional(),
    character: z.object({ description: z.string(), seed: z.number().int().optional() }).optional(),
    // Extra Draw Things settings sent with every picture (e.g. { "steps": 4 }). Usually left out.
    pictureSettings: z.record(z.string(), z.unknown()).optional(),
    // For "news" scenes: the top line, brand badge and headline stack drawn on every news scene.
    news: newsHeaderSchema.optional(),
    // The channel's badge on non-news scenes. Filled in by tools/prepare.py from the recipe's "channel".
    badge: z.string().optional(),
    scenes: z.array(sceneSchema).min(1),
  })
  .superRefine((r, ctx) => {
    // News scenes draw their own header where the title, counter and banner would go.
    if (r.scenes.some((s) => s.type === "news")) {
      if (!r.news) ctx.addIssue({ code: "custom", path: ["news"], message: "News scenes need a \"news\" header" });
      if (r.title) ctx.addIssue({ code: "custom", path: ["title"], message: "A video with news scenes can't have a title: the header takes its place" });
      const calm = r.news?.style === "calm";
      if (r.news && !calm && !r.news.stack) ctx.addIssue({ code: "custom", path: ["news", "stack"], message: "The news header needs its headline stack" });
      if (calm && (r.news?.stack || r.news?.figure))
        ctx.addIssue({ code: "custom", path: ["news"], message: "The calm look has no headline stack or figure: use \"tag\"" });
      // Calm: a scene with neither a photo nor a picture card is a bare colour. Two per video at most, never adjacent.
      const bare = r.scenes.flatMap((s, i) => (calm && s.type === "news" && !s.photo && !s.frame ? [i] : []));
      if (bare.length > 2 || bare.some((i, k) => bare[k + 1] === i + 1))
        ctx.addIssue({ code: "custom", path: ["scenes"], message: `Scenes ${bare.map((i) => i + 1).join(", ")} have no picture: at most two may, and not in a row` });
      r.scenes.forEach((s, i) => {
        if (s.type === "news") {
          const bad = (message: string) => ctx.addIssue({ code: "custom", path: ["scenes", i], message: `Scene ${i + 1}: ${message}` });
          if (!calm && s.statements.length) bad("statements are only for the calm look (news.style)");
          if (calm) {
            if (!s.statements.length) bad("a calm scene needs a statement");
            if (s.logo || s.lead || s.hero || s.note || s.items.length || s.logos.length || s.steps.length)
              bad("a calm scene holds only statements, a photo or frame, a credit and a source");
            if (s.photo && s.photo.look !== "clear") bad("calm photos are shown clear");
            s.statements.forEach((st, k) => {
              if (st.text.trim().split(/\s+/).length > 6) bad(`"${st.text}" is over 6 words`);
              if (k > 0 && !st.on) bad(`"${st.text}" needs a cue word ("on")`);
            });
          }
        }
        if (s.type === "news" && (s.counter || s.banner))
          ctx.addIssue({ code: "custom", path: ["scenes", i], message: "News scenes can't have a counter or banner: they sit under the header" });
        // Variety: two scenes in a row never share a backdrop (the same photo, or the same colour).
        const prev = r.scenes[i - 1];
        const backdrop = (x: typeof s) => (x.type === "news" ? x.photo?.src ?? `colour ${x.bg}` : null);
        if (s.type === "news" && prev && backdrop(prev) === backdrop(s))
          ctx.addIssue({ code: "custom", path: ["scenes", i], message: `Scenes ${i} and ${i + 1} share a backdrop (${backdrop(s)}): use a different one` });
      });
    }
    r.scenes.forEach((s, i) => {
      if (s.type === "board") {
        const def = r.boards?.[s.board];
        if (!def) {
          ctx.addIssue({ code: "custom", path: ["scenes", i, "board"], message: `No board named "${s.board}"` });
          return;
        }
        const ids = new Set([
          ...def.nodes.map((n) => n.id),
          ...def.cards.map((c) => c.id),
          ...def.links.map((l) => l.id ?? `${l.from}>${l.to}`),
          ...def.pops.flatMap((p) => [p.id, ...p.items.map((_, j) => `${p.id}#${j}`)]),
          ...(def.visuals ?? []).flatMap((v) => {
            const stages = { grid: v.kind === "grid" ? v.stages.length : 1, patch: 1, calc: 4, poolcalc: 2, dense: 1, features: 1, bars: 2, learn: 2, city: 10, neighbours: 2 }[v.kind];
            return [v.id, ...Array.from({ length: stages }, (_, j) => `${v.id}#${j}`)];
          }),
          ...def.phones.flatMap((p) => [p.id, ...p.screens.map((_, j) => `${p.id}#${j}`)]),
        ]);
        s.steps.forEach((st, k) =>
          [...st.show, ...(st.focus ?? []), ...(st.camera ?? []), ...(st.hide ?? []), ...(st.warn ?? [])].forEach((id) => {
            if (!ids.has(id))
              ctx.addIssue({ code: "custom", path: ["scenes", i, "steps", k], message: `No board piece "${id}"` });
          }),
        );
        return;
      }
      if (s.type !== "diagram") return;
      const def = r.diagrams?.[s.diagram];
      if (!def) {
        ctx.addIssue({ code: "custom", path: ["scenes", i, "diagram"], message: `No diagram named "${s.diagram}"` });
        return;
      }
      const ids = new Set(def.columns.flatMap((c) => c.boxes.map((b) => b.id)));
      s.token?.path.forEach((id, k) => {
        if (!ids.has(id))
          ctx.addIssue({ code: "custom", path: ["scenes", i, "token", "path", k], message: `No box with id "${id}"` });
      });
      if (s.token && s.token.chips.length !== 1 && s.token.chips.length !== s.token.path.length)
        ctx.addIssue({
          code: "custom",
          path: ["scenes", i, "token", "chips"],
          message: "chips needs one entry, or one per stop in path",
        });
    });
  });

export type Recipe = z.infer<typeof recipeSchema>;
