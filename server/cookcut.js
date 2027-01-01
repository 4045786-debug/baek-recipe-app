/**
 * CookCut Engine (ported from inspiriflow/cookcut)
 * - Segment planner (plan_segments.py equivalent)
 * - Fixed Chef Avatar & Kitchen Continuity Bible
 * - Visual beats & Google Flow / Veo 3.1 + Seedance 2.0 prompt generator
 */

export const MODEL_PRESETS = {
  'google-flow-veo31': {
    id: 'google-flow-veo31',
    label: 'Google Flow / Veo 3.1',
    maxSeconds: 8,
    minSeconds: 4,
    allowedDurations: [4, 6, 8],
    aspectRatio: '9:16',
    estimatedCostPerSecondUsd: 0.35,
  },
  'seedance-2.0': {
    id: 'seedance-2.0',
    label: 'Seedance 2.0',
    maxSeconds: 15,
    minSeconds: 4,
    allowedDurations: [4, 5, 6, 8, 10, 12, 15],
    aspectRatio: '9:16',
    estimatedCostPerSecondUsd: 0.12,
  },
};

export const CHEF_AND_KITCHEN_BIBLE = {
  chefAvatar:
    'Korean home chef in a crisp charcoal-gray linen apron over a clean white cotton crew-neck tee (hands and forearms in frame, no face)',
  kitchenEnvironment:
    'Warm modern Korean kitchen with light oak countertop, matte black induction stove, stainless steel prep bowls, warm side lighting from the left, shallow depth of field, 9:16 vertical',
  audioStyle:
    'Crisp natural cooking sounds (knife on wooden board, oil sizzle, pan stir, faint kitchen ambience). No background music, no spoken dialogue.',
  avoid:
    'faces, readable text or watermarks, extra hands, morphing utensils, dish or plate changing color between cuts',
};

/**
 * Port of cookcut/scripts/plan_segments.py
 * Splits a target video length into the fewest valid clips for the chosen model.
 */
export function planSegments(totalSeconds, modelId = 'google-flow-veo31') {
  const preset = MODEL_PRESETS[modelId] || MODEL_PRESETS['google-flow-veo31'];
  const vals = [...preset.allowedDurations]
    .filter((v) => v <= preset.maxSeconds && v >= preset.minSeconds)
    .sort((a, b) => a - b);

  if (vals.length === 0) {
    throw new Error(`No allowed durations for model ${modelId}`);
  }

  let bestCombo = null;
  let actual = 0;

  if (totalSeconds <= vals[0]) {
    bestCombo = [vals[0]];
    actual = vals[0];
  } else {
    const desc = [...vals].sort((a, b) => b - a);
    const maxClips = Math.ceil(totalSeconds / vals[0]) + 1;

    for (let n = 1; n <= maxClips; n += 1) {
      const candidates = [];
      generateCombinationsWithReplacement(desc, n, 0, [], (combo) => {
        const sum = combo.reduce((a, b) => a + b, 0);
        const diff = sum - totalSeconds;
        const spread = Math.max(...combo) - Math.min(...combo);
        candidates.push({
          absDiff: Math.abs(diff),
          isShort: diff < 0,
          spread,
          combo: [...combo],
          actual: sum,
        });
      });

      const reachable = candidates.filter((c) => c.actual >= totalSeconds);
      if (reachable.length > 0) {
        reachable.sort((a, b) => a.absDiff - b.absDiff || a.spread - b.spread);
        let chosen = reachable[0];
        const near = [...candidates].sort(
          (a, b) =>
            a.absDiff - b.absDiff ||
            Number(a.isShort) - Number(b.isShort) ||
            a.spread - b.spread,
        )[0];
        if (near.absDiff < chosen.absDiff && near.absDiff <= 1) {
          chosen = near;
        }
        bestCombo = chosen.combo;
        actual = chosen.actual;
        break;
      }
    }
  }

  let t = 0;
  const clips = bestCombo.map((seconds, idx) => {
    const clip = {
      clip: idx + 1,
      seconds,
      start: t,
      end: t + seconds,
    };
    t += seconds;
    return clip;
  });

  return {
    modelId: preset.id,
    modelLabel: preset.label,
    aspectRatio: preset.aspectRatio,
    targetSeconds: totalSeconds,
    actualSeconds: actual,
    difference: actual - totalSeconds,
    clipCount: clips.length,
    estimatedCostUsd: Number((actual * preset.estimatedCostPerSecondUsd).toFixed(2)),
    clips,
  };
}

function generateCombinationsWithReplacement(arr, len, startIdx, current, onEmit) {
  if (current.length === len) {
    onEmit(current);
    return;
  }
  for (let i = startIdx; i < arr.length; i += 1) {
    current.push(arr[i]);
    generateCombinationsWithReplacement(arr, len, i, current, onEmit);
    current.pop();
  }
}

const CAMERA_MOVES = [
  'Overhead static close-up',
  '45-degree slow push-in',
  'Side-angle macro tracking',
  '45-degree gentle orbit',
  'Overhead hero hold with subtle push-in',
];

function formatIngredientList(ingredients = [], maxItems = 6) {
  return ingredients
    .slice(0, maxItems)
    .map((ing) => (ing.amount ? `${ing.name} (${ing.amount})` : ing.name))
    .join(', ');
}

