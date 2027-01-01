import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  Film,
  Heart,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  PLAYLIST_ID,
  RECIPES as BASE_RECIPES,
  getRecipeCategories,
  getYoutubeThumb,
  getYoutubeUrl,
} from './data/recipes';
import AdminVideoStudio from './components/AdminVideoStudio';

const STORAGE_SAVED_KEY = 'baek_recipe_saved_v1';
const STORAGE_CHECKS_KEY = 'baek_recipe_checks_v1';
const STORAGE_OVERRIDES_KEY = 'baek_recipe_overrides_v4';
const PAGE_SIZE = 20;

const MAIN_INGREDIENT_RULES = [
  // Meats & Processed Meats
  { label: 'Beef', keywords: ['beef'], exclude: ['broth', 'bouillon', 'stock'] },
  { label: 'Pork', keywords: ['pork'] },
  { label: 'Chicken', keywords: ['chicken'] },
  { label: 'Duck', keywords: ['duck'] },
  { label: 'Spam', keywords: ['spam'] },
  { label: 'Sausage', keywords: ['sausage'] },
  { label: 'Bacon', keywords: ['bacon'] },
  { label: 'Ham', keywords: ['ham'] },
  // Seafood / Fish / Canned
  { label: 'Squid', keywords: ['squid'] },
  { label: 'Shrimp', keywords: ['shrimp'], exclude: ['salted shrimp'] },
  { label: 'Mackerel', keywords: ['mackerel'] },
  { label: 'Saury', keywords: ['saury'] },
  { label: 'Tuna', keywords: ['tuna'], exclude: ['extract', 'sauce'] },
  { label: 'Fish cake', keywords: ['fish cake'] },
  { label: 'Clams & Mussels', keywords: ['clam', 'mussel'] },
  { label: 'Anchovies', keywords: ['anchov'], exclude: ['sauce', 'broth', 'powder'] },
  { label: 'Pollock', keywords: ['pollock'] },
  { label: 'Hairtail', keywords: ['hairtail'] },
  { label: 'Crab stick', keywords: ['crab'] },
  { label: 'Octopus', keywords: ['octopus'] },
  // Protein & Dairy
  { label: 'Eggs', keywords: ['egg'], exclude: ['eggplant'] },
  { label: 'Soft tofu', keywords: ['soft tofu', 'silken tofu'] },
  { label: 'Tofu', keywords: ['tofu'], exclude: ['soft tofu', 'silken tofu'] },
  { label: 'Cheese', keywords: ['cheese'] },
  // Main Vegetables / Mushrooms / Roots
  { label: 'Sweet potato', keywords: ['sweet potato'] },
  { label: 'Potato', keywords: ['potato'], exclude: ['sweet potato', 'starch'] },
  { label: 'Radish', keywords: ['radish'], exclude: ['radish kimchi', 'pickled radish', 'broth'] },
  { label: 'Napa cabbage', keywords: ['napa cabbage'], exclude: ['kimchi'] },
  { label: 'Kimchi', keywords: ['kimchi'] },
  { label: 'Zucchini', keywords: ['zucchini'] },
  { label: 'Bean sprouts', keywords: ['sprout'] },
  { label: 'Spinach', keywords: ['spinach'] },
  { label: 'Mushrooms', keywords: ['mushroom'] },
  { label: 'Eggplant', keywords: ['eggplant'] },
  { label: 'Cabbage', keywords: ['cabbage'], exclude: ['napa cabbage', 'kimchi'] },
  { label: 'Carrot', keywords: ['carrot'] },
  { label: 'Garlic chives', keywords: ['garlic chive', 'chive'] },
  // Noodles / Rice Cakes / Grains
  { label: 'Rice cake', keywords: ['rice cake'] },
  { label: 'Glass noodles', keywords: ['glass noodle'] },
  { label: 'Ramen', keywords: ['ramen'] },
  { label: 'Pasta', keywords: ['pasta', 'spaghetti'] },
  { label: 'Noodles', keywords: ['noodle'], exclude: ['glass noodle', 'ramen', 'broth'] },
  { label: 'Dumplings', keywords: ['dumpling'] },
  { label: 'Rice', keywords: ['cooked rice', 'steamed rice', 'rice'], exclude: ['rice cake', 'rice wine', 'rice syrup', 'rice water', 'rice flour', 'rice vinegar'] },
];

function extractMainIngredients(ingredients) {
  const found = new Set();
  for (const ing of ingredients || []) {
    const lower = (ing.name || '').toLowerCase();
    if (!lower) continue;
    for (const rule of MAIN_INGREDIENT_RULES) {
      if (rule.exclude && rule.exclude.some((ex) => lower.includes(ex))) {
        continue;
      }
      if (rule.keywords.some((kw) => lower.includes(kw))) {
        found.add(rule.label);
      }
    }
  }
  return Array.from(found);
}

const SEARCH_SYNONYM_GROUPS = [
  ['gyoza', 'dumpling', 'dumplings', 'mandu', 'potsticker', '교자', '만두'],
  ['fried rice', 'bokkeumbap', '볶음밥'],
  ['rice cake', 'rice cakes', 'tteok', 'tteokbokki', 'spicy rice cakes', '떡', '떡볶이'],
  ['pancake', 'pancakes', 'jeon', 'buchimgae', '전', '부침개'],
  ['stew', 'jjigae', '찌개'],
  ['soup', 'guk', 'tang', '국', '탕'],
  ['noodle', 'noodles', 'ramen', 'ramyeon', 'guksu', '면', '라면', '국수'],
  ['spicy pork', 'bulgogi', 'marinated beef', 'jeyuk', '제육', '제육볶음', '불고기'],
  ['gimbap', 'kimbap', 'seaweed rice rolls', '김밥'],
  ['japchae', 'glass noodles', '잡채', '당면'],
  ['sujebi', 'hand-torn noodle soup', '수제비'],
  ['kalguksu', 'knife-cut noodle soup', 'noodle soup', '칼국수'],
  ['braised', 'galbijjim', '조림', '찜', '갈비찜'],
  ['seasoned', 'salad', '무침', '생채', '샐러드', '사라다'],
  ['fried', 'crispy', '튀김', '치킨'],
  ['rolled omelet', '계란말이'],
  ['steamed egg', '계란찜'],
  ['pork', 'pork belly', 'samgyeopsal', '돼지', '돼지고기', '삼겹살'],
  ['beef', '소고기', '쇠고기'],
  ['chicken', '닭', '닭고기'],
  ['squid', '오징어', '진미채'],
  ['shrimp', '새우'],
  ['mackerel', '고등어'],
  ['tuna', '참치'],
  ['saury', '꽁치'],
  ['fish cake', '어묵', '오뎅'],
  ['egg', 'eggs', 'gyeran', '달걀', '계란'],
  ['tofu', 'soft tofu', 'dubu', '두부', '순두부'],
  ['kimchi', 'kkakdugi', 'geotjeori', 'mugeunji', 'dongchimi', 'seokbakji', '김치', '김칫', '깍두기', '겉절이', '묵은지', '동치미', '석박지'],
  ['potato', '감자'],
  ['sweet potato', '고구마'],
  ['radish', '무'],
  ['zucchini', '애호박', '호박'],
  ['garlic chives', '부추'],
  ['bean sprouts', 'soybean sprouts', '콩나물', '숙주'],
  ['sausage', 'vienna sausages', '소시지', '소세지'],
  ['spam', '스팸'],
  ['stir-fry', '볶음'],
];

