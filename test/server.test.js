import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from '../src/server.js';

test('recipe API supports title search and CRUD', async () => {
  const server = createServer().listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    let response = await fetch(`${base}/api/recipes?q=banana`);
    let data = await response.json();
    assert.equal(data.recipes.length, 1);

    response = await fetch(`${base}/api/recipes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Apple Pie', description: 'Dessert' }),
    });
    const created = await response.json();
    assert.equal(created.title, 'Apple Pie');

    response = await fetch(`${base}/api/recipes?q=apple`);
    data = await response.json();
    assert.equal(data.recipes[0].id, created.id);
  } finally {
    server.close();
  }
});

test('auth endpoints register, login, and logout', async () => {
  const server = createServer().listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const body = JSON.stringify({ email: 'cook@example.com', password: 'secret' });
    let response = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    let data = await response.json();
    assert.ok(data.token);

    response = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    data = await response.json();
    assert.ok(data.token);

    response = await fetch(`${base}/api/auth/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: data.token }) });
    data = await response.json();
    assert.equal(data.loggedOut, true);
  } finally {
    server.close();
  }
});
