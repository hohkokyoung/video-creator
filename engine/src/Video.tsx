import { Audio } from "@remotion/media";
import React from "react";
import { AbsoluteFill, Sequence, Series, staticFile } from "remotion";
import type { Recipe } from "./recipe";
import { blocks } from "./scenes/registry";
import { Background } from "./shared/Background";
import { Banner } from "./shared/Banner";
import { CaptionLine } from "./shared/CaptionLine";
import { Counter } from "./shared/Counter";
import { FPS, sceneFrames } from "./shared/sceneBase";
import { StoryLine } from "./shared/StoryLine";
import { makeTheme } from "./shared/theme";
import { TitleBar } from "./shared/TitleBar";
import { WordCaptions } from "./shared/WordCaptions";
import { PhraseCaptions } from "./shared/PhraseCaptions";
import { NEWS_CAPTION_TOP } from "./scenes/news/NewsScene";
import { ChannelBadge } from "./shared/ChannelBadge";

// Lays out one video: background, the scenes one after another with their voice, counter and captions,
// and the title on top.
const sound = (name: string) => staticFile(`sound/${name}.wav`);

export const Video: React.FC<Recipe> = (recipe) => {
  const theme = makeTheme(recipe.theme?.accent);
  return (
    <AbsoluteFill>
      <Background theme={theme} />
      <Series>
        {recipe.scenes.map((scene, i) => {
          const block = blocks[scene.type];
          if (!block) throw new Error(`No building block for scene type "${scene.type}"`);
          const Block = block.component;
          // Light scenes get dark text; 3D in space is the exception (white text on the night sky).
          const inSpace = scene.type === "3d" && (scene.set === "space" || scene.set === "globe");
          const dark = Boolean(block.light) && !inSpace;
          // A new step = the counter shows a new number. Only then does it pop and the cut sound play.
          const prevValue = recipe.scenes[i - 1]?.counter?.value;
          const newStep = !scene.counter || scene.counter.value !== prevValue;
          return (
            <Series.Sequence key={i} durationInFrames={sceneFrames(scene.seconds)}>
              <Block scene={scene} recipe={recipe} theme={theme} index={i} />
              {scene.audio && <Audio src={staticFile(scene.audio.src)} />}
              {recipe.cutSound && i > 0 && newStep && <Audio src={sound(recipe.cutSound)} volume={recipe.cutVolume ?? 0.45} />}
              {scene.sfx?.map((fx, k) => (
                <Sequence key={k} from={Math.round(fx.at * FPS)} layout="none">
                  <Audio src={sound(fx.sound)} volume={0.6} />
                </Sequence>
              ))}
              {recipe.badge && scene.type !== "news" && <ChannelBadge text={recipe.badge} />}
              {scene.banner && <Banner text={scene.banner.text} at={scene.banner.at} theme={theme} />}
              {scene.counter && <Counter data={scene.counter} theme={theme} dark={dark} animate={newStep} />}
              {recipe.captions === "story" && scene.say ? (
                <StoryLine text={scene.say} words={scene.audio?.words} theme={theme} dark={dark} />
              ) : recipe.captions === "phrases" && scene.audio ? (
                <PhraseCaptions words={scene.audio.words} theme={theme} top={scene.type === "news" ? NEWS_CAPTION_TOP : undefined}
                  maxWidth={scene.type === "news" ? 820 : undefined}
                />
              ) : recipe.captions === "words" && scene.audio ? (
                <WordCaptions words={scene.audio.words} theme={theme} light={dark} />
              ) : (
                scene.caption && <CaptionLine text={scene.caption} theme={theme} />
              )}
            </Series.Sequence>
          );
        })}
      </Series>
      {recipe.title && <TitleBar title={recipe.title} theme={theme} />}
      {recipe.music && <Audio src={sound(recipe.music.track)} volume={recipe.music.volume} loop />}
    </AbsoluteFill>
  );
};
