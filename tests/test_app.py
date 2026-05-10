from __future__ import annotations

from pathlib import Path

import pytest

from cookbook_app import create_app, init_db


@pytest.fixture()
def app(tmp_path: Path):
    app = create_app(
        {
            "TESTING": True,
            "SECRET_KEY": "test",
            "DATABASE": str(tmp_path / "cookbook.sqlite"),
        }
    )
    with app.app_context():
        init_db()
    return app


@pytest.fixture()
def client(app):
    return app.test_client()


def register_and_login(client):
    client.post(
        "/register",
        data={"username": "chef", "password": "secret"},
        follow_redirects=True,
    )
    client.post(
        "/login",
        data={"username": "chef", "password": "secret"},
        follow_redirects=True,
    )


def create_recipe(client, title: str, description: str = "Weeknight favorite"):
    return client.post(
        "/recipes/new",
        data={
            "title": title,
            "description": description,
            "ingredients": "Salt\nPepper",
            "instructions": "Mix\nServe",
        },
        follow_redirects=True,
    )


def test_recipe_crud_and_detail_page(client):
    register_and_login(client)

    response = create_recipe(client, "Tomato Soup")
    assert response.status_code == 200
    assert b"Tomato Soup" in response.data

    detail = client.get("/recipes/1")
    assert b"Ingredients" in detail.data
    assert b"Mix" in detail.data

    edit = client.post(
        "/recipes/1/edit",
        data={
            "title": "Roasted Tomato Soup",
            "description": "Updated",
            "ingredients": "Tomatoes",
            "instructions": "Roast, blend, serve",
        },
        follow_redirects=True,
    )
    assert b"Roasted Tomato Soup" in edit.data

    delete = client.post("/recipes/1/delete", follow_redirects=True)
    assert b"No recipes found" in delete.data


def test_title_search_filters_recipe_list(client):
    register_and_login(client)
    create_recipe(client, "Tomato Soup")
    create_recipe(client, "Blueberry Pie")

    response = client.get("/recipes?q=tomato")
    assert response.status_code == 200
    assert b"Tomato Soup" in response.data
    assert b"Blueberry Pie" not in response.data


def test_auth_required_for_recipe_creation(client):
    response = client.get("/recipes/new")
    assert response.status_code == 403
