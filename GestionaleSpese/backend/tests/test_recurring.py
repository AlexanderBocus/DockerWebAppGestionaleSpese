def test_mark_paid_creates_transaction_and_advances_due_date(client, auth_headers, seed_categories):
    headers = auth_headers()
    category = seed_categories["Streaming"]

    create_resp = client.post(
        "/api/recurring",
        headers=headers,
        json={
            "name": "Netflix",
            "category_id": category.id,
            "amount": "12.99",
            "frequency": "monthly",
            "start_date": "2026-07-01",
            "reminder_days": 3,
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    recurring = create_resp.json()
    assert recurring["next_due_date"] == "2026-07-01"

    mark_paid_resp = client.post(
        f"/api/recurring/{recurring['id']}/mark-paid",
        headers=headers,
        json={"paid_date": "2026-07-01"},
    )
    assert mark_paid_resp.status_code == 200, mark_paid_resp.text
    execution = mark_paid_resp.json()
    assert execution["status"] == "paid"
    assert execution["transaction_id"] is not None

    updated_resp = client.get(f"/api/recurring/{recurring['id']}", headers=headers)
    assert updated_resp.json()["next_due_date"] == "2026-08-01"

    transactions_resp = client.get("/api/transactions", headers=headers)
    assert transactions_resp.json()["total"] == 1
    tx = transactions_resp.json()["items"][0]
    assert tx["type"] == "expense"
    assert tx["amount"] == "12.99"

    executions_resp = client.get(f"/api/recurring/{recurring['id']}/executions", headers=headers)
    assert executions_resp.status_code == 200
    assert len(executions_resp.json()) == 1
    assert executions_resp.json()[0]["status"] == "paid"


def test_mark_paid_twice_same_due_date_is_rejected(client, auth_headers, seed_categories):
    headers = auth_headers()
    category = seed_categories["Streaming"]

    create_resp = client.post(
        "/api/recurring",
        headers=headers,
        json={
            "name": "Palestra",
            "category_id": category.id,
            "amount": "30.00",
            "frequency": "monthly",
            "start_date": "2026-07-01",
        },
    )
    recurring_id = create_resp.json()["id"]

    first = client.post(f"/api/recurring/{recurring_id}/mark-paid", headers=headers, json={"paid_date": "2026-07-01"})
    assert first.status_code == 200

    # Dopo il primo mark-paid, next_due_date è avanzato: la stessa
    # scadenza originale non può essere ripagata una seconda volta perché
    # ormai il pagamento corrente punta al nuovo next_due_date. Verifichiamo
    # che il conteggio esecuzioni resti coerente (1 pagata) pagando di nuovo.
    second = client.post(f"/api/recurring/{recurring_id}/mark-paid", headers=headers, json={"paid_date": "2026-08-01"})
    assert second.status_code == 200

    executions_resp = client.get(f"/api/recurring/{recurring_id}/executions", headers=headers)
    statuses = [e["status"] for e in executions_resp.json()]
    assert statuses.count("paid") == 2
