import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const THUMB_DIR = path.join(ROOT, 'public', 'images', 'thumbnails');
const RECIPES_PATH = path.join(ROOT, 'src', 'data', 'recipes.json');
const VALID_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const EXT_PRIORITY = ['.jpg', '.jpeg', '.png', '.webp'];

/**
 * Scan public/images/thumbnails/ for [recipeId].(jpg|jpeg|png|webp) files
 * and update matching recipes' thumbnail paths in src/data/recipes.json.
 */
function main() {
  if (!fs.existsSync(THUMB_DIR)) {
    fs.mkdirSync(THUMB_DIR, { recursive: true });
    console.log(`Created directory: ${THUMB_DIR}`);
    console.log('No thumbnail files found yet.');
    return;
  }

  const files = fs
    .readdirSync(THUMB_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => VALID_EXTS.has(path.extname(name).toLowerCase()));

  if (files.length === 0) {
    console.log(`No image files found in ${THUMB_DIR}`);
    return;
  }

  // Map recipeId (filename without extension) -> preferred filename
  const fileById = new Map();
  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    const stem = path.basename(file, path.extname(file));
    const prev = fileById.get(stem);
    if (!prev || EXT_PRIORITY.indexOf(ext) < EXT_PRIORITY.indexOf(path.extname(prev).toLowerCase())) {
      fileById.set(stem, file);
    }
  }

  const recipes = JSON.parse(fs.readFileSync(RECIPES_PATH, 'utf8'));
  let updatedCount = 0;
  let unchangedCount = 0;
  const matchedIds = new Set();

  for (const recipe of recipes) {
    const matchedFile =
      fileById.get(recipe.id) || (recipe.youtubeId ? fileById.get(recipe.youtubeId) : null);
    if (!matchedFile) {
      continue;
    }

    const matchedKey = fileById.has(recipe.id) ? recipe.id : recipe.youtubeId;
    matchedIds.add(matchedKey);
    const nextThumb = `/images/thumbnails/${matchedFile}`;

    if (recipe.thumbnail === nextThumb) {
      unchangedCount += 1;
    } else {
      recipe.thumbnail = nextThumb;
      updatedCount += 1;
      console.log(`Updated: ${recipe.id} (${recipe.title}) -> ${nextThumb}`);
    }
  }

  const unmatchedFiles = [...fileById.entries()]
    .filter(([stem]) => !matchedIds.has(stem))
    .map(([, file]) => file);

  if (updatedCount > 0) {
    fs.writeFileSync(RECIPES_PATH, `${JSON.stringify(recipes, null, 2)}\n`, 'utf8');
  }

  console.log('\n--- Summary ---');
  console.log(`Scanned images : ${files.length}`);
  console.log(`Updated        : ${updatedCount}`);
  console.log(`Already synced : ${unchangedCount}`);
  console.log(`Unmatched      : ${unmatchedFiles.length}`);
  if (unmatchedFiles.length > 0) {
    console.log('Unmatched files:', unmatchedFiles.join(', '));
  }
}

main();
