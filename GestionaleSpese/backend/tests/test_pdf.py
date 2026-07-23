def test_export_pdf_returns_pdf_content_type(client, auth_headers, seed_categories):
    headers = auth_headers()
    category = seed_categories["Spesa"]

    client.post(
        "/api/transactions",
        headers=headers,
        json={"type": "expense", "category_id": category.id, "amount": "25.00", "transaction_date": "2026-07-10"},
    )

    resp = client.get("/api/reports/pdf", headers=headers)
    assert resp.status_code == 200
    assert resp.headers["content-type"] == "application/pdf"
    assert resp.content[:4] == b"%PDF"


def test_export_pdf_with_filters_and_no_transactions(client, auth_headers, seed_categories):
    headers = auth_headers()
    resp = client.get(
        "/api/reports/pdf",
        headers=headers,
        params={"start_date": "2020-01-01", "end_date": "2020-12-31", "type": "expense"},
    )
    assert resp.status_code == 200
    assert resp.headers["content-type"] == "application/pdf"
