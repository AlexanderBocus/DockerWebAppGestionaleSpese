from __future__ import annotations

import io
from collections import defaultdict
from datetime import date
from decimal import Decimal

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models.category import Category
from app.models.transaction import Transaction
from app.models.user import User
from sqlalchemy.orm import Session

ZERO = Decimal("0.00")


def _fmt_amount(value: Decimal) -> str:
    return f"{value:,.2f} EUR".replace(",", "X").replace(".", ",").replace("X", ".")


def generate_transactions_report_pdf(
    db: Session,
    user: User,
    transactions: list[Transaction],
    start_date: date | None,
    end_date: date | None,
    type_filter: str | None,
) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=1.8 * cm,
        rightMargin=1.8 * cm,
        topMargin=1.6 * cm,
        bottomMargin=1.6 * cm,
        title="Resoconto Finanziario",
    )
    styles = getSampleStyleSheet()
    elements = []

    period_label = "Tutto il periodo"
    if start_date and end_date:
        period_label = f"{start_date.isoformat()} — {end_date.isoformat()}"
    elif start_date:
        period_label = f"Dal {start_date.isoformat()}"
    elif end_date:
        period_label = f"Fino al {end_date.isoformat()}"

    elements.append(Paragraph("Resoconto Finanziario", styles["Title"]))
    elements.append(Paragraph(f"Utente: {user.full_name} ({user.email})", styles["Normal"]))
    elements.append(Paragraph(f"Periodo: {period_label}", styles["Normal"]))
    if type_filter and type_filter != "all":
        elements.append(Paragraph(f"Tipo: {type_filter}", styles["Normal"]))
    elements.append(Spacer(1, 0.5 * cm))

    income_total = sum((t.amount for t in transactions if t.type == "income"), ZERO)
    expense_total = sum((t.amount for t in transactions if t.type == "expense"), ZERO)
    balance = income_total - expense_total

    summary_data = [
        ["Entrate", _fmt_amount(income_total)],
        ["Uscite", _fmt_amount(expense_total)],
        ["Saldo", _fmt_amount(balance)],
    ]
    summary_table = Table(summary_data, colWidths=[6 * cm, 6 * cm])
    summary_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E8F5E9")),
                ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#FFEBEE")),
                ("BACKGROUND", (0, 2), (-1, 2), colors.HexColor("#E3F2FD")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("ALIGN", (1, 0), (1, -1), "RIGHT"),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(Paragraph("Riepilogo periodo", styles["Heading2"]))
    elements.append(summary_table)
    elements.append(Spacer(1, 0.7 * cm))

    # Totali per categoria
    category_ids = {t.category_id for t in transactions}
    category_names: dict[int, str] = {}
    if category_ids:
        rows = db.query(Category.id, Category.name).filter(Category.id.in_(category_ids)).all()
        category_names = {cid: name for cid, name in rows}

    totals_by_category: dict[int, Decimal] = defaultdict(lambda: ZERO)
    for t in transactions:
        signed = t.amount if t.type == "income" else -t.amount
        totals_by_category[t.category_id] += signed

    if totals_by_category:
        cat_data = [["Categoria", "Totale"]]
        for cat_id, total in sorted(totals_by_category.items(), key=lambda kv: kv[1], reverse=True):
            cat_data.append([category_names.get(cat_id, f"#{cat_id}"), _fmt_amount(total)])
        cat_table = Table(cat_data, colWidths=[9 * cm, 5 * cm])
        cat_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#ECEFF1")),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("ALIGN", (1, 0), (1, -1), "RIGHT"),
                ]
            )
        )
        elements.append(Paragraph("Totali per categoria", styles["Heading2"]))
        elements.append(cat_table)
        elements.append(Spacer(1, 0.7 * cm))

    # Elenco transazioni
    elements.append(Paragraph("Elenco transazioni", styles["Heading2"]))
    tx_data = [["Data", "Tipo", "Categoria", "Descrizione", "Importo"]]
    for t in transactions:
        tx_data.append(
            [
                t.transaction_date.isoformat(),
                "Entrata" if t.type == "income" else "Uscita",
                category_names.get(t.category_id, f"#{t.category_id}"),
                t.description or "",
                _fmt_amount(t.amount),
            ]
        )
    if len(tx_data) == 1:
        tx_data.append(["-", "-", "-", "Nessuna transazione nel periodo selezionato", "-"])

    tx_table = Table(tx_data, colWidths=[2.3 * cm, 2 * cm, 3.2 * cm, 6 * cm, 2.5 * cm], repeatRows=1)
    tx_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#37474F")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
                ("ALIGN", (4, 0), (4, -1), "RIGHT"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F5F5F5")]),
            ]
        )
    )
    elements.append(tx_table)

    doc.build(elements)
    return buffer.getvalue()
