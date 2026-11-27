import os
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import models
from app.config import DAILY_FINE_RATE
from app.database import Base, get_db
from app.main import app

TEST_DB_PATH = "./test_library.db"
TEST_DATABASE_URL = f"sqlite:///{TEST_DB_PATH}"

engine = create_engine(
    TEST_DATABASE_URL, connect_args={"check_same_thread": False}
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def setup_and_teardown_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)
    engine.dispose()
    if os.path.exists(TEST_DB_PATH):
        os.remove(TEST_DB_PATH)


client = TestClient(app)


def register_and_get_token(full_name: str, email: str, password: str, role: str):
    res = client.post(
        "/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": password,
            "role": role,
        },
    )
    assert res.status_code == 201
    data = res.json()
    return data["access_token"], data["user"]["id"]


def test_health_check():
    res = client.get("/")
    assert res.status_code == 200
    assert res.json()["status"] == "online"


def test_auth_and_role_permissions():
    admin_token, _ = register_and_get_token(
        "Admin User", "admin@test.com", "pass1234", "admin"
    )
    member_token, _ = register_and_get_token(
        "Member User", "member@test.com", "pass1234", "member"
    )

    book_payload = {
        "book_code": "T101",
        "title": "System Design Interview",
        "author": "Alex Xu",
        "isbn": "9781736049112",
        "category": "Architecture",
        "total_copies": 2,
    }

    member_res = client.post(
        "/books",
        json=book_payload,
        headers={"Authorization": f"Bearer {member_token}"},
    )
    assert member_res.status_code == 403

    admin_res = client.post(
        "/books",
        json=book_payload,
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert admin_res.status_code == 201
    assert admin_res.json()["book_code"] == "T101"


def test_renewal_reservation_reviews_and_csv_export():
    admin_token, _ = register_and_get_token(
        "Admin User", "admin@test.com", "pass1234", "admin"
    )
    member1_token, member1_id = register_and_get_token(
        "Reader One", "reader1@test.com", "pass1234", "member"
    )
    member2_token, member2_id = register_and_get_token(
        "Reader Two", "reader2@test.com", "pass1234", "member"
    )

    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    m1_headers = {"Authorization": f"Bearer {member1_token}"}
    m2_headers = {"Authorization": f"Bearer {member2_token}"}

    # 1. Create a single-copy book
    book_res = client.post(
        "/books",
        json={
            "book_code": "T303",
            "title": "Domain-Driven Design",
            "author": "Eric Evans",
            "isbn": "9780321125217",
            "category": "Software Engineering",
            "total_copies": 1,
        },
        headers=admin_headers,
    )
    book_id = book_res.json()["id"]

    # 2. Reader 1 borrows the book
    issue_res = client.post(
        "/transactions/issue",
        json={"user_id": member1_id, "book_id": book_id, "loan_days": 7},
        headers=m1_headers,
    )
    assert issue_res.status_code == 201
    tx_id = issue_res.json()["id"]

    # 3. Reader 1 renews once (+7 days) -> succeeds
    renew_res = client.post(f"/transactions/renew/{tx_id}", headers=m1_headers)
    assert renew_res.status_code == 200
    assert renew_res.json()["renewal_count"] == 1

    # 4. Reader 2 joins waitlist while stock is 0
    reserve_res = client.post(
        "/transactions/reserve",
        json={"book_id": book_id},
        headers=m2_headers,
    )
    assert reserve_res.status_code == 201
    assert reserve_res.json()["queue_position"] == 1

    # 5. Reader 1 cannot renew again while waitlist is pending
    blocked_renew = client.post(f"/transactions/renew/{tx_id}", headers=m1_headers)
    assert blocked_renew.status_code == 400

    # 6. Reader 1 posts a 5-star review
    rev_res = client.post(
        f"/books/{book_id}/reviews",
        json={"rating": 5, "comment": "Essential architecture patterns."},
        headers=m1_headers,
    )
    assert rev_res.status_code == 201

    updated_book = client.get(f"/books/{book_id}", headers=admin_headers).json()
    assert updated_book["average_rating"] == 5.0
    assert updated_book["review_count"] == 1

    # 7. Export books CSV
    csv_res = client.get("/books/export", headers=admin_headers)
    assert csv_res.status_code == 200
    assert "Domain-Driven Design" in csv_res.text


def test_overdue_fine_settlement_and_borrow_limit():
    admin_token, _ = register_and_get_token(
        "Admin User", "admin@test.com", "pass1234", "admin"
    )
    member_token, member_id = register_and_get_token(
        "Student User", "student@test.com", "pass1234", "member"
    )
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    member_headers = {"Authorization": f"Bearer {member_token}"}

    # Create 4 books to test max 3 active loans per member
    book_ids = []
    for idx in range(1, 5):
        res = client.post(
            "/books",
            json={
                "book_code": f"LIM{idx}",
                "title": f"Book {idx}",
                "author": "Author",
                "isbn": f"97800000000{idx}X",
                "category": "General",
                "total_copies": 2,
            },
            headers=admin_headers,
        )
        book_ids.append(res.json()["id"])

    tx_ids = []
    for b_id in book_ids[:3]:
        res = client.post(
            "/transactions/issue",
            json={"user_id": member_id, "book_id": b_id},
            headers=member_headers,
        )
        assert res.status_code == 201
        tx_ids.append(res.json()["id"])

    # 4th simultaneous borrow must be blocked
    fourth_res = client.post(
        "/transactions/issue",
        json={"user_id": member_id, "book_id": book_ids[3]},
        headers=member_headers,
    )
    assert fourth_res.status_code == 400

    # Simulate 2 overdue days on first loan, return it, and settle fine
    db = TestingSessionLocal()
    tx_record = db.query(models.Transaction).filter(models.Transaction.id == tx_ids[0]).first()
    tx_record.due_date = datetime.now(timezone.utc) - timedelta(days=2)
    db.commit()
    db.close()

    ret_res = client.post(f"/transactions/return/{tx_ids[0]}", headers=admin_headers)
    assert ret_res.status_code == 200
    assert ret_res.json()["fine_amount"] == round(2 * DAILY_FINE_RATE, 2)
    assert ret_res.json()["fine_paid"] is False

    settle_res = client.post(f"/transactions/settle-fine/{tx_ids[0]}", headers=admin_headers)
    assert settle_res.status_code == 200
    assert settle_res.json()["fine_paid"] is True