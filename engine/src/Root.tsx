import React from "react";
import { Composition, getInputProps, type CalculateMetadataFunction } from "remotion";
import osiTest from "../../recipes/osi-test.json";
import { recipeSchema, type Recipe } from "./recipe";
import { FPS, sceneFrames } from "./shared/sceneBase";
import { Video } from "./Video";
import { Promo, PROMO_FRAMES } from "./promo/Promo";

// The video's length is the sum of its scenes' lengths.
const calcMetadata: CalculateMetadataFunction<Recipe> = ({ props }) => ({
  durationInFrames: props.scenes.reduce((sum, s) => sum + sceneFrames(s.seconds), 0),
});

// Remotion fills in any setting a recipe leaves out from defaultProps. So when a recipe is passed in,
// it becomes the defaults itself; the OSI example is only used to preview with no recipe.
const input = getInputProps();
const defaults = recipeSchema.parse(Object.keys(input).length ? input : osiTest);

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="Video"
      component={Video}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={FPS * 20}
      schema={recipeSchema}
      defaultProps={defaults}
      calculateMetadata={calcMetadata}
    />
    {/* The wide video about this project, for the owner's portfolio site. Takes no recipe. */}
    <Composition id="Promo" component={Promo} width={1920} height={1080} fps={FPS} durationInFrames={PROMO_FRAMES} />
  </>
);
