import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import { buildCookCutPlan, MODEL_PRESETS } from './cookcut.js';
import {
  PUBLIC_VIDEOS_DIR,
  WORKSPACE_DIR,
  generateFullRecipeVideo,
  regenerateSingleScene,
} from './videoPipeline.js';
import {
  deleteVideoEntry,
  getVideoEntry,
  readRegistry,
  upsertVideoEntry,
} from './videoRegistry.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// Load server-only environment variables (.env is never exposed to the client)
dotenv.config({ path: path.join(ROOT, '.env') });

const RECIPES_PATH = path.join(ROOT, 'src', 'data', 'recipes.json');
const PORT = Number(process.env.VIDEO_SERVER_PORT || 3001);

function loadRecipes() {
  const raw = fs.readFileSync(RECIPES_PATH, 'utf8');
  return JSON.parse(raw);
}

function findRecipeById(recipeId) {
  const recipes = loadRecipes();
  return recipes.find((r) => r.id === recipeId) || null;
}

const app = express();
app.use(express.json({ limit: '2mb' }));

// Serve generated videos statically so both direct backend and Vite proxy work seamlessly
if (!fs.existsSync(PUBLIC_VIDEOS_DIR)) {
  fs.mkdirSync(PUBLIC_VIDEOS_DIR, { recursive: true });
}
app.use('/videos', express.static(PUBLIC_VIDEOS_DIR));

app.get('/api/health', (_req, res) => {
  const hasApiKey = Boolean(process.env.VIDEO_API_KEY || process.env.GEMINI_API_KEY);
  res.json({
    ok: true,
    hasApiKey,
    models: Object.values(MODEL_PRESETS),
  });
});

app.get('/api/videos/registry', (_req, res) => {
  const registry = readRegistry();
  const hasApiKey = Boolean(process.env.VIDEO_API_KEY || process.env.GEMINI_API_KEY);
  res.json({ hasApiKey, registry });
});

app.get('/api/videos/:recipeId/subtitles', (req, res) => {
  const srtPath = path.join(WORKSPACE_DIR, req.params.recipeId, 'subtitles.srt');
  if (!fs.existsSync(srtPath)) {
    return res.status(404).json({ error: 'Subtitles not found for this recipe' });
  }
  res.type('text/plain; charset=utf-8').send(fs.readFileSync(srtPath, 'utf8'));
});

/**
 * Step 1 (0 cost): Generate CookCut segment plan + Continuity Bible + Google Flow prompts
 */
app.post('/api/videos/plan', (req, res) => {
  const { recipeId, targetSeconds = 24, modelId = 'google-flow-veo31' } = req.body || {};
  if (!recipeId) {
    return res.status(400).json({ error: 'recipeId is required' });
  }
  const recipe = findRecipeById(recipeId);
  if (!recipe) {
    return res.status(404).json({ error: `Recipe ${recipeId} not found` });
  }

  const plan = buildCookCutPlan(recipe, { targetSeconds, modelId });
  const existing = getVideoEntry(recipeId);
  const entry = upsertVideoEntry(recipeId, {
    recipeId,
    recipeTitle: recipe.title,
    status: existing?.status || 'planned',
    plan,
  });

  res.json({
    entry,
    hasApiKey: Boolean(process.env.VIDEO_API_KEY || process.env.GEMINI_API_KEY),
  });
});

/**
 * Step 2: Generate scene clips + FFmpeg assembly + English subtitles
 * - Prevents duplicate generation unless force === true
 * - Requires costApproved === true when mode === 'official'
 */
app.post('/api/videos/generate', async (req, res) => {
  try {
    const {
      recipeId,
      mode = 'dummy',
      costApproved = false,
      force = false,
      targetSeconds = 24,
      modelId = 'google-flow-veo31',
    } = req.body || {};

    if (!recipeId) {
      return res.status(400).json({ error: 'recipeId is required' });
    }
    const recipe = findRecipeById(recipeId);
    if (!recipe) {
      return res.status(404).json({ error: `Recipe ${recipeId} not found` });
    }

    const existing = getVideoEntry(recipeId);
    const existingVideoFile = path.join(PUBLIC_VIDEOS_DIR, `${recipeId}.mp4`);
    if (
      !force &&
      existing &&
      (existing.status === 'generated' || existing.status === 'registered') &&
      fs.existsSync(existingVideoFile)
    ) {
      return res.status(409).json({
        error: 'A generated video already exists for this recipe (duplicate prevented). Use force: true or regenerate a single scene.',
        entry: existing,
      });
    }

    if (mode === 'official' && !costApproved) {
      return res.status(400).json({
        error: 'Explicit cost approval (costApproved: true) is required before running paid official API generation.',
      });
    }

    const plan = existing?.plan || buildCookCutPlan(recipe, { targetSeconds, modelId });
    const result = await generateFullRecipeVideo(plan, { mode });

    const entry = upsertVideoEntry(recipeId, {
      recipeId,
      recipeTitle: recipe.title,
      status: 'generated',
      mode,
      videoUrl: result.videoUrl,
      srtUrl: result.srtUrl,
      plan,
      sceneVariants: {},
    });

    res.json({ entry });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Regenerate a single scene clip and re-assemble the video via FFmpeg
 */
app.post('/api/videos/regenerate-scene', async (req, res) => {
  try {
    const { recipeId, sceneIndex, mode = 'dummy', costApproved = false } = req.body || {};
    if (!recipeId || !sceneIndex) {
      return res.status(400).json({ error: 'recipeId and sceneIndex are required' });
    }
    if (mode === 'official' && !costApproved) {
      return res.status(400).json({
        error: 'Explicit cost approval (costApproved: true) is required for official API scene regeneration.',
      });
    }

    const existing = getVideoEntry(recipeId);
    if (!existing?.plan) {
      return res.status(404).json({ error: 'No existing plan found for this recipe. Generate a plan first.' });
    }

    const prevVariants = existing.sceneVariants || {};
    const nextSeed = (prevVariants[sceneIndex] || 0) + 1;
    const result = await regenerateSingleScene(existing.plan, sceneIndex, {
      mode,
      variantSeed: nextSeed,
    });

    const entry = upsertVideoEntry(recipeId, {
      status: 'generated',
      mode,
      videoUrl: result.videoUrl,
      srtUrl: result.srtUrl,
      sceneVariants: {
        ...prevVariants,
        [sceneIndex]: nextSeed,
      },
    });

    res.json({ entry });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Approve & register completed video so it appears on the recipe detail page
 */
app.post('/api/videos/register', (req, res) => {
  const { recipeId, registered = true } = req.body || {};
  if (!recipeId) {
    return res.status(400).json({ error: 'recipeId is required' });
  }
  const existing = getVideoEntry(recipeId);
  if (!existing || !existing.videoUrl) {
    return res.status(404).json({ error: 'No generated video found to register for this recipe.' });
  }

  const entry = upsertVideoEntry(recipeId, {
    status: registered ? 'registered' : 'generated',
    registeredAt: registered ? new Date().toISOString() : null,
  });

  res.json({ entry });
});

app.delete('/api/videos/:recipeId', (req, res) => {
  const { recipeId } = req.params;
  const videoFile = path.join(PUBLIC_VIDEOS_DIR, `${recipeId}.mp4`);
  if (fs.existsSync(videoFile)) {
    fs.unlinkSync(videoFile);
  }
  const workDir = path.join(WORKSPACE_DIR, recipeId);
  if (fs.existsSync(workDir)) {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
  deleteVideoEntry(recipeId);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`[baek-video-server] listening on http://localhost:${PORT}`);
});
