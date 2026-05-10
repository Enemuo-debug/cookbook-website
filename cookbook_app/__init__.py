from __future__ import annotations

import math
import os
import sqlite3
from pathlib import Path

from flask import (
    Flask,
    abort,
    flash,
    g,
    redirect,
    render_template,
    request,
    session,
    url_for,
)
from werkzeug.security import check_password_hash, generate_password_hash


PER_PAGE = 6


def create_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__, instance_relative_config=True)
    app.config.from_mapping(
        SECRET_KEY="dev",
        DATABASE=os.path.join(app.instance_path, "cookbook.sqlite"),
    )

    if test_config:
        app.config.update(test_config)

    Path(app.instance_path).mkdir(parents=True, exist_ok=True)

    app.teardown_appcontext(close_db)
    app.cli.add_command(init_db_command)

    @app.before_request
    def load_logged_in_user() -> None:
        user_id = session.get("user_id")
        g.user = None
        if user_id is not None:
            g.user = query_one("SELECT id, username FROM users WHERE id = ?", (user_id,))

    @app.route("/")
    def index():
        return redirect(url_for("recipes"))

    @app.route("/register", methods=("GET", "POST"))
    def register():
        if request.method == "POST":
            username = request.form.get("username", "").strip()
            password = request.form.get("password", "")

            if not username:
                flash("Username is required.")
            elif not password:
                flash("Password is required.")
            elif query_one("SELECT id FROM users WHERE username = ?", (username,)):
                flash("Username is already registered.")
            else:
                db = get_db()
                db.execute(
                    "INSERT INTO users (username, password_hash) VALUES (?, ?)",
                    (username, generate_password_hash(password, method="pbkdf2:sha256")),
                )
                db.commit()
                flash("Account created. Please sign in.")
                return redirect(url_for("login"))

        return render_template("auth/register.html")

    @app.route("/login", methods=("GET", "POST"))
    def login():
        if request.method == "POST":
            username = request.form.get("username", "").strip()
            password = request.form.get("password", "")
            user = query_one(
                "SELECT id, username, password_hash FROM users WHERE username = ?",
                (username,),
            )

            if user is None or not check_password_hash(user["password_hash"], password):
                flash("Invalid username or password.")
            else:
                session.clear()
                session["user_id"] = user["id"]
                return redirect(url_for("recipes"))

        return render_template("auth/login.html")

    @app.route("/logout", methods=("POST",))
    def logout():
        session.clear()
        return redirect(url_for("recipes"))

    @app.route("/recipes")
    def recipes():
        page = max(request.args.get("page", default=1, type=int), 1)
        query = request.args.get("q", "").strip()
        offset = (page - 1) * PER_PAGE
        params: list[object] = []
        where_clause = ""

        if query:
            where_clause = "WHERE lower(title) LIKE ?"
            params.append(f"%{query.lower()}%")

        total_row = query_one(f"SELECT COUNT(*) AS count FROM recipes {where_clause}", params)
        total = total_row["count"] if total_row else 0
        rows = query_all(
            f"""
            SELECT recipes.*, users.username AS author
            FROM recipes
            JOIN users ON users.id = recipes.user_id
            {where_clause}
            ORDER BY recipes.created_at DESC, recipes.id DESC
            LIMIT ? OFFSET ?
            """,
            [*params, PER_PAGE, offset],
        )
        total_pages = max(math.ceil(total / PER_PAGE), 1)

        return render_template(
            "recipes/index.html",
            recipes=rows,
            page=page,
            total_pages=total_pages,
            q=query,
        )

    @app.route("/recipes/<int:recipe_id>")
    def recipe_detail(recipe_id: int):
        recipe = get_recipe(recipe_id)
        return render_template("recipes/detail.html", recipe=recipe)

    @app.route("/recipes/new", methods=("GET", "POST"))
    def recipe_create():
        require_login()
        if request.method == "POST":
            data = recipe_form_data()
            error = validate_recipe(data)
            if error:
                flash(error)
            else:
                db = get_db()
                db.execute(
                    """
                    INSERT INTO recipes
                    (title, description, ingredients, instructions, user_id)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        data["title"],
                        data["description"],
                        data["ingredients"],
                        data["instructions"],
                        g.user["id"],
                    ),
                )
                db.commit()
                return redirect(url_for("recipes"))

        return render_template("recipes/form.html", recipe=None, action="Create")

    @app.route("/recipes/<int:recipe_id>/edit", methods=("GET", "POST"))
    def recipe_edit(recipe_id: int):
        require_login()
        recipe = get_recipe(recipe_id)
        require_owner(recipe)

        if request.method == "POST":
            data = recipe_form_data()
            error = validate_recipe(data)
            if error:
                flash(error)
            else:
                db = get_db()
                db.execute(
                    """
                    UPDATE recipes
                    SET title = ?, description = ?, ingredients = ?, instructions = ?
                    WHERE id = ?
                    """,
                    (
                        data["title"],
                        data["description"],
                        data["ingredients"],
                        data["instructions"],
                        recipe_id,
                    ),
                )
                db.commit()
                return redirect(url_for("recipe_detail", recipe_id=recipe_id))

        return render_template("recipes/form.html", recipe=recipe, action="Update")

    @app.route("/recipes/<int:recipe_id>/delete", methods=("POST",))
    def recipe_delete(recipe_id: int):
        require_login()
        recipe = get_recipe(recipe_id)
        require_owner(recipe)
        db = get_db()
        db.execute("DELETE FROM recipes WHERE id = ?", (recipe_id,))
        db.commit()
        return redirect(url_for("recipes"))

    return app


def get_db() -> sqlite3.Connection:
    if "db" not in g:
        g.db = sqlite3.connect(
            current_app_config("DATABASE"),
            detect_types=sqlite3.PARSE_DECLTYPES,
        )
        g.db.row_factory = sqlite3.Row
    return g.db


def close_db(error: Exception | None = None) -> None:
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db() -> None:
    db = get_db()
    schema_path = Path(__file__).with_name("schema.sql")
    db.executescript(schema_path.read_text(encoding="utf-8"))


def query_one(query: str, params=()) -> sqlite3.Row | None:
    return get_db().execute(query, params).fetchone()


def query_all(query: str, params=()) -> list[sqlite3.Row]:
    return get_db().execute(query, params).fetchall()


def get_recipe(recipe_id: int) -> sqlite3.Row:
    recipe = query_one(
        """
        SELECT recipes.*, users.username AS author
        FROM recipes
        JOIN users ON users.id = recipes.user_id
        WHERE recipes.id = ?
        """,
        (recipe_id,),
    )
    if recipe is None:
        abort(404)
    return recipe


def recipe_form_data() -> dict[str, str]:
    return {
        "title": request.form.get("title", "").strip(),
        "description": request.form.get("description", "").strip(),
        "ingredients": request.form.get("ingredients", "").strip(),
        "instructions": request.form.get("instructions", "").strip(),
    }


def validate_recipe(data: dict[str, str]) -> str | None:
    if not data["title"]:
        return "Title is required."
    if not data["ingredients"]:
        return "Ingredients are required."
    if not data["instructions"]:
        return "Instructions are required."
    return None


def require_login() -> None:
    if g.user is None:
        abort(403)


def require_owner(recipe: sqlite3.Row) -> None:
    if recipe["user_id"] != g.user["id"]:
        abort(403)


def current_app_config(key: str):
    from flask import current_app

    return current_app.config[key]


import click


@click.command("init-db")
def init_db_command() -> None:
    init_db()
    click.echo("Initialized the database.")
