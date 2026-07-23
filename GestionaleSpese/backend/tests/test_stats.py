def test_summary_by_category_trend_and_savings_progress(client, auth_headers, seed_categories):
    headers = auth_headers()
    expense_cat = seed_categories["Spesa"]
    income_cat = seed_categories["Stipendio"]
    saving_cat = seed_categories["Vacanze"]

    client.post(
        "/api/transactions",
        headers=headers,
        json={"type": "income", "category_id": income_cat.id, "amount": "1000.00", "transaction_date": "2026-07-05"},
    )
    client.post(
        "/api/transactions",
        headers=headers,
        json={"type": "expense", "category_id": expense_cat.id, "amount": "200.00", "transaction_date": "2026-07-06"},
    )
    client.post(
        "/api/transactions",
        headers=headers,
        json={"type": "expense", "category_id": expense_cat.id, "amount": "50.00", "transaction_date": "2026-07-15"},
    )

    summary_resp = client.get("/api/stats/summary", headers=headers, params={"period": "month", "date": "2026-07"})
    assert summary_resp.status_code == 200
    summary = summary_resp.json()
    assert summary["income_total"] == "1000.00"
    assert summary["expense_total"] == "250.00"
    assert summary["balance"] == "750.00"

    by_category_resp = client.get(
        "/api/stats/by-category", headers=headers, params={"type": "expense", "start_date": "2026-07-01", "end_date": "2026-07-31"}
    )
    assert by_category_resp.status_code == 200
    by_category = by_category_resp.json()
    assert len(by_category) == 1
    assert by_category[0]["total"] == "250.00"
    assert by_category[0]["percentage"] == 100.0

    trend_resp = client.get(
        "/api/stats/trend", headers=headers, params={"granularity": "month", "start_date": "2026-07-01", "end_date": "2026-07-31"}
    )
    assert trend_resp.status_code == 200
    trend = trend_resp.json()
    assert len(trend) == 1
    assert trend[0]["bucket"] == "2026-07"

    goal_resp = client.post(
        "/api/savings",
        headers=headers,
        json={"name": "Viaggio", "category_id": saving_cat.id, "target_amount": "500.00", "target_date": "2026-12-31"},
    )
    goal_id = goal_resp.json()["id"]
    client.post(
        f"/api/savings/{goal_id}/contributions",
        headers=headers,
        json={"amount": "125.00", "contribution_date": "2026-07-10", "note": "primo versamento"},
    )

    progress_resp = client.get("/api/stats/savings-progress", headers=headers)
    assert progress_resp.status_code == 200
    progress = progress_resp.json()
    assert len(progress) == 1
    assert progress[0]["current_amount"] == "125.00"
    assert progress[0]["progress_pct"] == 25.0


def test_savings_contribution_cannot_go_below_zero(client, auth_headers, seed_categories):
    headers = auth_headers()
    saving_cat = seed_categories["Vacanze"]

    goal_resp = client.post(
        "/api/savings",
        headers=headers,
        json={"name": "Fondo", "category_id": saving_cat.id, "target_amount": "100.00"},
    )
    goal_id = goal_resp.json()["id"]

    withdrawal_resp = client.post(
        f"/api/savings/{goal_id}/contributions",
        headers=headers,
        json={"amount": "-50.00", "contribution_date": "2026-07-10", "note": "prelievo"},
    )
    assert withdrawal_resp.status_code == 400
    assert "amount" in withdrawal_resp.json()["field_errors"]
