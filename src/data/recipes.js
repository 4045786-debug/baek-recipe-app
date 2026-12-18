import recipesData from './recipes.json';

export const PLAYLIST_ID = 'PL-611RL1K_tiAKmnLpMavM24zskZQK2kV';

export const CATEGORIES = [
  { id: 'New Menu', label: 'New Menu', icon: '✨', bg: '#FFF4E5' },
  { id: 'Meat', label: 'Meat', icon: '🥩', bg: '#FFF1F0' },
  { id: 'Seafood & Fish', label: 'Seafood & Fish', icon: '🐟', bg: '#ECF8FF' },
  { id: 'Rice', label: 'Rice', icon: '🍚', bg: '#F4F7FF' },
  { id: 'Rice Cakes', label: 'Rice Cakes', icon: '🍡', bg: '#FFF5F7' },
  { id: 'Noodles', label: 'Noodles', icon: '🍜', bg: '#FFF7ED' },
  { id: 'Tofu & Eggs', label: 'Tofu & Eggs', icon: '🥚', bg: '#FEFCE8' },
  { id: 'Vegetables', label: 'Vegetables', icon: '🥬', bg: '#EEFBF1' },
  { id: 'Kimchi & Pickles', label: 'Kimchi & Pickles', icon: '🫙', bg: '#FFF0EB' },
  { id: 'Korean Pancakes', label: 'Korean\nPancakes', icon: '🥞', bg: '#FFF7D6' },
  { id: 'Braised', label: 'Braised', icon: '🥘', bg: '#FFEFE6' },
  { id: 'Stir-Fry', label: 'Stir-Fry', icon: '🍳', bg: '#FFF1E6' },
  { id: 'Soups & Stews', label: 'Soups &\nStews', icon: '🍲', bg: '#FFECEC' },
  { id: 'Sauces & Marinades', label: 'Sauces &\nMarinades', icon: '🥣', bg: '#F3F0FF' },
  { id: 'Side Dishes for Rice', label: 'Side Dishes\nfor Rice', icon: '🍱', bg: '#FFF8EB' },
  { id: 'Salad & Cold', label: 'Salad & Cold', icon: '🥗', bg: '#ECFDF5' },
  { id: 'Drinks & Bar Bites', label: 'Drinks & Bar Bites', icon: '🍻', bg: '#F5F3FF' },
];

export const getRecipeCategories = (recipe) => {
  const normalize = (cat) =>
    cat === 'Soups, Stews & Braised' ? 'Soups & Stews' : cat;

  if (Array.isArray(recipe?.categories) && recipe.categories.length > 0) {
    return [...new Set(recipe.categories.map(normalize))];
  }
  return recipe?.category ? [normalize(recipe.category)] : ['Vegetables'];
};

export const getYoutubeThumb = (recipe) => {
  const thumb = typeof recipe === 'object' ? recipe?.thumbnail : '';
  const vid = typeof recipe === 'object' ? recipe?.youtubeId || recipe?.id : recipe;
  if (thumb && !thumb.includes('i.ytimg.com/')) {
    return thumb;
  }
  if (vid) {
    return `https://i.ytimg.com/vi/${vid}/mq3.jpg`;
  }
  return thumb || `/thumbs/${vid}.jpg`;
};

export const getYoutubeUrl = (recipeOrId) => {
  if (typeof recipeOrId === 'object' && recipeOrId?.youtubeUrl) {
    return recipeOrId.youtubeUrl;
  }
  return `https://www.youtube.com/watch?v=${recipeOrId}&list=${PLAYLIST_ID}`;
};

export const RECIPES = recipesData;
