import { Audio, Video } from "@remotion/media";
import React from "react";
import { AbsoluteFill, Easing, Freeze, interpolate, Loop, Sequence, staticFile, useCurrentFrame } from "remotion";
import { INK } from "../scenes/board/Pop";
import { FPS } from "../shared/sceneBase";
import { makeTheme } from "../shared/theme";
import data from "./data.json";

// The product ad for this project, for the owner's portfolio site (notes/portfolio-video-plan.md).
// Few words, all huge; the finished videos are the star; every cut lands on a beat of our own music.
// It plays muted and small (about 545 px wide on a desktop, 312 px on a phone). On phones the site's player buttons
// cover the bottom quarter, so nothing that must be read goes below y = 810.
// Clips and data.json come from tools/promo_clips.py.

const ORANGE = "#ee4a22";
const PURPLE = "#6a35e0";
const BLUE = "#1f5cf0";
const RED = "#d42a25";
const GREEN = "#0b8453";
const NIGHT = "#14161b";
const PAPER = "#f4f0e6";
const { font } = makeTheme();

// ---------- the clock: bars of the music (112 beats a minute, tools/sound.py) ----------

const BEAT = 60 / 112;
const BAR = 4 * BEAT;
const S = { hook: 0, topic: 1, make: 2, cue: 4, check: 6, looks: 8, name: 10, end: 11.5 }; // in bars
const at = (bar: number) => bar * BAR;
export const PROMO_FRAMES = Math.round(at(S.end) * FPS);

const VOICE = at(S.cue) + 0.25;
const cueWord = data.words.find((w) => w.text.toLowerCase().startsWith(data.cue.on))!;
const CUE = VOICE + cueWord.start - 0.08; // the engine's own rule (BoardScene.tsx): 0.08 s before the word
const SENTENCE_END = data.words.find((w) => w.text.endsWith("city."))!.end;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const out = Easing.bezier(0.16, 1, 0.3, 1);
const ramp = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], { ...clamp, easing: out });
const useT = () => useCurrentFrame() / FPS;

/** Lands hard: starts big, settles in a quarter second. */
const slam = (t: number, a: number, from = 1.35): React.CSSProperties =>
  t < a ? { opacity: 0 } : { opacity: 1, transform: `scale(${from + (1 - from) * ramp(t, a, a + 0.28)})`, transformOrigin: "0 60%" };

const big = (size: number, color = "#fff"): React.CSSProperties => ({
  fontFamily: font, fontWeight: 800, fontSize: size, lineHeight: 0.98, letterSpacing: "-0.045em", color, whiteSpace: "nowrap",
});

// ---------- the videos ----------

const LENGTH: Record<string, number> = { "ride-lines": 3, street: 2.4, harbour: 3.4, player: 4.5 };

const Clip: React.FC<{ name: string }> = ({ name }) => (
  <Loop durationInFrames={Math.floor((LENGTH[name] ?? 5) * FPS) - 2} layout="none">
    <Video muted src={staticFile(`promo/${name}.mp4`)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
  </Loop>
);

const Upright: React.FC<{ w: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ w, style, children }) => (
  <div
    style={{
      width: w, height: (w * 16) / 9, borderRadius: w * 0.07, overflow: "hidden", position: "absolute", background: PAPER,
      boxShadow: "0 40px 90px rgba(0,0,0,.38), 0 0 0 5px rgba(255,255,255,.95)", ...style,
    }}
  >
    {children}
  </div>
);

/** A leaning wall of finished videos, its columns gliding in opposite directions. */
const Wall: React.FC = () => {
  const t = useT();
  const columns = [
    ["globe", "cat", "songs"],
    ["ride-route", "street", "feature"],
    ["run", "player", "tower"],
  ];
  const w = 330;
  const step = (w * 16) / 9 + 36;
  return (
    <div style={{ position: "absolute", left: 1030, top: -330, transform: "rotate(11deg)" }}>
      {columns.map((names, c) => (
        <div key={c} style={{ position: "absolute", left: c * (w + 36), top: (c % 2 ? -260 : -60) + (c % 2 ? 1 : -1) * t * 95 }}>
          {names.map((n, i) => (
            <Upright key={n} w={w} style={{ top: i * step }}>
              <Clip name={n} />
            </Upright>
          ))}
        </div>
      ))}
    </div>
  );
};

