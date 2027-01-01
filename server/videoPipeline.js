import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

export const WORKSPACE_DIR = path.join(ROOT, 'server', 'workspace');
export const PUBLIC_VIDEOS_DIR = path.join(ROOT, 'public', 'videos');

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function runFfmpeg(args, cwd = ROOT) {
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', ['-y', ...args], {
      cwd,
      windowsHide: true,
    });
    let stderr = '';
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    proc.on('error', (err) => {
      reject(new Error(`Failed to launch ffmpeg: ${err.message}`));
    });
    proc.on('close', (code) => {
      if (code === 0) {
        resolve({ stderr });
      } else {
        reject(new Error(`ffmpeg exited with code ${code}:\n${stderr.slice(-1200)}`));
      }
    });
  });
}

function formatSrtTime(totalSeconds) {
  const ms = Math.round((totalSeconds % 1) * 1000);
  const whole = Math.floor(totalSeconds);
  const s = whole % 60;
  const m = Math.floor(whole / 60) % 60;
  const h = Math.floor(whole / 3600);
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

export function buildSrtContent(scenes) {
  return scenes
    .map((scene, idx) => {
      const start = formatSrtTime(scene.start);
      const end = formatSrtTime(scene.end);
      const text = (scene.subtitleText || `Scene ${scene.sceneIndex}`).replace(/\r?\n/g, ' ').trim();
      return `${idx + 1}\n${start} --> ${end}\n${text}\n`;
    })
    .join('\n');
}

function resolveLocalThumbnail(thumbnailPath) {
  if (!thumbnailPath || !thumbnailPath.startsWith('/')) {
    return null;
  }
  const candidate = path.join(ROOT, 'public', thumbnailPath.replace(/^\/+/, ''));
  return fs.existsSync(candidate) ? candidate : null;
}

const DUMMY_SCENE_TINTS = [
  'eq=brightness=-0.04:saturation=1.08',
  'eq=brightness=-0.02:saturation=1.15',
  'eq=brightness=0.00:saturation=1.12',
  'eq=brightness=0.02:saturation=1.18',
  'eq=brightness=0.04:saturation=1.22',
];

function escapeDrawtext(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]');
}

/**
 * Generate a 0-cost dummy scene clip using FFmpeg (9:16 720x1280, 30fps, H.264 + AAC).
 * Uses the recipe's local .webp thumbnail when available for realistic previewing.
 */
export async function generateDummySceneClip(plan, scene, workDir, variantSeed = 0) {
  ensureDir(workDir);
  const clipPath = path.join(workDir, `scene_${scene.sceneIndex}.mp4`);
  const thumbFile = resolveLocalThumbnail(plan.thumbnail);
  const tint = DUMMY_SCENE_TINTS[(scene.sceneIndex - 1 + variantSeed) % DUMMY_SCENE_TINTS.length];
  const barWidth = Math.round((scene.sceneIndex / Math.max(1, plan.scenes.length)) * 640);

  const filterChain = [
    'scale=720:1280:force_original_aspect_ratio=increase',
    'crop=720:1280',
    tint,
    'drawbox=x=40:y=36:w=640:h=12:color=white@0.25:t=fill',
    `drawbox=x=40:y=36:w=${barWidth}:h=12:color=#ef4452@0.95:t=fill`,
    'format=yuv420p',
  ].join(',');

  if (thumbFile) {
    await runFfmpeg([
      '-loop', '1',
      '-t', String(scene.seconds),
      '-i', thumbFile,
      '-f', 'lavfi',
      '-t', String(scene.seconds),
      '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-vf', filterChain,
      '-r', '30',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-c:a', 'aac',
      '-shortest',
      clipPath,
    ]);
  } else {
    const colors = ['#1f2937', '#374151', '#312e81', '#1e3a8a', '#7c2d12'];
    const bg = colors[(scene.sceneIndex - 1 + variantSeed) % colors.length];
    await runFfmpeg([
      '-f', 'lavfi',
      '-t', String(scene.seconds),
      '-i', `color=c=${bg}:s=720x1280:r=30`,
      '-f', 'lavfi',
      '-t', String(scene.seconds),
      '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-vf', `drawbox=x=40:y=36:w=${barWidth}:h=12:color=#ef4452@0.95:t=fill,format=yuv420p`,
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-c:a', 'aac',
      '-shortest',
      clipPath,
    ]);
  }

  return clipPath;
}

