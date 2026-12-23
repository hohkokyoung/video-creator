import { z } from "zod";
import { sceneBase } from "../../shared/sceneBase";

// The news look (approved from the still mock-ups in notes/mockups/, made consistent in notes/news-look-v2-plan.md):
// a backdrop (a real photo or a designed colour) fills the screen, a fixed headline stack sits on top, and every
// scene stacks its pieces in the same place, in the same order, each kind of piece in one fixed size.

// Drawn at the top of every news scene: "● MALAYSIA MONEY · 20 DEC 2026" + the brand badge, then the headline
// stack (big white line, yellow line, small orange line). Same size in every scene.
// style "calm" (notes/news-look-v3-calm.md) shows far less: a thin top bar (the topline in the first news scene, then
// the tag), one statement at a time, the picture and the captions. It takes no stack or figure.
export const newsHeaderSchema = z.object({
  style: z.enum(["boxes", "calm"]).default("boxes"),
  topline: z.string(),
  brand: z.string(),
  stack: z.array(z.string()).min(1).max(3).optional(),
  // Calm only: whose word the story is, or its name ("OPENAI'S REPORT, 20 DEC").
  tag: z.string().optional(),
  // The story's key figure ("RM10,000", "EIM1"), drawn huge and faint across colour backdrops. Optional.
  figure: z.string().optional(),
});

const focus = z.tuple([z.number(), z.number()]).default([50, 50]);

// A photo filling the screen behind everything.
const photoSchema = z
  .object({
    // A file under engine/public, e.g. "news/2026-12-20-duitnow-cap/kl-skyline.jpg" (copied there by tools/prepare.py).
    src: z.string(),
    move: z.enum(["zoom-in", "zoom-out", "pan-left", "pan-right", "still"]).default("zoom-in"),
    // The point of the photo to keep in view, in % from the left and top.
    focus,
    // clear: under dark gradients. dim: much darker, for text on top. blur: blurred and dark, behind a frame.
    look: z.enum(["clear", "dim", "blur"]).default("clear"),
  })
  .strict();

// A picture card at the top of the content stack: an outlet's headline screenshot (contain, on white) or a photo
// that must be seen whole, e.g. a sign (cover, cropped around focus). Always 900 × 450.
const frameSchema = z
  .object({
    src: z.string(),
    fit: z.enum(["contain", "cover"]).default("cover"),
    focus,
  })
  .strict();

const markSchema = z.enum(["1", "2", "3", "4", "5", "x", "tick", "warn", "q", "none"]).default("none");

// Marks: numbers, x (✕), tick (✓), warn (!), q (? — a question the next scene answers), none.
// One pill: a full-width box, one line of text, with a round badge on its left (mark).
const itemSchema = z.object({ text: z.string(), mark: markSchema }).strict();

// When pieces come in. on: the first spoken word starting with this, after the last cue (the board's rule).
// show: piece names: "logo", "frame", "source", "logos", "lead", "hero", "note", or "item<n>" (counted from 0).
const stepSchema = z
  .object({
    on: z.string().optional(),
    at: z.number().min(0).optional(),
    show: z.array(z.string()).default([]),
  })
  .strict();

// Calm: one huge short statement at the top. The first is up at the cut; each later one replaces the one before
// on its cue word ("on", found like a step's). Wrap the key words in *stars* to colour them.
const statementSchema = z.object({ text: z.string(), on: z.string().optional() }).strict();

export const newsSceneSchema = sceneBase
  .extend({
    type: z.literal("news"),
    // The fact sheet claims this scene's words rest on (read by tools/factcheck.py).
    claims: z.array(z.string()).default([]),
    // The backdrop: a photo, or else a designed colour (a dark gradient with a drifting dot grid).
    photo: photoSchema.optional(),
    bg: z.enum(["navy", "plum", "teal"]).default("navy"),
    // Small credit line, e.g. "File photo: Bank Negara Malaysia · Wee Hong / CC BY-SA 4.0".
    credit: z.string().optional(),
    // The content stack, top to bottom: "REPORTED BY" + an outlet logo, a frame, a "Source: …" line,
    // logos with a lead line beside them, the hero (the scene's one big statement), pills, a small note.
    // Wrap words in *stars* to colour them. Lead, hero and pills must each fit on one line.
    logo: z.string().optional(),
    frame: frameSchema.optional(),
    source: z.string().optional(),
    logos: z.array(z.string()).default([]),
    lead: z.string().optional(),
    hero: z.object({ text: z.string(), mark: markSchema }).strict().optional(),
    items: z.array(itemSchema).default([]),
    note: z.string().optional(),
    steps: z.array(stepSchema).default([]),
    // Calm scenes hold only these, plus a photo or a frame, a credit and a source.
    statements: z.array(statementSchema).max(2).default([]),
  })
  .strict();

export type NewsHeader = z.infer<typeof newsHeaderSchema>;
export type NewsSceneData = z.infer<typeof newsSceneSchema>;
export type NewsItem = z.infer<typeof itemSchema>;
export type NewsMark = z.infer<typeof markSchema>;
