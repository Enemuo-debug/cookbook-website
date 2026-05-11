# cookbook-website

A small full-stack cookbook MVP with recipe CRUD, title search, authentication endpoints, and a PostgreSQL schema.

## Run

```bash
npm start
```

Open <http://localhost:3000>.

## Test

```bash
npm test
```

## API

- `GET /api/recipes?q=title` — list recipes and filter by title
- `GET /api/recipes/:id` — recipe detail
- `POST /api/recipes` — create recipe
- `PUT /api/recipes/:id` — update recipe
- `DELETE /api/recipes/:id` — delete recipe
- `POST /api/auth/register` — register
- `POST /api/auth/login` — login
- `POST /api/auth/logout` — logout

`db/schema.sql` contains the PostgreSQL tables and indexes for users and recipes.