const KO_DICT_KEYS = Array.from(
  new Set(
    SEARCH_SYNONYM_GROUPS.flat().filter((t) => /[가-힣]/.test(t)),
  ),
).sort((a, b) => b.length - a.length);

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[m][n];
}

function fuzzyMatchTerm(queryNoSpace, text, textNoSpace) {
  if (!queryNoSpace) return false;
  if (textNoSpace.includes(queryNoSpace)) return true;
  if (queryNoSpace.length < 4) return false;

  const maxDist = queryNoSpace.length <= 5 ? 1 : 2;
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9가-힣\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  for (let i = 0; i < words.length; i++) {
    const w1 = words[i];
    if (Math.abs(w1.length - queryNoSpace.length) <= maxDist) {
      if (levenshtein(queryNoSpace, w1) <= maxDist) return true;
    }
    if (i + 1 < words.length) {
      const w2 = words[i] + words[i + 1];
      if (Math.abs(w2.length - queryNoSpace.length) <= maxDist) {
        if (levenshtein(queryNoSpace, w2) <= maxDist) return true;
      }
    }
  }
  return false;
}

function getSynonymsForToken(token) {
  const tLower = token.trim().toLowerCase();
  const tNoSpace = tLower.replace(/\s+/g, '');
  const expanded = new Set([tLower]);

  for (const group of SEARCH_SYNONYM_GROUPS) {
    const matchedGroup = group.some((syn) => {
      const synNoSpace = syn.replace(/\s+/g, '');
      if (tNoSpace === synNoSpace) return true;
      if (!/[가-힣]/.test(tNoSpace) && tNoSpace.length >= 4 && synNoSpace.length >= 4) {
        const maxDist = synNoSpace.length <= 5 ? 1 : 2;
        return levenshtein(tNoSpace, synNoSpace) <= maxDist;
      }
      return false;
    });
    if (matchedGroup) {
      for (const syn of group) expanded.add(syn);
    }
  }
  return Array.from(expanded);
}

function extractSearchConceptGroups(rawQuery) {
  const qLower = rawQuery.trim().toLowerCase();
  const spaceTokens = qLower.split(/\s+/).filter(Boolean);
  const atomicTokens = [];

  for (const tok of spaceTokens) {
    if (/[가-힣]/.test(tok)) {
      let rest = tok;
      const foundInTok = [];
      while (rest.length > 0) {
        const matchKey = KO_DICT_KEYS.find((k) => rest.startsWith(k));
        if (matchKey) {
          foundInTok.push(matchKey);
          rest = rest.slice(matchKey.length);
        } else {
          // Consume 1 char or search next known key
          let nextIdx = rest.length;
          for (const k of KO_DICT_KEYS) {
            const idx = rest.indexOf(k);
            if (idx > 0 && idx < nextIdx) nextIdx = idx;
          }
          const prefix = rest.slice(0, nextIdx).trim();
          if (prefix) foundInTok.push(prefix);
          rest = rest.slice(nextIdx);
        }
      }
      if (foundInTok.length > 0) {
        atomicTokens.push(...foundInTok);
      } else {
        atomicTokens.push(tok);
      }
    } else {
      atomicTokens.push(tok);
    }
  }

  // If the whole query is a single multi-word English phrase in synonym groups (e.g. "fried rice"), keep it as 1 group
  const qNoSpace = qLower.replace(/\s+/g, '');
  const wholeGroupMatch = SEARCH_SYNONYM_GROUPS.some((g) =>
    g.some((syn) => {
      const sNo = syn.replace(/\s+/g, '');
      if (sNo === qNoSpace) return true;
      if (qNoSpace.length >= 5 && sNo.length >= 5) {
        return levenshtein(qNoSpace, sNo) <= (sNo.length <= 5 ? 1 : 2);
      }
      return false;
    }),
  );
  if (wholeGroupMatch) {
    return [getSynonymsForToken(qLower)];
  }

  return atomicTokens.map((tok) => getSynonymsForToken(tok));
}

