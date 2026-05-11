import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createRecipe,
  deleteRecipe,
  getRecipe,
  listRecipes,
  login,
  logout,
  register,
  updateRecipe,
} from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '..', 'public');

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');

      if (url.pathname === '/api/health') return sendJson(res, { status: 'ok' });
      if (url.pathname === '/api/recipes' && req.method === 'GET') {
        return sendJson(res, { recipes: listRecipes(url.searchParams.get('q') || '') });
      }
      if (url.pathname === '/api/recipes' && req.method === 'POST') {
        return sendJson(res, createRecipe(await readJson(req)), 201);
      }

      const recipeMatch = url.pathname.match(/^\/api\/recipes\/(\d+)$/);
      if (recipeMatch && req.method === 'GET') {
        const recipe = getRecipe(recipeMatch[1]);
        return recipe ? sendJson(res, recipe) : sendJson(res, { error: 'Recipe not found' }, 404);
      }
      if (recipeMatch && req.method === 'PUT') {
        const recipe = updateRecipe(recipeMatch[1], await readJson(req));
        return recipe ? sendJson(res, recipe) : sendJson(res, { error: 'Recipe not found' }, 404);
      }
      if (recipeMatch && req.method === 'DELETE') {
        return sendJson(res, { deleted: deleteRecipe(recipeMatch[1]) });
      }

      if (url.pathname === '/api/auth/register' && req.method === 'POST') {
        const body = await readJson(req);
        return sendJson(res, register(body.email, body.password), 201);
      }
      if (url.pathname === '/api/auth/login' && req.method === 'POST') {
        const body = await readJson(req);
        return sendJson(res, login(body.email, body.password));
      }
      if (url.pathname === '/api/auth/logout' && req.method === 'POST') {
        const body = await readJson(req);
        return sendJson(res, { loggedOut: logout(body.token) });
      }

      const filePath = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      const content = await readFile(path.join(publicDir, filePath));
      res.writeHead(200, { 'Content-Type': contentType(filePath) });
      res.end(content);
    } catch (error) {
      sendJson(res, { error: error.message || 'Server error' }, error.code === 'ENOENT' ? 404 : 400);
    }
  });
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

function sendJson(res, payload, status = 200) {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

function contentType(filePath) {
  if (filePath.endsWith('.js')) return 'text/javascript';
  if (filePath.endsWith('.css')) return 'text/css';
  return 'text/html';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, () => console.log(`Cookbook running on http://localhost:${port}`));
}
