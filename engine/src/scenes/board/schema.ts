import { z } from "zod";
import { sceneBase } from "../../shared/sceneBase";

// A "board": one big tech diagram on paper that builds up while the narrator talks. Pieces appear on
// cue words, arrows draw themselves in, the parts not being talked about fade, and the camera glides
// to whatever is in focus. The board is drawn once in the recipe ("boards") and shared by many scenes,
// so the picture carries on smoothly across scene cuts.
// Coordinates are in board pixels; x and y are the centre of each piece. Lay the board out freely
// (roughly 1000 wide); the camera fits whatever is in focus into the safe part of the screen.

export const ICONS = [
  "phone", "server", "queue", "bucket", "gear", "clock", "database", "user", "chart", "music", "bolt", "none",
] as const;

const node = z.object({
  id: z.string(),
  label: z.string(),
  sub: z.string().optional(),
  icon: z.enum(ICONS).default("none"),
  x: z.number(),
  y: z.number(),
  w: z.number().default(260),
  h: z.number().default(170),
  // box: an outlined box with an icon. tag: a small pill of text (a note like "200M users").
  kind: z.enum(["box", "tag"]).default("box"),
  // The colour of its icon tile and flowing dots. Left out = picked from the palette by position.
  color: z.string().optional(),
});

const link = z.object({
  from: z.string(),
  to: z.string(),
  label: z.string().optional(),
  dashed: z.boolean().optional(),
  // Colours the whole arrow and enlarges its label, e.g. red for an error travelling back.
  color: z.string().optional(),
  // false: the arrow draws itself once and stays still. For things that happen once, not a constant stream.
  flow: z.boolean().optional(),
  // Its id is "from>to" unless given.
  id: z.string().optional(),
});

// A small table of example data, e.g. the events being logged. Rows type in one by one.
const card = z.object({
  id: z.string(),
  title: z.string(),
  x: z.number(),
  y: z.number(),
  w: z.number().default(380),
  cols: z.array(z.string()),
  rows: z.array(z.array(z.string())),
});

// "Show it, don't just say it": a bright pop-up card that pictures what the narrator is naming, e.g. the
// top songs, a big number counting up, a crowd of people, a right-vs-wrong list. Each item comes in on
// its own: by default one after another, or on a cue word if a step shows "<pop id>#<item number>"
// (counted from 0). Hide it again with a step's "hide".
const popItem = z.discriminatedUnion("kind", [
  // A big number that counts up, e.g. { label: "minutes listened", value: 41280 }.
  z.object({ kind: z.literal("stat"), label: z.string(), value: z.number(), prefix: z.string().optional(), suffix: z.string().optional() }),
  // A numbered top list (up to 5), e.g. top songs.
  z.object({ kind: z.literal("rank"), title: z.string().optional(), items: z.array(z.string()).min(1).max(5) }),
  // One line with a tick (ok) or a cross.
  z.object({ kind: z.literal("check"), text: z.string(), ok: z.boolean().default(true) }),
  // Little pills, three to a row.
  z.object({ kind: z.literal("chips"), items: z.array(z.string()).min(1) }),
  // A grid of tiny people filling in, for "millions of users".
  z.object({ kind: z.literal("crowd"), count: z.number().int().min(16).max(240).default(160) }),
  // One big bold line.
  z.object({ kind: z.literal("text"), text: z.string() }),
]);

const pop = z.object({
  id: z.string(),
  title: z.string().optional(),
  // Centre. In board pixels, or screen pixels when pin is "screen" (stays still while the camera moves;
  // use it for a closing recap over the zoomed-out board).
  x: z.number(),
  y: z.number(),
  w: z.number().default(460),
  color: z.string().optional(),
  // Degrees of playful tilt. Left out = a small tilt picked from its id.
  tilt: z.number().optional(),
  pin: z.enum(["board", "screen"]).default("board"),
  items: z.array(popItem).min(1),
});

// A phone mockup running our own music app. It shows one screen at a time; screen 0 is up when the phone
// appears, and a step that shows "<phone id>#<n>" slides screen n in (like stories). Album covers and
// artist photos are drawn from the names, so there are no image files or licences to worry about.
const screen = z.discriminatedUnion("kind", [
  // A big opening line on a bright slide, e.g. "Your 2026\nin music" (\n breaks the line).
  z.object({ kind: z.literal("intro"), text: z.string(), sub: z.string().optional(), color: z.string().optional() }),
  // A top list with album covers.
  z.object({ kind: z.literal("songs"), title: z.string(), items: z.array(z.string()).min(1).max(5), color: z.string().optional() }),
  // A top list of artists: the first big, the rest small.
  z.object({ kind: z.literal("artists"), title: z.string(), items: z.array(z.string()).min(1).max(4), color: z.string().optional() }),
  // A big number counting up, over a little month-by-month bar chart.
  z.object({
    kind: z.literal("stat"),
    title: z.string(),
    value: z.number(),
    suffix: z.string().optional(),
    label: z.string(),
    color: z.string().optional(),
  }),
  // The now-playing screen; the play button gets pressed just after it comes in.
  z.object({ kind: z.literal("player"), song: z.string(), artist: z.string() }),
  // A made-up banking app sending money (no real bank's look). "typing": the amount types in and Send is
  // pressed. "declined": the same form with a red "Transfer declined" sheet popping up. "sent": a green one.
  // Two transfer screens in a row swap without sliding, so the sheet seems to pop over the same form.
  z.object({
    kind: z.literal("transfer"),
    to: z.string(),
    amount: z.number(),
    method: z.string().default("DuitNow Transfer"),
    result: z.enum(["typing", "declined", "sent"]).default("typing"),
    // The result sheet's big line. Left out = "Transfer declined" / "Transfer sent".
    title: z.string().optional(),
    note: z.string().optional(),
  }),
]);