function scoreRecipeSearch(recipe, rawQuery) {
  const qLower = rawQuery.trim().toLowerCase();
  const qNoSpace = qLower.replace(/\s+/g, '');
  const conceptGroups = extractSearchConceptGroups(rawQuery);

  const titleLower = (recipe.title || '').toLowerCase();
  const shortLower = (recipe.shortTitle || '').toLowerCase();
  const titleText = `${titleLower} ${shortLower}`;
  const titleNoSpace = titleText.replace(/\s+/g, '');

  const koText = (recipe.searchKeywordsKo || '').toLowerCase();
  const koNoSpace = koText.replace(/\s+/g, '');

  const catsText = getRecipeCategories(recipe).join(' ').toLowerCase();
  const catsNoSpace = catsText.replace(/\s+/g, '');

  const ingText = (recipe.ingredients || [])
    .map((i) => `${i.name} ${i.amount}`)
    .join(' ')
    .toLowerCase();
  const ingNoSpace = ingText.replace(/\s+/g, '');

  const bodyText = `${recipe.description || ''} ${(recipe.steps || []).join(' ')}`.toLowerCase();
  const bodyNoSpace = bodyText.replace(/\s+/g, '');

  let score = 0;

  // 1. Direct full-query match on English title or hidden Korean keywords
  if (titleLower.includes(qLower)) score = Math.max(score, 120);
  else if (titleNoSpace.includes(qNoSpace)) score = Math.max(score, 110);
  else if (koNoSpace.includes(qNoSpace)) score = Math.max(score, 105);
  else if (fuzzyMatchTerm(qNoSpace, titleText, titleNoSpace)) score = Math.max(score, 85);

  // 2. Concept group matching (handles compound queries like 김치볶음밥 / 김치 볶음밥)
  let matchedGroupCount = 0;
  for (const terms of conceptGroups) {
    let groupScore = 0;
    for (const term of terms) {
      const tNoSpace = term.replace(/\s+/g, '');
      if (titleNoSpace.includes(tNoSpace)) groupScore = Math.max(groupScore, 80);
      else if (koNoSpace.includes(tNoSpace)) groupScore = Math.max(groupScore, 65);
      else if (catsNoSpace.includes(tNoSpace)) groupScore = Math.max(groupScore, 50);
      else if (ingNoSpace.includes(tNoSpace)) groupScore = Math.max(groupScore, 40);
      else if (bodyNoSpace.includes(tNoSpace)) groupScore = Math.max(groupScore, 20);
    }
    if (groupScore > 0) {
      matchedGroupCount += 1;
      score += groupScore;
    }
  }

  // Strong bonus when ALL compound concepts match (e.g., BOTH 김치 + 볶음밥)
  if (conceptGroups.length > 1 && matchedGroupCount === conceptGroups.length) {
    score += 200;
  }

  // 3. Fallback fuzzy match across ingredients / categories / description
  if (score === 0) {
    if (fuzzyMatchTerm(qNoSpace, catsText, catsNoSpace)) score = 35;
    else if (fuzzyMatchTerm(qNoSpace, ingText, ingNoSpace)) score = 25;
    else if (fuzzyMatchTerm(qNoSpace, bodyText, bodyNoSpace)) score = 15;
  }

  // 4. When searching for "김치" / "kimchi", rank pure kimchi varieties before dishes made with kimchi
  if (score > 0 && (qNoSpace === '김치' || qNoSpace === 'kimchi')) {
    const isKimchiTypeWord = /(kimchi|kkakdugi|geotjeori|dongchimi|seokbakji|김치|겉절이|깍두기|동치미|석박지|나박|파김치|백김치|물김치)/.test(
      `${titleText} ${koText}`,
    );
    const isKimchiDish = /(stew|jjigae|soup|guk|fried rice|bokkeumbap|pancake|jeon|noodle|guksu|ramen|ramyeon|sujebi|kalguksu|gimbap|kimbap|dumpling|mandu|omelet|braised|jjim|stir-fry|bokkeum|duruchigi|bibimbap|salad|찌개|김칫국|김치국|탕|볶음밥|볶음|부침개|국수|라면|수제비|칼국수|김밥|만두|계란말이|김치찜|묵은지찜|조림|지짐|두루치기|비빔밥|무침)/.test(
      `${titleText} ${koText}`,
    );
    if (isKimchiTypeWord && (catsText.includes('kimchi & pickles') || !isKimchiDish)) {
      score += 500;
    }
  }

  return score;
}

function NavHomeIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      {/* House body */}
      <path d="M5.5 13.5V23a1.5 1.5 0 0 0 1.5 1.5h14a1.5 1.5 0 0 0 1.5-1.5v-9.5" fill="#FFFBEB" stroke="#78350F" strokeWidth="1.6" strokeLinejoin="round" />
      {/* Chimney */}
      <rect x="18" y="5.5" width="3" height="5" rx="0.8" fill="#FDBA74" stroke="#78350F" strokeWidth="1.4" />
      {/* Red roof */}
      <path d="M2.8 14L14 4.2 25.2 14" fill="#EF4452" stroke="#991B1B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      {/* Warm wooden door */}
      <rect x="11.5" y="16.5" width="5" height="8" rx="1.2" fill="#D97706" stroke="#78350F" strokeWidth="1.4" />
      <circle cx="15" cy="20.8" r="0.65" fill="#FEF3C7" />
    </svg>
  );
}

function NavSearchIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      {/* Handle */}
      <path d="M18.5 18.5L24 24" stroke="#D97706" strokeWidth="4" strokeLinecap="round" />
      <path d="M18.5 18.5L24 24" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" />
      {/* Glass lens */}
      <circle cx="12.5" cy="12.5" r="7.8" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2" />
      {/* Gloss highlight */}
      <path d="M8.5 10a4.8 4.8 0 0 1 4.2-2.6" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function NavChefIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      {/* Cute chef face */}
      <path d="M8 12.5v4.8a6 6 0 0 0 12 0v-4.8" fill="#FDE68A" stroke="#78350F" strokeWidth="1.6" strokeLinejoin="round" />
      {/* Rosy cheeks */}
      <circle cx="10.2" cy="17.2" r="1.3" fill="#FDA4AF" />
      <circle cx="17.8" cy="17.2" r="1.3" fill="#FDA4AF" />
      {/* Eyes & smile */}
      <circle cx="11.5" cy="15.4" r="0.85" fill="#451A03" />
      <circle cx="16.5" cy="15.4" r="0.85" fill="#451A03" />
      <path d="M12.3 18.5a2.2 2.2 0 0 0 3.4 0" stroke="#78350F" strokeWidth="1.4" strokeLinecap="round" />
      {/* Red chef neckerchief */}
      <path d="M9.5 22.2c1.2 1.6 2.8 2.5 4.5 2.5s3.3-.9 4.5-2.5l-4.5-1.2-4.5 1.2Z" fill="#EF4452" stroke="#991B1B" strokeWidth="1.3" strokeLinejoin="round" />
      {/* Puffy white chef hat */}
      <path d="M7.8 12.5v-1.2a3.3 3.3 0 0 1-1.6-5.8 3.3 3.3 0 0 1 4.6-1.7 3.6 3.6 0 0 1 6.4 0 3.3 3.3 0 0 1 4.6 1.7 3.3 3.3 0 0 1-1.6 5.8v1.2Z" fill="#FFFFFF" stroke="#4B5563" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7.8 12.5h12.4" stroke="#4B5563" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function NavSavedIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path
        d="M14 23.8s-8.5-5.3-8.5-12a5 5 0 0 1 8.5-3.5A5 5 0 0 1 22.5 11.8c0 6.7-8.5 12-8.5 12Z"
        fill="#FB7185"
        stroke="#E11D48"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {/* Glossy highlight */}
      <path d="M8.5 10.6a2.6 2.6 0 0 1 2.2-1.8" stroke="#FFF1F2" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function NavMoreIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect x="3" y="8" width="22" height="12" rx="6" fill="#FFF7ED" stroke="#FDBA74" strokeWidth="1.6" />
      <circle cx="8.5" cy="14" r="2.2" fill="#EF4452" />
      <circle cx="14" cy="14" r="2.2" fill="#F59E0B" />
      <circle cx="19.5" cy="14" r="2.2" fill="#10B981" />
    </svg>
  );
}