function condenseStepToVisualBeat(stepText, index, totalScenes, recipe) {
  const clean = (stepText || '').replace(/\s+/g, ' ').trim();
  const shortSubtitle =
    clean.length > 84 ? `${clean.slice(0, 81).trimEnd()}...` : clean;

  if (index === totalScenes - 1) {
    return {
      visualAction: `Final plating of ${recipe.shortTitle || recipe.title}: ${clean} Landing cleanly on the finished hero dish matching the reference thumbnail.`,
      subtitleText: shortSubtitle || `Plate and serve ${recipe.shortTitle || recipe.title}.`,
    };
  }

  return {
    visualAction: clean,
    subtitleText: shortSubtitle,
  };
}

/**
 * Distribute recipe steps evenly across planned clip count.
 */
function groupStepsForClips(steps = [], clipCount) {
  if (!steps.length) {
    return Array.from({ length: clipCount }, (_, i) => `Prepare and cook step ${i + 1}`);
  }
  const groups = [];
  for (let i = 0; i < clipCount; i += 1) {
    const startIdx = Math.floor((i * steps.length) / clipCount);
    const endIdx = Math.floor(((i + 1) * steps.length) / clipCount);
    const slice = steps.slice(startIdx, Math.max(startIdx + 1, endIdx));
    groups.push(slice.join(' '));
  }
  return groups;
}

/**
 * Build Continuity Bible + Google Flow / Veo 3.1 compatible scene prompts for a recipe.
 */
export function buildCookCutPlan(recipe, options = {}) {
  const targetSeconds = Number(options.targetSeconds) || 24;
  const modelId = options.modelId || 'google-flow-veo31';
  const segmentPlan = planSegments(targetSeconds, modelId);

  const keyIngredients = formatIngredientList(recipe.ingredients, 7);
  const continuityBible = [
    `Dish: ${recipe.title} featuring ${keyIngredients}.`,
    `Chef: ${CHEF_AND_KITCHEN_BIBLE.chefAvatar}.`,
    `Kitchen: ${CHEF_AND_KITCHEN_BIBLE.kitchenEnvironment}.`,
    `Reference thumbnail: ${recipe.thumbnail || 'local recipe thumbnail'}.`,
  ].join(' ');

  const groupedSteps = groupStepsForClips(recipe.steps, segmentPlan.clipCount);

  const scenes = segmentPlan.clips.map((clip, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === segmentPlan.clipCount - 1;
    const camera = isLast
      ? CAMERA_MOVES[CAMERA_MOVES.length - 1]
      : CAMERA_MOVES[idx % (CAMERA_MOVES.length - 1)];

    const { visualAction, subtitleText } = condenseStepToVisualBeat(
      groupedSteps[idx],
      idx,
      segmentPlan.clipCount,
      recipe,
    );

    const handoffFrame = isLast
      ? `Hero shot of finished ${recipe.shortTitle || recipe.title} in a clean ceramic dish on the light oak counter, matching the reference thumbnail exactly.`
      : `Clean mid-cook transition frame on the induction stove / prep counter ready for Scene ${idx + 2}.`;

    const flowPrompt =
      modelId === 'seedance-2.0'
        ? [
            `[Reference: attach ${recipe.thumbnail || 'reference thumbnail'} as style/consistency reference]`,
            `Continuity: ${continuityBible}`,
            '',
            `Multi-shot, ${clip.seconds}s, ${segmentPlan.aspectRatio}.`,
            `Shot 1 (0–${clip.seconds}s): ${camera}. ${visualAction}`,
            `Ends on: ${handoffFrame}`,
            `Audio: ${CHEF_AND_KITCHEN_BIBLE.audioStyle}`,
            `Avoid: ${CHEF_AND_KITCHEN_BIBLE.avoid}.`,
          ].join('\n')
        : [
            `Continuity: ${continuityBible}`,
            '',
            `${camera} for ${clip.seconds} seconds (${segmentPlan.aspectRatio}): ${visualAction}`,
            `The clip ends on: ${handoffFrame}`,
            `Audio: ${CHEF_AND_KITCHEN_BIBLE.audioStyle}`,
            `Avoid: ${CHEF_AND_KITCHEN_BIBLE.avoid}.`,
          ].join('\n');

    return {
      sceneIndex: idx + 1,
      clip: clip.clip,
      seconds: clip.seconds,
      start: clip.start,
      end: clip.end,
      camera,
      visualAction,
      subtitleText,
      handoffFrame,
      firstFrameHint: isFirst
        ? 'Fresh prep counter with measured ingredients'
        : `Last frame of Scene ${idx}`,
      lastFrameHint: isLast
        ? `Reference thumbnail (${recipe.thumbnail})`
        : `Handoff frame for Scene ${idx + 2}`,
      flowPrompt,
      apiPayload: {
        model: modelId === 'google-flow-veo31' ? 'veo-3.1-generate-preview' : modelId,
        prompt: flowPrompt,
        durationSeconds: clip.seconds,
        aspectRatio: segmentPlan.aspectRatio,
        referenceImage: recipe.thumbnail || null,
      },
    };
  });

  return {
    recipeId: recipe.id,
    recipeTitle: recipe.title,
    thumbnail: recipe.thumbnail,
    youtubeUrl: recipe.youtubeUrl,
    ingredientsSummary: keyIngredients,
    continuityBible,
    segmentPlan,
    scenes,
    generatedAt: new Date().toISOString(),
  };
}
