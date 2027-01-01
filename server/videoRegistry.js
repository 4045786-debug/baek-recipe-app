import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const REGISTRY_PATH = path.join(ROOT, 'server', 'data', 'video-registry.json');

function ensureRegistryFile() {
  const dir = path.dirname(REGISTRY_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(REGISTRY_PATH)) {
    fs.writeFileSync(REGISTRY_PATH, JSON.stringify({}, null, 2), 'utf8');
  }
}

export function readRegistry() {
  ensureRegistryFile();
  const raw = fs.readFileSync(REGISTRY_PATH, 'utf8');
  return JSON.parse(raw || '{}');
}

export function writeRegistry(registry) {
  ensureRegistryFile();
  fs.writeFileSync(REGISTRY_PATH, `${JSON.stringify(registry, null, 2)}\n`, 'utf8');
}

export function getVideoEntry(recipeId) {
  const reg = readRegistry();
  return reg[recipeId] || null;
}

export function upsertVideoEntry(recipeId, patch) {
  const reg = readRegistry();
  const prev = reg[recipeId] || { recipeId };
  reg[recipeId] = {
    ...prev,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  writeRegistry(reg);
  return reg[recipeId];
}

export function deleteVideoEntry(recipeId) {
  const reg = readRegistry();
  delete reg[recipeId];
  writeRegistry(reg);
}
