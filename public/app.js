let token = '';

const $ = (id) => document.getElementById(id);

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  return response.json();
}

async function loadRecipes() {
  const query = encodeURIComponent($('search').value);
  const { recipes } = await api(`/api/recipes?q=${query}`);
  $('recipes').innerHTML = recipes
    .map((recipe) => `<article><h3>${recipe.title}</h3><p>${recipe.description}</p><button data-id="${recipe.id}">Delete</button></article>`)
    .join('') || '<p>No recipes found.</p>';
}

$('search').addEventListener('input', loadRecipes);
$('recipes').addEventListener('click', async (event) => {
  if (!event.target.dataset.id) return;
  await api(`/api/recipes/${event.target.dataset.id}`, { method: 'DELETE' });
  loadRecipes();
});

$('save').addEventListener('click', async () => {
  const id = $('recipe-id').value.trim();
  const payload = JSON.stringify({
    title: $('title').value,
    description: $('description').value,
    ingredients: $('ingredients').value,
    instructions: $('instructions').value,
  });
  await api(id ? `/api/recipes/${id}` : '/api/recipes', { method: id ? 'PUT' : 'POST', body: payload });
  loadRecipes();
});

$('register').addEventListener('click', async () => authenticate('/api/auth/register'));
$('login').addEventListener('click', async () => authenticate('/api/auth/login'));
$('logout').addEventListener('click', async () => {
  await api('/api/auth/logout', { method: 'POST', body: JSON.stringify({ token }) });
  token = '';
  $('auth-status').textContent = 'Logged out';
});

async function authenticate(path) {
  const result = await api(path, {
    method: 'POST',
    body: JSON.stringify({ email: $('email').value, password: $('password').value }),
  });
  token = result.token || '';
  $('auth-status').textContent = result.user ? `Signed in as ${result.user.email}` : result.error;
}

loadRecipes();