/**
 * Official Video Generation API adapter (Google Veo / Gemini API).
 * API key is read ONLY from server environment variables.
 */
export async function generateOfficialSceneClip(plan, scene, workDir) {
  const apiKey = process.env.VIDEO_API_KEY || process.env.GEMINI_API_KEY || '';
  if (!apiKey) {
    throw new Error(
      'Official Video API key is not configured on the server (.env VIDEO_API_KEY or GEMINI_API_KEY). Use Dummy Mode for free testing or add your server API key.',
    );
  }

  // Adapter endpoint: configurable via VIDEO_API_ENDPOINT; defaults to Google Gemini Veo predictLongRunning
  const endpoint =
    process.env.VIDEO_API_ENDPOINT ||
    `https://generativelanguage.googleapis.com/v1beta/models/${scene.apiPayload.model}:predictLongRunning`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      instances: [{ prompt: scene.flowPrompt }],
      parameters: {
        aspectRatio: scene.apiPayload.aspectRatio,
        durationSeconds: scene.seconds,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Official Video API error (${response.status}): ${errText.slice(0, 400)}`);
  }

  const operation = await response.json();
  throw new Error(
    `Official API operation started (${operation.name || 'pending'}). Async polling adapter ready; configure storage download when key is active.`,
  );
}

/**
 * Concatenate scene clips and burn in English subtitles into public/videos/<recipeId>.mp4
 */
export async function assembleRecipeVideo(plan) {
  ensureDir(PUBLIC_VIDEOS_DIR);
  const workDir = path.join(WORKSPACE_DIR, plan.recipeId);
  ensureDir(workDir);

  const concatListPath = path.join(workDir, 'concat.txt');
  const srtPath = path.join(workDir, 'subtitles.srt');
  const rawMergedPath = path.join(workDir, 'merged_raw.mp4');
  const finalVideoPath = path.join(PUBLIC_VIDEOS_DIR, `${plan.recipeId}.mp4`);

  const concatLines = plan.scenes.map((scene) => `file 'scene_${scene.sceneIndex}.mp4'`);
  fs.writeFileSync(concatListPath, `${concatLines.join('\n')}\n`, 'utf8');
  fs.writeFileSync(srtPath, buildSrtContent(plan.scenes), 'utf8');

  // Step 1: Concatenate all scene clips
  await runFfmpeg(
    ['-f', 'concat', '-safe', '0', '-i', 'concat.txt', '-c', 'copy', rawMergedPath],
    workDir,
  );

  // Step 2: Burn in clean English subtitles using relative path in workDir
  const subtitleFilter =
    "subtitles=subtitles.srt:force_style='FontName=Arial,FontSize=13,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BackColour=&H99000000,BorderStyle=4,Outline=1,Shadow=0,MarginV=34'";

  await runFfmpeg(
    [
      '-i', 'merged_raw.mp4',
      '-vf', subtitleFilter,
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-c:a', 'copy',
      '-movflags', '+faststart',
      finalVideoPath,
    ],
    workDir,
  );

  return {
    videoUrl: `/videos/${plan.recipeId}.mp4`,
    srtUrl: `/api/videos/${plan.recipeId}/subtitles`,
    finalVideoPath,
    srtPath,
  };
}

export async function generateFullRecipeVideo(plan, { mode = 'dummy' } = {}) {
  const workDir = path.join(WORKSPACE_DIR, plan.recipeId);
  ensureDir(workDir);

  for (const scene of plan.scenes) {
    if (mode === 'official') {
      await generateOfficialSceneClip(plan, scene, workDir);
    } else {
      await generateDummySceneClip(plan, scene, workDir, 0);
    }
  }

  return assembleRecipeVideo(plan);
}

export async function regenerateSingleScene(plan, sceneIndex, { mode = 'dummy', variantSeed = 1 } = {}) {
  const scene = plan.scenes.find((s) => s.sceneIndex === Number(sceneIndex));
  if (!scene) {
    throw new Error(`Scene ${sceneIndex} not found in plan`);
  }
  const workDir = path.join(WORKSPACE_DIR, plan.recipeId);
  ensureDir(workDir);

  if (mode === 'official') {
    await generateOfficialSceneClip(plan, scene, workDir);
  } else {
    await generateDummySceneClip(plan, scene, workDir, variantSeed);
  }

  return assembleRecipeVideo(plan);
}
