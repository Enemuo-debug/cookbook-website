# Cookbook Website

A small Flask + SQLite cookbook app with user authentication, recipe CRUD, recipe list/detail pages, pagination, and title search.

## Setup

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
flask --app cookbook_app init-db
flask --app cookbook_app run
```

Open `http://127.0.0.1:5000`.

## Tests

```bash
python -m pytest
```