// ---------- scenes (t is seconds into the scene) ----------

const Hook: React.FC = () => (
  <AbsoluteFill style={{ background: NIGHT }}>
    <Wall />
    <AbsoluteFill style={{ background: `linear-gradient(90deg, ${NIGHT} 34%, transparent 62%)` }} />
    <div style={{ position: "absolute", left: 110, top: 270 }}>
      <div style={big(200)}>Topic in.</div>
      <div style={{ ...big(200, "#ff6a3d"), marginTop: 18 }}>Video out.</div>
    </div>
  </AbsoluteFill>
);

const Topic: React.FC = () => {
  const t = useT();
  const words = "Make a video about how ride apps work.".split(" ");
  const go = ramp(t, BEAT * 3.4, BAR);
  return (
    <AbsoluteFill style={{ background: ORANGE, alignItems: "center" }}>
      <div
        style={{
          marginTop: 250, width: 1500, padding: "64px 84px 78px", background: "#fff", borderRadius: "90px 90px 24px 90px", boxSizing: "border-box",
          boxShadow: "0 50px 110px rgba(80,10,0,.35)", transform: `scale(${(0.86 + 0.14 * ramp(t, 0, 0.3)) * (1 + go * 0.12)}) rotate(${-1.5 + t * 0.7}deg)`,
          ...big(142, INK), whiteSpace: "normal", lineHeight: 1.06,
        }}
      >
        {words.map((w, i) => (
          <span key={i} style={{ opacity: ramp(t, i * 0.09, i * 0.09 + 0.12), color: i >= 4 ? ORANGE : INK }}>{w} </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/** One word per half bar, each with its own colour and clip. */
const Make: React.FC = () => {
  const t = useT();
  const hits = [
    { word: "Scripted.", bg: PURPLE, clip: "ride-lines" },
    { word: "Voiced.", bg: BLUE, clip: "player" },
    { word: "Drawn.", bg: ORANGE, clip: "ride-cells" },
    { word: "Captioned.", bg: GREEN, clip: "ride-route" },
  ];
  const i = Math.min(3, Math.floor(t / (2 * BEAT) + 0.001));
  const s = t - i * 2 * BEAT;
  const { word, bg } = hits[i];
  const side = i % 2 ? 1 : -1;
  return (
    <AbsoluteFill style={{ background: bg, perspective: 1800 }}>
      {hits.map((h, k) => (
        // Every clip runs from the start of the scene, so a cut never waits for a clip to load.
        <Upright
          key={h.clip} w={640}
          style={{
            left: 1180, top: -30, opacity: k === i ? 1 : 0,
            transform: `translateX(${(1 - ramp(s, 0, 0.35)) * 260}px) rotateY(${-16 + s * 9}deg) rotateZ(${side * (5 - s * 2)}deg) scale(${1 + s * 0.05})`,
          }}
        >
          <Clip name={h.clip} />
        </Upright>
      ))}
      <div style={{ position: "absolute", left: 100, top: 400, ...big(212), ...slam(s, 0) }}>{word}</div>
    </AbsoluteFill>
  );
};

const Cue: React.FC = () => {
  const t = useT() + at(S.cue);
  const v = t - VOICE;
  const on = t >= CUE;
  const hit = ramp(t, CUE, CUE + 0.3);
  const word = v < 0 ? undefined : [...data.words].reverse().find((w) => v >= w.start - 0.04 && w.start < SENTENCE_END);
  const bars = data.loudness.slice(0, Math.ceil((SENTENCE_END / data.seconds) * data.loudness.length));
  const W = 1010;
  return (
    <AbsoluteFill style={{ background: on ? BLUE : NIGHT }}>
      <div style={{ position: "absolute", left: 110, top: 96, ...big(112) }}>Right on cue.</div>
      <div style={{ position: "absolute", left: 104, top: 300, height: 240, ...big(232), color: word === cueWord ? "#ffd21f" : "#fff" }}>
        {(word ?? data.words[0]).text}
      </div>
      <svg width={W} height={220} style={{ position: "absolute", left: 110, top: 580 }}>
        {bars.map((l, i) => {
          const sec = (i / data.loudness.length) * data.seconds;
          const h = 14 + l * 200;
          const cue = sec >= cueWord.start - 0.03 && sec < cueWord.end;
          return (
            <rect key={i} x={(i / bars.length) * W} y={110 - h / 2} width={10} height={h} rx={5}
              fill={cue ? "#ffd21f" : "#fff"} opacity={cue || v >= sec ? 1 : 0.28} />
          );
        })}
      </svg>
      <Upright w={560} style={{ left: 1240, top: 60, transform: `rotate(${3 - hit * 5}deg) scale(${1 + 0.05 * Math.sin(Math.PI * hit)})` }}>
        {/* Zooms to the card as it lands. */}
        <div style={{ position: "absolute", inset: 0, transformOrigin: "50% 66%", transform: `scale(${1.08 + hit * 0.12})` }}>
          {/* Stands still on its first frame until the voice starts, then runs in step with it. */}
          <Freeze frame={Math.max(0, useCurrentFrame() - Math.round((VOICE - at(S.cue)) * FPS))}>
            <Video muted src={staticFile("promo/ride-start.mp4")} style={{ width: "100%", height: "100%" }} />
          </Freeze>
        </div>
      </Upright>
    </AbsoluteFill>
  );
};

const Check: React.FC = () => {
  const t = useT();
  const blocked = t >= 2 * BEAT;
  const fixed = t >= 5 * BEAT;
  const number = (fixed ? data.check.right : data.check.wrong).split("*")[1];
  const shake = blocked && !fixed ? Math.sin((t - 2 * BEAT) * 60) * 16 * Math.exp(-(t - 2 * BEAT) * 8) : 0;
  const since = fixed ? 5 * BEAT : 2 * BEAT;
  return (
    <AbsoluteFill style={{ background: fixed ? GREEN : blocked ? RED : NIGHT, transform: `translateX(${shake}px) scale(1.02)` }}>
      <div style={{ position: "absolute", left: 110, top: 84 }}>
        <div style={big(136)}>{fixed ? "Right number?" : "Wrong number?"}</div>
        <div style={{ ...big(136), ...(blocked ? slam(t, since) : { opacity: 0 }) }}>{fixed ? "Roll it." : "No video."}</div>
      </div>
      {/* Labelled and struck through for as long as it is wrong: nobody should read it as a fact. */}
      <div style={{ position: "absolute", left: 112, top: 412, ...big(56), fontWeight: 600, letterSpacing: "-0.02em" }}>
        {fixed ? "News check: matches its source" : "News check, test with a wrong number"}
      </div>
      <div style={{ position: "absolute", left: 110, top: 498, background: "#fff", borderRadius: 40, padding: "26px 50px 38px", ...big(190, fixed ? GREEN : RED) }}>
        <span style={{ textDecoration: fixed ? "none" : "line-through", textDecorationThickness: 10 }}>{number}</span>
      </div>
      {!blocked && (
        <svg width={440} height={440} viewBox="0 0 100 100" style={{ position: "absolute", left: 1180, top: 440 }}>
          <circle cx={50} cy={50} r={42} fill="none" stroke="#fff" strokeOpacity={0.2} strokeWidth={8} />
          <circle cx={50} cy={50} r={42} fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" strokeDasharray="70 200" transform={`rotate(${t * 420} 50 50)`} />
        </svg>
      )}
      {blocked && (
        <div style={{ position: "absolute", left: 1180, top: 440 }}>
          <div style={{ ...slam(t, since, 2.2), transformOrigin: "50% 50%" }}>
            <svg width={440} height={440} viewBox="0 0 100 100" style={{ transform: "rotate(-8deg)" }}>
              <circle cx={50} cy={50} r={46} fill="#fff" />
              {fixed ? (
                <path d="M28 52 L44 68 L73 34" fill="none" stroke={GREEN} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <path d="M33 33 L67 67 M67 33 L33 67" stroke={RED} strokeWidth={12} strokeLinecap="round" />
              )}
            </svg>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

/** Two looks, one bar each: a row of videos sweeping past. */
const Looks: React.FC = () => {
  const t = useT();
  const second = t >= BAR;
  const s = second ? t - BAR : t;
  const rows = [
    ["cat", "ride-cells", "dense", "songs", "feature"],
    ["globe", "street", "pole", "tower", "run"],
  ];
  return (
    <AbsoluteFill style={{ background: second ? BLUE : PURPLE, perspective: 1600 }}>
      {rows.map((names, r) => (
        <div
          key={r}
          style={{
            position: "absolute", left: 60, top: 425, opacity: Number(second) === r ? 1 : 0,
            transform: `translateX(${(r ? -760 : 0) + (r ? 1 : -1) * (s * 230 - (1 - ramp(s, 0, 0.5)) * 420)}px) rotateY(${r ? 9 : -9}deg) rotateZ(${r ? 2 : -2}deg)`,
          }}
        >
          {names.map((n, i) => (
            <Upright key={n} w={500} style={{ left: i * 560 }}>
              <Clip name={n} />
            </Upright>
          ))}
        </div>
      ))}
      <div style={{ position: "absolute", left: 100, top: 96, ...big(212), ...slam(s, 0) }}>{second ? "3D worlds." : "Diagrams."}</div>
    </AbsoluteFill>
  );
};

const Name: React.FC = () => {
  const t = useT();
  const fan = ["ride-route", "street", "songs", "globe", "cat"];
  return (
    <AbsoluteFill style={{ background: ORANGE, alignItems: "center" }}>
      <div style={{ marginTop: 170, ...big(250), ...slam(t, 0), transformOrigin: "50% 50%" }}>Video Creator</div>
      <div style={{ marginTop: 34, ...big(100), fontWeight: 700, opacity: ramp(t, BEAT, BEAT + 0.2) }}>Topic in. Video out.</div>
      {fan.map((n, i) => {
        const k = i - 2;
        const p = ramp(t, 0.05 + Math.abs(k) * 0.07, 0.75 + Math.abs(k) * 0.07);
        return (
          <Upright key={n} w={330} style={{ left: 960 - 165 + k * 345, top: 660 + Math.abs(k) * 34 + (1 - p) * 300 - t * 12, transform: `rotate(${k * 5}deg)`, zIndex: 5 - Math.abs(k) }}>
            <Clip name={n} />
          </Upright>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- sound: the project's own music, effects and narrator ----------

const Sound: React.FC = () => {
  const fx = (name: string, sec: number, volume: number) => (
    <Sequence key={`${name}${sec}`} from={Math.max(0, Math.round(sec * FPS))} layout="none">
      <Audio src={staticFile(`sound/${name}.wav`)} volume={volume} />
    </Sequence>
  );
  const end = at(S.end);
  return (
    <>
      <Audio
        src={staticFile("sound/beat.wav")}
        volume={(f) => interpolate(f / FPS, [0, VOICE - 0.2, VOICE, VOICE + SENTENCE_END, VOICE + SENTENCE_END + 0.2, end - 0.6, end], [0.55, 0.55, 0.16, 0.16, 0.55, 0.55, 0], clamp)}
      />
      <Sequence from={Math.round(VOICE * FPS)} durationInFrames={Math.round((SENTENCE_END + 0.08) * FPS)} layout="none">
        <Audio src={staticFile("promo/voice.wav")} />
      </Sequence>
      {[S.topic, S.make, S.cue, S.check, S.looks, S.looks + 1, S.name].map((b) => fx("whoosh", at(b) - 0.12, 0.3))}
      {[0, 2, 4, 6].map((b) => fx("thump", at(S.make) + b * BEAT, 0.35))}
      {fx("pop", CUE, 0.6)}
      {fx("thump", at(S.check) + 2 * BEAT, 0.8)}
      {fx("pop", at(S.check) + 5 * BEAT, 0.7)}
      {fx("thump", at(S.name), 0.5)}
    </>
  );
};

export const Promo: React.FC = () => {
  const scenes: [React.FC, number, number][] = [
    [Hook, S.hook, S.topic],
    [Topic, S.topic, S.make],
    [Make, S.make, S.cue],
    [Cue, S.cue, S.check],
    [Check, S.check, S.looks],
    [Looks, S.looks, S.name],
    [Name, S.name, S.end],
  ];
  return (
    <AbsoluteFill style={{ background: NIGHT, overflow: "hidden" }}>
      {scenes.map(([Scene, a, b], i) => {
        const from = Math.round(at(a) * FPS);
        return (
          <Sequence key={i} from={from} durationInFrames={Math.round(at(b) * FPS) - from}>
            <Scene />
          </Sequence>
        );
      })}
      <Sound />
    </AbsoluteFill>
  );
};
