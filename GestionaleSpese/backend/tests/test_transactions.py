def test_create_transaction_requires_auth(client):
    resp = client.post(
        "/api/transactions",
        json={"type": "expense", "category_id": 1, "amount": "10.00", "transaction_date": "2026-07-01"},
    )
    assert resp.status_code == 401


def test_create_and_list_transaction(client, auth_headers, seed_categories):
    headers = auth_headers()
    category = seed_categories["Spesa"]

    create_resp = client.post(
        "/api/transactions",
        headers=headers,
        json={
            "type": "expense",
            "category_id": category.id,
            "amount": "42.50",
            "description": "Spesa settimanale",
            "transaction_date": "2026-07-10",
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    created = create_resp.json()
    assert created["amount"] == "42.50"
    assert created["type"] == "expense"

    list_resp = client.get("/api/transactions", headers=headers)
    assert list_resp.status_code == 200
    body = list_resp.json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == created["id"]


def test_transaction_with_mismatched_category_type_is_rejected(client, auth_headers, seed_categories):
    headers = auth_headers()
    income_category = seed_categories["Stipendio"]

    resp = client.post(
        "/api/transactions",
        headers=headers,
        json={
            "type": "expense",
            "category_id": income_category.id,
            "amount": "10.00",
            "transaction_date": "2026-07-10",
        },
    )
    assert resp.status_code == 400
    assert "category_id" in resp.json()["field_errors"]


def test_negative_or_zero_amount_is_rejected(client, auth_headers, seed_categories):
    headers = auth_headers()
    category = seed_categories["Spesa"]
    resp = client.post(
        "/api/transactions",
        headers=headers,
        json={"type": "expense", "category_id": category.id, "amount": "0", "transaction_date": "2026-07-10"},
    )
    assert resp.status_code == 400


def test_user_cannot_access_another_users_transaction(client, auth_headers, seed_categories):
    headers_a = auth_headers("owner@example.com", "PasswordSicura123")
    headers_b = auth_headers("other@example.com", "PasswordSicura123")
    category = seed_categories["Spesa"]

    create_resp = client.post(
        "/api/transactions",
        headers=headers_a,
        json={"type": "expense", "category_id": category.id, "amount": "15.00", "transaction_date": "2026-07-10"},
    )
    transaction_id = create_resp.json()["id"]

    get_resp = client.get(f"/api/transactions/{transaction_id}", headers=headers_b)
    assert get_resp.status_code == 404

    delete_resp = client.delete(f"/api/transactions/{transaction_id}", headers=headers_b)
    assert delete_resp.status_code == 404

    # Il proprietario invece può accedere e modificare.
    own_get = client.get(f"/api/transactions/{transaction_id}", headers=headers_a)
    assert own_get.status_code == 200


def test_transaction_filters_by_type_and_date(client, auth_headers, seed_categories):
    headers = auth_headers()
    expense_cat = seed_categories["Spesa"]
    income_cat = seed_categories["Stipendio"]

    client.post(
        "/api/transactions",
        headers=headers,
        json={"type": "expense", "category_id": expense_cat.id, "amount": "20.00", "transaction_date": "2026-06-01"},
    )
    client.post(
        "/api/transactions",
        headers=headers,
        json={"type": "income", "category_id": income_cat.id, "amount": "1000.00", "transaction_date": "2026-07-05"},
    )

    resp = client.get("/api/transactions", headers=headers, params={"type": "income"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] == 1
    assert body["items"][0]["type"] == "income"

    resp_range = client.get(
        "/api/transactions", headers=headers, params={"start_date": "2026-07-01", "end_date": "2026-07-31"}
    )
    assert resp_range.json()["total"] == 1
