import crypto from 'node:crypto';

let nextUserId = 1;
let nextRecipeId = 3;
const sessions = new Map();
const users = [];
const recipes = [
  {
    id: 1,
    title: 'Classic Banana Bread',
    description: 'A simple loaf for overripe bananas.',
    ingredients: '3 bananas\n2 eggs\n2 cups flour\n1 cup sugar',
    instructions: 'Mash bananas. Mix ingredients. Bake at 175°C for 55 minutes.',
  },
  {
    id: 2,
    title: 'Tomato Pasta',
    description: 'Weeknight tomato pasta with pantry staples.',
    ingredients: 'Pasta\nTomatoes\nGarlic\nOlive oil',
    instructions: 'Boil pasta. Simmer sauce. Toss together and serve.',
  },
];

export function listRecipes(query = '') {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return recipes;
  return recipes.filter((recipe) => recipe.title.toLowerCase().includes(normalized));
}

export function getRecipe(id) {
  return recipes.find((recipe) => recipe.id === Number(id));
}

export function createRecipe(input) {
  const recipe = {
    id: nextRecipeId++,
    title: String(input.title || '').trim(),
    description: String(input.description || '').trim(),
    ingredients: String(input.ingredients || '').trim(),
    instructions: String(input.instructions || '').trim(),
  };
  if (!recipe.title) throw new Error('Recipe title is required');
  recipes.push(recipe);
  return recipe;
}

export function updateRecipe(id, input) {
  const recipe = getRecipe(id);
  if (!recipe) return null;
  for (const field of ['title', 'description', 'ingredients', 'instructions']) {
    if (input[field] !== undefined) recipe[field] = String(input[field]).trim();
  }
  if (!recipe.title) throw new Error('Recipe title is required');
  return recipe;
}

export function deleteRecipe(id) {
  const index = recipes.findIndex((recipe) => recipe.id === Number(id));
  if (index === -1) return false;
  recipes.splice(index, 1);
  return true;
}

export function register(email, password) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !password) throw new Error('Email and password are required');
  if (users.some((user) => user.email === normalizedEmail)) throw new Error('User already exists');
  const user = { id: nextUserId++, email: normalizedEmail, passwordHash: hashPassword(password) };
  users.push(user);
  return createSession(user);
}

export function login(email, password) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = users.find((candidate) => candidate.email === normalizedEmail);
  if (!user || user.passwordHash !== hashPassword(password)) throw new Error('Invalid credentials');
  return createSession(user);
}

export function logout(token) {
  return sessions.delete(token);
}

function createSession(user) {
  const token = crypto.randomUUID();
  sessions.set(token, { userId: user.id, email: user.email });
  return { token, user: { id: user.id, email: user.email } };
}

function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password)).digest('hex');
}
