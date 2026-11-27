import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from app import models
from app.auth import hash_password
from app.database import Base, SessionLocal, engine
from app.logger import log_event
from app.routers import auth, books, transactions, users


def run_sqlite_migrations() -> None:
    """Safely adds new columns to existing SQLite tables if upgrading in-place."""
    inspector = inspect(engine)
    if "transactions" in inspector.get_table_names():
        existing_cols = {col["name"] for col in inspector.get_columns("transactions")}
        with engine.begin() as conn:
            if "fine_paid" not in existing_cols:
                conn.execute(
                    text("ALTER TABLE transactions ADD COLUMN fine_paid BOOLEAN NOT NULL DEFAULT 0")
                )
            if "renewal_count" not in existing_cols:
                conn.execute(
                    text("ALTER TABLE transactions ADD COLUMN renewal_count INTEGER NOT NULL DEFAULT 0")
                )


def seed_initial_data() -> None:
    """Seeds demo accounts and sample books if the database is empty."""
    db = SessionLocal()
    try:
        if db.query(models.User).count() > 0:
            return

        admin_user = models.User(
            full_name="Library Admin",
            email="admin@library.com",
            hashed_password=hash_password("admin123"),
            role="admin",
        )
        member_user = models.User(
            full_name="Prince Kumar",
            email="member@library.com",
            hashed_password=hash_password("member123"),
            role="member",
        )
        db.add_all([admin_user, member_user])

        sample_books = [
            models.Book(
                book_code="B101",
                title="Clean Code",
                author="Robert C. Martin",
                isbn="9780132350884",
                category="Software Engineering",
                total_copies=5,
                available_copies=5,
            ),
            models.Book(
                book_code="B102",
                title="Atomic Habits",
                author="James Clear",
                isbn="9780735211292",
                category="Self-Development",
                total_copies=4,
                available_copies=4,
            ),
            models.Book(
                book_code="B103",
                title="Designing Data-Intensive Applications",
                author="Martin Kleppmann",
                isbn="9781449373320",
                category="Database Systems",
                total_copies=3,
                available_copies=3,
            ),
            models.Book(
                book_code="B104",
                title="The Pragmatic Programmer",
                author="Andrew Hunt & David Thomas",
                isbn="9780135957059",
                category="Software Engineering",
                total_copies=4,
                available_copies=4,
            ),
            models.Book(
                book_code="B105",
                title="Deep Work",
                author="Cal Newport",
                isbn="9781455586691",
                category="Productivity",
                total_copies=2,
                available_copies=2,
            ),
            models.Book(
                book_code="B106",
                title="Introduction to Algorithms",
                author="Thomas H. Cormen",
                isbn="9780262046305",
                category="Computer Science",
                total_copies=3,
                available_copies=3,
            ),
        ]
        db.add_all(sample_books)
        db.commit()
        log_event("Database seeded with demo accounts and sample book catalog.")
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    run_sqlite_migrations()
    seed_initial_data()
    yield


app = FastAPI(
    title="Library Management System API",
    description="Full-stack REST API for book inventory, reservations, reviews, lending transactions, and fine tracking.",
    version="1.1.0",
    lifespan=lifespan,
)

extra_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        *extra_origins,
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(books.router)
app.include_router(transactions.router)
app.include_router(users.router)


@app.get("/", tags=["Health"])
def health_check():
    return {"status": "online", "message": "Library Management System API is running."}