const phone = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  // 1 = 320 × 650 board pixels.
  scale: z.number().default(1),
  screens: z.array(screen).min(1),
});

// Moving pictures for explaining a neural network that looks at images (drawn in Cnn.tsx, real sums in
// cnnMath.ts). A step that shows "<id>#<n>" moves a picture on to stage n; stage 0 is up when it appears.
const at = { id: z.string(), title: z.string(), x: z.number(), y: z.number() };
const gridStage = z.object({
  // cat: photo or pixels. conv: signed (orange +, blue −) or relu (negatives gone).
  look: z.enum(["photo", "pixels", "signed", "relu"]).optional(),
  title: z.string().optional(), // renames the card
  shift: z.number().int().optional(), // the cat moved this many pixels right; maps follow
  box: z.boolean().optional(), // a "cat" detection box
  zoom: z.boolean().optional(), // outlines the piece shown by a "patch"
  hold: z.boolean().optional(), // the window sits where the worked sum is done
  blank: z.boolean().optional(), // an empty map, waiting for the next stage to fill it
  scan: z.boolean().optional(), // the window slides, and the map it makes fills in (same step = in sync)
  poolScan: z.boolean().optional(), // a 2 × 2 window slides over this map
});
const visual = z.discriminatedUnion("kind", [
  // The picture itself, its feature map, or the pooled map.
  z.object({ kind: z.literal("grid"), ...at, of: z.enum(["cat", "conv", "pool"]), size: z.number().optional(), stages: z.array(gridStage).min(1) }),
  // A magnified piece of the cat, as numbers.
  z.object({ kind: z.literal("patch"), ...at }),
  // The worked 3 × 3 sum: #0 kernel, #1 pixels, #2 multiplied, #3 added up.
  z.object({ kind: z.literal("calc"), ...at }),
  // One 2 × 2 block: #0 the four numbers, #1 the biggest kept.
  z.object({ kind: z.literal("poolcalc"), ...at }),
  // Every input wired to every neuron. Works with a step's "warn".
  z.object({ kind: z.literal("dense"), ...at }),
  // What a layer has learned to spot.
  z.object({ kind: z.literal("features"), ...at, of: z.enum(["edges", "parts", "face"]) }),
  // Scores (#0) turned into percentages by softmax (#1).
  z.object({ kind: z.literal("bars"), ...at, items: z.array(z.object({ label: z.string(), score: z.number() })).min(2).max(4) }),
  // A kernel learning: #0 random, #1 training runs.
  z.object({ kind: z.literal("learn"), ...at }),
  // The ride-app city, seen from above (City.tsx): #0 cars driving, #1 a line to every car, #2 hexagon cells and a
  // snapshot, #3 the rider's cell and its ring, #4 the closest car, #5 its way by road,
  // #6 its minutes, #7 the minutes of all 35 cars, #8 the winner, #9 its way and minutes. Made for this one story.
  z.object({ kind: z.literal("city"), ...at }),
  // Why hexagons: #0 a hexagon's six equal steps, #1 a square's longer corner steps.
  z.object({ kind: z.literal("neighbours"), ...at }),
]);

export const boardDefSchema = z.object({
  nodes: z.array(node),
  links: z.array(link).default([]),
  cards: z.array(card).default([]),
  pops: z.array(pop).default([]),
  phones: z.array(phone).default([]),
  visuals: z.array(visual).optional(),
});

// One moment in a scene. on: the spoken word it happens on (the first word starting with this, after the
// previous step's word). at: seconds into the scene instead (−1 in the first scene = already there in frame 1). show: ids that appear (nodes, cards, links as
// "from>to"). focus: ids that stay sharp, everything else fades (left out = keep the last focus; [] = all
// sharp). camera: ids to frame (left out = the focus, or everything shown if there is no focus).
// hide: ids that shrink away (a pop that has said its piece, a box being replaced). warn: boxes that turn
// red and shake, e.g. a database that "would melt".
const step = z.object({
  on: z.string().optional(),
  at: z.number().min(-1).optional(),
  show: z.array(z.string()).default([]),
  hide: z.array(z.string()).optional(),
  warn: z.array(z.string()).optional(),
  focus: z.array(z.string()).optional(),
  camera: z.array(z.string()).optional(),
});

export const boardSceneSchema = sceneBase.extend({
  type: z.literal("board"),
  board: z.string(),
  // A short heading at the top, e.g. "1 · Log every play".
  heading: z.string().optional(),
  steps: z.array(step).default([]),
});

export type BoardDef = z.infer<typeof boardDefSchema>;
export type PopDef = z.infer<typeof pop>;
export type PopItem = z.infer<typeof popItem>;
export type PhoneDef = z.infer<typeof phone>;
export type VisualDef = z.infer<typeof visual>;
export type ScreenDef = z.infer<typeof screen>;
export type BoardSceneData = z.infer<typeof boardSceneSchema>;
