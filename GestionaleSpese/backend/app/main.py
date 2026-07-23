from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.core.errors import register_exception_handlers
from app.routers import accounts, auth, budgets, categories, recurring, reports, savings, stats, transactions

settings = get_settings()

app = FastAPI(
    title="Gestionale Finanza Personale — API",
    description="API REST per la gestione delle finanze personali (vedi docs/API_CONTRACT.md).",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)

app.include_router(auth.router)
app.include_router(categories.router)
app.include_router(transactions.router)
app.include_router(savings.router)
app.include_router(recurring.router)
app.include_router(reports.router)
app.include_router(stats.router)
app.include_router(budgets.router)
app.include_router(accounts.router)


@app.get("/api/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}