function RecipeRow({ recipe, isSaved, adminMode, onSelect, onEdit, readyToCook = false }) {
  const cats = getRecipeCategories(recipe);
  return (
    <div
      className="recipe-row"
      role="button"
      tabIndex={0}
      onClick={() => onSelect(recipe.id)}
      onKeyDown={(e) => e.key === 'Enter' && onSelect(recipe.id)}
    >
      <div className="recipe-row-thumb-wrap">
        <img
          src={getYoutubeThumb(recipe)}
          alt={recipe.shortTitle}
          className="recipe-row-thumb"
          loading="lazy"
        />
      </div>
      <div className="recipe-row-body">
        {readyToCook && (
          <span className="ready-cook-badge">✓ Ready to Cook!</span>
        )}
        <p className="recipe-row-title">{recipe.title}</p>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div className="tag-list-inline">
            {cats.slice(0, 3).map((cat) => (
              <span key={cat} className="tag-muted">
                #{cat}
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            {adminMode && (
              <button
                type="button"
                className="edit-pill-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(recipe);
                }}
              >
                <Pencil size={12} />
                Edit
              </button>
            )}
            {isSaved && <Heart size={15} fill="#ef4452" color="#ef4452" />}
          </div>
        </div>
      </div>
    </div>
  );
}

function LoadMoreButton({ shown, total, onLoadMore }) {
  if (shown >= total) return null;
  const remaining = total - shown;
  const nextBatch = Math.min(PAGE_SIZE, remaining);
  return (
    <div className="load-more-wrap">
      <button type="button" className="load-more-btn" onClick={onLoadMore}>
        Load More (+{nextBatch} · {shown} / {total})
      </button>
    </div>
  );
}

function AdminBar({ adminMode, onToggle, editCount, onExport, onOpenVideoStudio }) {
  return (
    <div className="admin-bar">
      <label className="admin-toggle-label">
        <Shield size={15} color={adminMode ? '#ef4452' : '#6b7280'} />
        <span>Admin Mode</span>
        <button
          type="button"
          role="switch"
          aria-checked={adminMode}
          aria-label="Admin Mode"
          className={`toggle-switch ${adminMode ? 'on' : ''}`}
          onClick={onToggle}
        >
          <span className="toggle-knob" />
        </button>
      </label>

      {adminMode && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" className="export-json-btn" onClick={onOpenVideoStudio}>
            <Film size={13} />
            AI Video Studio
          </button>
          <button type="button" className="export-json-btn" onClick={onExport}>
            <Download size={13} />
            Export JSON{editCount > 0 ? ` (${editCount})` : ''}
          </button>
        </div>
      )}
    </div>
  );
}

