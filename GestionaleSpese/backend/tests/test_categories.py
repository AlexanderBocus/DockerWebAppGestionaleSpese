def test_list_categories_includes_defaults(client, auth_headers, seed_categories):
    headers = auth_headers()
    resp = client.get("/api/categories", headers=headers, params={"type": "expense"})
    assert resp.status_code == 200
    names = {c["name"] for c in resp.json()}
    assert "Spesa" in names
    assert "Altro" in names


def test_create_custom_category(client, auth_headers, seed_categories):
    headers = auth_headers()
    resp = client.post(
        "/api/categories",
        headers=headers,
        json={"type": "expense", "name": "Hobby", "icon": "star", "color": "#123456"},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["is_default"] is False
    assert body["user_id"] is not None


def test_cannot_update_or_delete_default_category(client, auth_headers, seed_categories):
    headers = auth_headers()
    default_category = seed_categories["Spesa"]

    update_resp = client.put(f"/api/categories/{default_category.id}", headers=headers, json={"name": "Nuovo nome"})
    assert update_resp.status_code == 403

    delete_resp = client.delete(f"/api/categories/{default_category.id}", headers=headers)
    assert delete_resp.status_code == 403


def test_delete_referenced_custom_category_is_blocked_then_reassignable(client, auth_headers, seed_categories):
    headers = auth_headers()

    custom_resp = client.post(
        "/api/categories",
        headers=headers,
        json={"type": "expense", "name": "Da Eliminare", "icon": None, "color": None},
    )
    custom_category_id = custom_resp.json()["id"]

    tx_resp = client.post(
        "/api/transactions",
        headers=headers,
        json={
            "type": "expense",
            "category_id": custom_category_id,
            "amount": "5.00",
            "transaction_date": "2026-07-10",
        },
    )
    assert tx_resp.status_code == 201

    blocked_resp = client.delete(f"/api/categories/{custom_category_id}", headers=headers)
    assert blocked_resp.status_code == 409

    fallback_category_id = seed_categories["Altro"].id
    reassign_resp = client.delete(
        f"/api/categories/{custom_category_id}",
        headers=headers,
        params={"reassign_to_category_id": fallback_category_id},
    )
    assert reassign_resp.status_code == 204

    tx_after = client.get(f"/api/transactions/{tx_resp.json()['id']}", headers=headers)
    assert tx_after.json()["category_id"] == fallback_category_id


def test_user_cannot_modify_another_users_custom_category(client, auth_headers):
    headers_a = auth_headers("cat-owner@example.com", "PasswordSicura123")
    headers_b = auth_headers("cat-other@example.com", "PasswordSicura123")

    create_resp = client.post(
        "/api/categories",
        headers=headers_a,
        json={"type": "expense", "name": "Privata", "icon": None, "color": None},
    )
    category_id = create_resp.json()["id"]

    update_resp = client.put(f"/api/categories/{category_id}", headers=headers_b, json={"name": "Hack"})
    assert update_resp.status_code == 403