function EditRecipeModal({ recipe, onClose, onSave }) {
  const [title, setTitle] = useState(recipe.title || '');
  const [shortTitle, setShortTitle] = useState(recipe.shortTitle || '');
  const [selectedCategories, setSelectedCategories] = useState(() =>
    getRecipeCategories(recipe),
  );
  const [thumbnail, setThumbnail] = useState(getYoutubeThumb(recipe) || '');
  const [ingredients, setIngredients] = useState(
    (recipe.ingredients || []).map((i) => ({ ...i })),
  );
  const [steps, setSteps] = useState([...(recipe.steps || [])]);
  const [uploadError, setUploadError] = useState('');

  const toggleCategory = (catId) => {
    setSelectedCategories((prev) => {
      if (prev.includes(catId)) {
        return prev.length > 1 ? prev.filter((c) => c !== catId) : prev;
      }
      return [...prev, catId];
    });
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 800;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setThumbnail(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => {
        setUploadError('Could not read image file.');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleIngredientChange = (idx, field, val) => {
    setIngredients((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item)),
    );
  };

  const handleStepChange = (idx, val) => {
    setSteps((prev) => prev.map((st, i) => (i === idx ? val : st)));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanedIngredients = ingredients
      .map((i) => ({ name: i.name.trim(), amount: i.amount.trim() }))
      .filter((i) => i.name.length > 0);
    const cleanedSteps = steps.map((s) => s.trim()).filter((s) => s.length > 0);

    const finalCats =
      selectedCategories.length > 0 ? selectedCategories : ['Vegetables'];

    onSave(recipe.id, {
      title: title.trim() || recipe.title,
      shortTitle: shortTitle.trim() || title.trim() || recipe.shortTitle,
      categories: finalCats,
      category: finalCats[0],
      thumbnail: thumbnail.trim() || recipe.thumbnail,
      ingredients: cleanedIngredients,
      steps: cleanedSteps,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit Recipe">
      <div className="modal-sheet">
        <div className="modal-header">
          <h2 className="modal-title">Edit Recipe</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="edit-title">
              Recipe Title
            </label>
            <input
              id="edit-title"
              type="text"
              className="form-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="edit-short-title">
              Short Title (Card Label)
            </label>
            <input
              id="edit-short-title"
              type="text"
              className="form-input"
              value={shortTitle}
              onChange={(e) => setShortTitle(e.target.value)}
            />
          </div>

          <div className="form-group">
            <span className="form-label">
              Categories (Multi-select · {selectedCategories.length} selected)
            </span>
            <div className="edit-cat-grid">
              {CATEGORIES.map((cat) => {
                const checked = selectedCategories.includes(cat.id);
                return (
                  <label
                    key={cat.id}
                    className={`edit-cat-chip ${checked ? 'checked' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategory(cat.id)}
                    />
                    <span>
                      {cat.icon} {cat.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="edit-thumb-url">
              Thumbnail Image (URL or File Upload)
            </label>
            <div className="thumb-preview-box">
              {thumbnail ? (
                <img src={thumbnail} alt="Thumbnail preview" className="thumb-preview-img" />
              ) : (
                <span className="tag-muted">No image</span>
              )}
            </div>
            <input
              id="edit-thumb-url"
              type="text"
              className="form-input"
              placeholder="https://... or /thumbs/..."
              value={thumbnail}
              onChange={(e) => setThumbnail(e.target.value)}
            />
            <label className="file-upload-btn">
              <Upload size={15} />
              Upload Image from Computer
              <input
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />
            </label>
            {uploadError && <p className="form-error">{uploadError}</p>}
          </div>

          <div className="form-group">
            <div className="form-row-head">
              <span className="form-label">Ingredients ({ingredients.length})</span>
              <button
                type="button"
                className="small-add-btn"
                onClick={() => setIngredients((prev) => [...prev, { name: '', amount: '' }])}
              >
                <Plus size={13} /> Add
              </button>
            </div>
            <div className="edit-list">
              {ingredients.map((ing, idx) => (
                <div key={idx} className="edit-ing-row">
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ingredient"
                    value={ing.name}
                    onChange={(e) => handleIngredientChange(idx, 'name', e.target.value)}
                  />
                  <input
                    type="text"
                    className="form-input form-input--amount"
                    placeholder="Amount"
                    value={ing.amount}
                    onChange={(e) => handleIngredientChange(idx, 'amount', e.target.value)}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Remove ingredient"
                    onClick={() =>
                      setIngredients((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 size={15} color="#ef4452" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="form-group">
            <div className="form-row-head">
              <span className="form-label">Instructions ({steps.length})</span>
              <button
                type="button"
                className="small-add-btn"
                onClick={() => setSteps((prev) => [...prev, ''])}
              >
                <Plus size={13} /> Add
              </button>
            </div>
            <div className="edit-list">
              {steps.map((st, idx) => (
                <div key={idx} className="edit-step-row">
                  <span className="step-num">{idx + 1}</span>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    value={st}
                    onChange={(e) => handleStepChange(idx, e.target.value)}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Remove step"
                    onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 size={15} color="#ef4452" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedRecipeId, setSelectedRecipeId] = useState(null);

  const [adminMode, setAdminMode] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState(null);
  const [videoStudioRecipeId, setVideoStudioRecipeId] = useState(null);
  const [videoStudioOpen, setVideoStudioOpen] = useState(false);
  const [videoRegistry, setVideoRegistry] = useState({});
  const [hasVideoApiKey, setHasVideoApiKey] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/videos/registry')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setVideoRegistry(data.registry || {});
          setHasVideoApiKey(Boolean(data.hasApiKey));
        }
      })
      .catch(() => {
        // Backend server optional when viewing static build
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRegistryUpdate = (recipeId, entry) => {
    setVideoRegistry((prev) => {
      const next = { ...prev };
      if (!entry) {
        delete next[recipeId];
      } else {
        next[recipeId] = entry;
      }
      return next;
    });
  };

  const openVideoStudio = (recipeId = null) => {
    setVideoStudioRecipeId(recipeId);
    setVideoStudioOpen(true);
  };

  const [overrides, setOverrides] = useState(() => {
    try {
      localStorage.removeItem('baek_recipe_overrides_v1');
      localStorage.removeItem('baek_recipe_overrides_v2');
      localStorage.removeItem('baek_recipe_overrides_v3');
      return JSON.parse(localStorage.getItem(STORAGE_OVERRIDES_KEY) || '{}');
    } catch {
      return {};
    }
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [fridgeTags, setFridgeTags] = useState(['Pork', 'Kimchi']);
  const [fridgeFilter, setFridgeFilter] = useState('');
  const [fridgeSort, setFridgeSort] = useState('alpha'); // 'freq' | 'alpha'
  const [fridgeExpanded, setFridgeExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [savedIds, setSavedIds] = useState(() => {
    try {
      const firstId = BASE_RECIPES[0]?.id;
      return JSON.parse(
        localStorage.getItem(STORAGE_SAVED_KEY) ||
          JSON.stringify(firstId ? [firstId] : []),
      );
    } catch {
      return [];
    }
  });

  const [checkedMap, setCheckedMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_CHECKS_KEY) || '{}');
    } catch {
      return {};
    }
  });

  const ingredientsRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedIds));
  }, [savedIds]);

  useEffect(() => {
    localStorage.setItem(STORAGE_CHECKS_KEY, JSON.stringify(checkedMap));
  }, [checkedMap]);

  useEffect(() => {
    localStorage.setItem(STORAGE_OVERRIDES_KEY, JSON.stringify(overrides));
  }, [overrides]);

  const recipes = useMemo(
    () =>
      BASE_RECIPES.map((r) =>
        overrides[r.id] ? { ...r, ...overrides[r.id] } : r,
      ),
    [overrides],
  );

  const selectedRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) || null,
    [recipes, selectedRecipeId],
  );

  const featuredRecipes = useMemo(
    () => recipes.filter((r) => r.featured),
    [recipes],
  );

  const recommendedRecipes = useMemo(
    () => recipes.filter((r) => r.recommended),
    [recipes],
  );

  const openRecipe = (id) => {
    setSelectedRecipeId(id);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const openCategory = (catId) => {
    setSelectedRecipeId(null);
    setSelectedCategory(catId);
    setVisibleCount(PAGE_SIZE);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const switchTab = (tab) => {
    setSelectedRecipeId(null);
    setSelectedCategory(null);
    setActiveTab(tab);
    setVisibleCount(PAGE_SIZE);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const toggleSave = (id) => {
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleIngredientCheck = (recipeId, idx) => {
    setCheckedMap((prev) => {
      const current = prev[recipeId] || [];
      const next = current.includes(idx)
        ? current.filter((i) => i !== idx)
        : [...current, idx];
      return { ...prev, [recipeId]: next };
    });
  };

  const toggleFridgeTag = (tag) => {
    setVisibleCount(PAGE_SIZE);
    setFridgeTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const scrollToIngredients = () => {
    ingredientsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const loadMore = () => {
    setVisibleCount((prev) => prev + PAGE_SIZE);
  };

  const handleSaveRecipeEdit = (id, updatedFields) => {
    setOverrides((prev) => ({
      ...prev,
      [id]: updatedFields,
    }));
    setEditingRecipe(null);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(recipes, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'recipes.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const categoryRecipes = useMemo(() => {
    if (!selectedCategory) return [];
    if (selectedCategory === 'ALL_RECOMMENDED') return recommendedRecipes;
    return recipes.filter((r) =>
      getRecipeCategories(r).includes(selectedCategory),
    );
  }, [selectedCategory, recommendedRecipes, recipes]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return recipes;
    return recipes
      .map((r) => ({ recipe: r, score: scoreRecipeSearch(r, q) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.recipe);
  }, [searchQuery, recipes]);

  const allIngredients = useMemo(() => {
    const counts = new Map();
    for (const r of recipes) {
      const mains = extractMainIngredients(r.ingredients);
      for (const norm of mains) {
        counts.set(norm, (counts.get(norm) || 0) + 1);
      }
    }
    const list = Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
    }));
    if (fridgeSort === 'alpha') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      list.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    }
    return list;
  }, [recipes, fridgeSort]);

  const filteredIngredients = useMemo(() => {
    const q = fridgeFilter.trim().toLowerCase();
    const base = q
      ? allIngredients.filter((item) => item.name.toLowerCase().includes(q))
      : allIngredients;
    if (q || fridgeExpanded) return base;
    return base.slice(0, 18);
  }, [allIngredients, fridgeFilter, fridgeExpanded]);

  const fridgeResults = useMemo(() => {
    if (fridgeTags.length === 0) return [];
    return recipes
      .map((r) => {
        const normSet = new Set(extractMainIngredients(r.ingredients));
        const matched = fridgeTags.filter((tag) => normSet.has(tag));
        return {
          recipe: r,
          matchCount: matched.length,
          matched,
          readyToCook: matched.length >= 3,
        };
      })
      .filter((item) => item.matchCount > 0)
      .sort((a, b) => b.matchCount - a.matchCount);
  }, [fridgeTags, recipes]);

  const savedRecipes = useMemo(
    () => recipes.filter((r) => savedIds.includes(r.id)),
    [savedIds, recipes],
  );

  const editCount = Object.keys(overrides).length;

  // Render Detail Screen
  if (selectedRecipe) {
    const isSaved = savedIds.includes(selectedRecipe.id);
    const checkedIndices = checkedMap[selectedRecipe.id] || [];
    const totalIng = selectedRecipe.ingredients.length;

    return (
      <div className="app-viewport">
        <div className="phone-shell">
          <AdminBar
            adminMode={adminMode}
            onToggle={() => setAdminMode((v) => !v)}
            editCount={editCount}
            onExport={handleExportJson}
            onOpenVideoStudio={() => openVideoStudio(selectedRecipe.id)}
          />
          <main className="main-scroll">
            <div className="detail-hero">
              <div className="hero-top-actions">
                <button
                  type="button"
                  className="hero-circle-btn"
                  aria-label="Back"
                  onClick={() => setSelectedRecipeId(null)}
                >
                  <ArrowLeft size={20} />
                </button>
                <div style={{ display: 'flex', gap: 8, pointerEvents: 'auto' }}>
                  {adminMode && (
                    <button
                      type="button"
                      className="hero-circle-btn hero-edit-btn"
                      aria-label="Edit recipe"
                      onClick={() => setEditingRecipe(selectedRecipe)}
                    >
                      <Pencil size={16} />
                      <span>Edit</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="hero-circle-btn"
                    aria-label="Save recipe"
                    onClick={() => toggleSave(selectedRecipe.id)}
                  >
                    <Heart
                      size={20}
                      fill={isSaved ? '#ef4452' : 'none'}
                      color={isSaved ? '#ef4452' : '#111'}
                    />
                  </button>
                </div>
              </div>

              <img
                src={getYoutubeThumb(selectedRecipe)}
                alt={selectedRecipe.shortTitle}
                className="detail-hero-img"
              />
            </div>

            <div className="detail-content">
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                <div className="detail-cat-wrap">
                  {getRecipeCategories(selectedRecipe).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className="detail-category-link"
                      style={{ marginBottom: 0 }}
                      onClick={() => openCategory(cat)}
                    >
                      #{cat}
                    </button>
                  ))}
                </div>
                {adminMode && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="edit-pill-btn"
                      onClick={() => openVideoStudio(selectedRecipe.id)}
                    >
                      <Film size={12} />
                      AI Video
                    </button>
                    <button
                      type="button"
                      className="edit-pill-btn"
                      onClick={() => setEditingRecipe(selectedRecipe)}
                    >
                      <Pencil size={12} />
                      Edit
                    </button>
                  </div>
                )}
              </div>

              <h1 className="detail-title">{selectedRecipe.title}</h1>
              <p className="detail-desc">{selectedRecipe.description}</p>

              <section className="ingredients-section" ref={ingredientsRef}>
                <div className="ingredients-header">
                  <h2 className="ingredients-heading">Ingredients</h2>
                  <span className="ingredients-progress">
                    {checkedIndices.length} / {totalIng} ready
                  </span>
                </div>

                {selectedRecipe.ingredients.map((ing, idx) => {
                  const isChecked = checkedIndices.includes(idx);
                  return (
                    <div
                      key={`${ing.name}-${idx}`}
                      className={`ingredient-row ${isChecked ? 'checked' : ''}`}
                      role="checkbox"
                      aria-checked={isChecked}
                      tabIndex={0}
                      onClick={() => toggleIngredientCheck(selectedRecipe.id, idx)}
                      onKeyDown={(e) =>
                        e.key === 'Enter' &&
                        toggleIngredientCheck(selectedRecipe.id, idx)
                      }
                    >
                      <span
                        className={`ingredient-checkbox ${isChecked ? 'checked' : ''}`}
                      >
                        {isChecked && <Check size={14} strokeWidth={3} />}
                      </span>
                      <span className="ingredient-name">{ing.name}</span>
                      <span className="ingredient-dots" />
                      <span className="ingredient-amount">{ing.amount}</span>
                    </div>
                  );
                })}
              </section>

              <section className="steps-section">
                <div className="ingredients-header">
                  <h2 className="ingredients-heading">Instructions</h2>
                </div>
                {selectedRecipe.steps.map((step, idx) => (
                  <div key={idx} className="step-card">
                    <span className="step-num">{idx + 1}</span>
                    <p className="step-text">{step}</p>
                  </div>
                ))}

                {videoRegistry[selectedRecipe.id]?.status === 'registered' &&
                  videoRegistry[selectedRecipe.id]?.videoUrl && (
                    <div className="ai-video-card">
                      <div className="ai-video-card-head">
                        <Film size={15} color="#ef4452" />
                        <span>AI Cooking Video (English Subtitles)</span>
                      </div>
                      <video
                        src={videoRegistry[selectedRecipe.id].videoUrl}
                        controls
                        playsInline
                        className="ai-video-player"
                      />
                    </div>
                  )}

                <a
                  href={getYoutubeUrl(selectedRecipe)}
                  target="_blank"
                  rel="noreferrer"
                  className="yt-external-btn"
                >
                  <ExternalLink size={16} />
                  Watch Original Video on YouTube
                </a>
              </section>
            </div>
          </main>

          <button
            type="button"
            className="floating-ingredient-btn"
            onClick={scrollToIngredients}
          >
            Ingredients
          </button>

          <BottomNav activeTab={activeTab} onSwitch={switchTab} />

          {editingRecipe && (
            <EditRecipeModal
              recipe={editingRecipe}
              onClose={() => setEditingRecipe(null)}
              onSave={handleSaveRecipeEdit}
            />
          )}
          {videoStudioOpen && (
            <AdminVideoStudio
              recipes={recipes}
              initialRecipeId={videoStudioRecipeId}
              registry={videoRegistry}
              hasApiKey={hasVideoApiKey}
              onRegistryUpdate={handleRegistryUpdate}
              onClose={() => setVideoStudioOpen(false)}
            />
          )}
        </div>
      </div>
    );
  }

  // Render Category List Screen
  if (selectedCategory) {
    const heading =
      selectedCategory === 'ALL_RECOMMENDED'
        ? "Today's Recommended Recipes"
        : selectedCategory;
    const shownCat = categoryRecipes.slice(0, visibleCount);

    return (
      <div className="app-viewport">
        <div className="phone-shell">
          <AdminBar
            adminMode={adminMode}
            onToggle={() => setAdminMode((v) => !v)}
            editCount={editCount}
            onExport={handleExportJson}
            onOpenVideoStudio={() => openVideoStudio(null)}
          />
          <header className="sub-header">
            <button
              type="button"
              className="icon-btn"
              aria-label="Back"
              onClick={() => setSelectedCategory(null)}
            >
              <ArrowLeft size={20} />
            </button>
            <h1 className="sub-header-title">
              {heading} ({categoryRecipes.length})
            </h1>
          </header>

          <main className="main-scroll">
            <div className="recipe-list">
              {shownCat.length === 0 ? (
                <div className="empty-state">
                  No recipes found in this category yet.
                </div>
              ) : (
                shownCat.map((recipe) => (
                  <RecipeRow
                    key={recipe.id}
                    recipe={recipe}
                    isSaved={savedIds.includes(recipe.id)}
                    adminMode={adminMode}
                    onSelect={openRecipe}
                    onEdit={setEditingRecipe}
                  />
                ))
              )}
            </div>
            <LoadMoreButton
              shown={shownCat.length}
              total={categoryRecipes.length}
              onLoadMore={loadMore}
            />
          </main>

          <BottomNav activeTab={activeTab} onSwitch={switchTab} />

          {editingRecipe && (
            <EditRecipeModal
              recipe={editingRecipe}
              onClose={() => setEditingRecipe(null)}
              onSave={handleSaveRecipeEdit}
            />
          )}
        </div>
      </div>
    );
  }

  const shownSearch = searchResults.slice(0, visibleCount);
  const shownFridge = fridgeResults.slice(0, visibleCount);
  const shownSaved = savedRecipes.slice(0, visibleCount);

  return (
    <div className="app-viewport">
      <div className="phone-shell">
        <AdminBar
          adminMode={adminMode}
          onToggle={() => setAdminMode((v) => !v)}
          editCount={editCount}
          onExport={handleExportJson}
          onOpenVideoStudio={() => openVideoStudio(null)}
        />
        <main className={`main-scroll ${activeTab === 'home' ? 'has-bottom-nav' : ''}`}>
          {activeTab === 'home' && (
            <div className="home-screen">
              <div className="home-banner-wrap">
                <img
                  src="/home-banner.png"
                  alt="K-Home Cooking - Korean Recipe Book"
                  className="home-banner-img"
                />
              </div>

              <div className="category-grid">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className="category-item"
                    onClick={() => openCategory(cat.id)}
                  >
                    <div
                      className="category-icon-circle"
                      style={{ backgroundColor: cat.bg }}
                    >
                      <span>{cat.icon}</span>
                    </div>
                    <span className="category-label">{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'search' && (
            <>
              <header className="home-header">
                <h1 className="brand-title">Search Recipes</h1>
              </header>
              <div className="search-box-wrap">
                <div className="search-input-row">
                  <Search size={18} color="#6b7280" />
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search dish, typo, or synonym (e.g. frid rice, gyoza, mandu)"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setVisibleCount(PAGE_SIZE);
                    }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 24, height: 24 }}
                      onClick={() => {
                        setSearchQuery('');
                        setVisibleCount(PAGE_SIZE);
                      }}
                      aria-label="Clear search"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
                <p className="search-result-count">
                  {searchResults.length} recipe{searchResults.length === 1 ? '' : 's'} found
                </p>
              </div>
              <div className="recipe-list">
                {shownSearch.length === 0 ? (
                  <div className="empty-state">
                    No recipes found for &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  shownSearch.map((recipe) => (
                    <RecipeRow
                      key={recipe.id}
                      recipe={recipe}
                      isSaved={savedIds.includes(recipe.id)}
                      adminMode={adminMode}
                      onSelect={openRecipe}
                      onEdit={setEditingRecipe}
                    />
                  ))
                )}
              </div>
              <LoadMoreButton
                shown={shownSearch.length}
                total={searchResults.length}
                onLoadMore={loadMore}
              />
            </>
          )}

          {activeTab === 'fridge' && (
            <>
              <header className="chef-mini-banner">
                <div className="chef-banner-title-row">
                  <NavChefIcon size={36} />
                  <h1 className="brand-title">You&apos;re a Chef</h1>
                </div>
                <p className="chef-welcome-subtitle">
                  Welcome to your cooking space! Select your ingredients below.
                </p>
              </header>
              <p className="section-subtitle" style={{ padding: '2px 18px 8px' }}>
                {allIngredients.length} total ingredients · {fridgeResults.length} matching recipes
              </p>

              <div className="fridge-controls">
                <div className="fridge-search-row">
                  <div className="search-input-row" style={{ flex: 1, padding: '8px 10px' }}>
                    <Search size={16} color="#6b7280" />
                    <input
                      type="text"
                      className="search-input"
                      style={{ fontSize: 13.5 }}
                      placeholder="Filter ingredients..."
                      value={fridgeFilter}
                      onChange={(e) => setFridgeFilter(e.target.value)}
                    />
                    {fridgeFilter && (
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 22, height: 22 }}
                        onClick={() => setFridgeFilter('')}
                        aria-label="Clear ingredient filter"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    className="fridge-sort-btn"
                    onClick={() =>
                      setFridgeSort((prev) => (prev === 'freq' ? 'alpha' : 'freq'))
                    }
                  >
                    {fridgeSort === 'freq' ? 'Sort: Popular' : 'Sort: A–Z'}
                  </button>
                </div>

                {fridgeTags.length > 0 && (
                  <div className="fridge-selected-bar">
                    <div className="fridge-selected-head">
                      <span className="fridge-selected-label">
                        Selected ({fridgeTags.length})
                      </span>
                      <button
                        type="button"
                        className="fridge-clear-btn"
                        onClick={() => {
                          setFridgeTags([]);
                          setVisibleCount(PAGE_SIZE);
                        }}
                      >
                        Clear all
                      </button>
                    </div>
                    <div className="fridge-selected-chips">
                      {fridgeTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          className="fridge-chip active"
                          onClick={() => toggleFridgeTag(tag)}
                        >
                          ✓ {tag} ×
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className={`chip-pool ${fridgeExpanded || fridgeFilter ? 'expanded' : ''}`}>
                <div className="chip-wrap" style={{ padding: '10px 16px' }}>
                  {filteredIngredients.length === 0 ? (
                    <span className="tag-muted">
                      No ingredients match &ldquo;{fridgeFilter}&rdquo;.
                    </span>
                  ) : (
                    filteredIngredients.map(({ name, count }) => {
                      const active = fridgeTags.includes(name);
                      return (
                        <button
                          key={name}
                          type="button"
                          className={`fridge-chip ${active ? 'active' : ''}`}
                          onClick={() => toggleFridgeTag(name)}
                        >
                          {active ? `✓ ${name}` : `${name} (${count})`}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {!fridgeFilter && allIngredients.length > 18 && (
                <div className="fridge-expand-row">
                  <button
                    type="button"
                    className="fridge-expand-btn"
                    onClick={() => setFridgeExpanded((prev) => !prev)}
                  >
                    {fridgeExpanded
                      ? 'Collapse ingredients'
                      : `Show all ingredients (${allIngredients.length})`}
                  </button>
                </div>
              )}

              <div className="recipe-list">
                {shownFridge.length === 0 ? (
                  <div className="empty-state">
                    Select at least one ingredient above.
                  </div>
                ) : (
                  shownFridge.map(({ recipe, matchCount, matched, readyToCook }) => (
                    <div key={recipe.id}>
                      <RecipeRow
                        recipe={recipe}
                        isSaved={savedIds.includes(recipe.id)}
                        adminMode={adminMode}
                        onSelect={openRecipe}
                        onEdit={setEditingRecipe}
                        readyToCook={readyToCook}
                      />
                      <div
                        style={{
                          padding: '0 16px 10px 142px',
                          fontSize: '12px',
                          color: '#ef4452',
                          fontWeight: 600,
                          borderBottom: '1px solid #f3f4f6',
                          marginTop: -6,
                        }}
                      >
                        {matchCount} matching ingredient{matchCount > 1 ? 's' : ''} ({matched.join(', ')})
                      </div>
                    </div>
                  ))
                )}
              </div>
              <LoadMoreButton
                shown={shownFridge.length}
                total={fridgeResults.length}
                onLoadMore={loadMore}
              />
            </>
          )}

          {activeTab === 'saved' && (
            <>
              <header className="home-header">
                <h1 className="brand-title">Saved</h1>
                <p className="section-subtitle">
                  {savedRecipes.length} saved recipe{savedRecipes.length === 1 ? '' : 's'}
                </p>
              </header>
              <div className="recipe-list">
                {shownSaved.length === 0 ? (
                  <div className="empty-state">
                    No saved recipes yet.
                    <br />
                    Tap the heart (♡) on any recipe to save it here!
                  </div>
                ) : (
                  shownSaved.map((recipe) => (
                    <RecipeRow
                      key={recipe.id}
                      recipe={recipe}
                      isSaved
                      adminMode={adminMode}
                      onSelect={openRecipe}
                      onEdit={setEditingRecipe}
                    />
                  ))
                )}
              </div>
              <LoadMoreButton
                shown={shownSaved.length}
                total={savedRecipes.length}
                onLoadMore={loadMore}
              />
            </>
          )}

          {activeTab === 'more' && (
            <>
              <header className="home-header">
                <h1 className="brand-title">More</h1>
              </header>
              <div style={{ padding: '12px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    background: '#f8f9fa',
                    borderRadius: 12,
                    padding: 16,
                    border: '1px solid #eceef2',
                  }}
                >
                  <h3 style={{ margin: '0 0 6px', fontSize: 16 }}>
                    Korean Home Cooking YouTube Playlist
                  </h3>
                  <p style={{ margin: '0 0 12px', fontSize: 13.5, color: '#6b7280', lineHeight: 1.5 }}>
                    {CATEGORIES.length} categories · {recipes.length} recipes imported
                    from the YouTube playlist. ({editCount} local edit{editCount === 1 ? '' : 's'} saved)
                  </p>
                  <a
                    href={`https://www.youtube.com/playlist?list=${PLAYLIST_ID}`}
                    target="_blank"
                    rel="noreferrer"
                    className="yt-external-btn"
                    style={{ marginTop: 0 }}
                  >
                    <ExternalLink size={16} />
                    Open Full YouTube Playlist
                  </a>
                </div>

                <button
                  type="button"
                  onClick={handleExportJson}
                  style={{
                    padding: '13px 16px',
                    borderRadius: 10,
                    border: '1px solid #111827',
                    background: '#111827',
                    color: '#fff',
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: 'pointer',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Download size={16} />
                  Export Full recipes.json ({recipes.length} recipes)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOverrides({});
                    localStorage.removeItem(STORAGE_OVERRIDES_KEY);
                  }}
                  style={{
                    padding: '13px 16px',
                    borderRadius: 10,
                    border: '1px solid #e5e7eb',
                    background: '#fff',
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  Reset Local Recipe Edits ({editCount})
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCheckedMap({});
                    localStorage.removeItem(STORAGE_CHECKS_KEY);
                  }}
                  style={{
                    padding: '13px 16px',
                    borderRadius: 10,
                    border: '1px solid #e5e7eb',
                    background: '#fff',
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  Reset All Ingredient Checklists
                </button>
              </div>
            </>
          )}
        </main>

        <BottomNav
          activeTab={activeTab}
          onSwitch={switchTab}
          alwaysVisible={activeTab === 'home'}
        />

        {editingRecipe && (
          <EditRecipeModal
            recipe={editingRecipe}
            onClose={() => setEditingRecipe(null)}
            onSave={handleSaveRecipeEdit}
          />
        )}
        {videoStudioOpen && (
          <AdminVideoStudio
            recipes={recipes}
            initialRecipeId={videoStudioRecipeId}
            registry={videoRegistry}
            hasApiKey={hasVideoApiKey}
            onRegistryUpdate={handleRegistryUpdate}
            onClose={() => setVideoStudioOpen(false)}
          />
        )}
      </div>
    </div>
  );
}

function BottomNav({ activeTab, onSwitch, alwaysVisible = false }) {
  const tabs = [
    { id: 'home', label: 'Home', icon: NavHomeIcon },
    { id: 'search', label: 'Search', icon: NavSearchIcon },
    { id: 'fridge', label: "You're a Chef", icon: NavChefIcon },
    { id: 'saved', label: 'Saved', icon: NavSavedIcon },
    { id: 'more', label: 'More', icon: NavMoreIcon },
  ];

  return (
    <div className={`bottom-nav-zone ${alwaysVisible ? 'always-visible' : 'auto-hide'}`}>
      <nav className="bottom-nav" aria-label="Bottom navigation">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`nav-item ${active ? 'active' : ''}`}
              onClick={() => onSwitch(tab.id)}
            >
              <span className="nav-icon-wrap">
                <Icon size={28} />
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
