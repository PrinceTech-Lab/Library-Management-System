import csv
import io
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app import models, schemas
from app.config import (
    DAILY_FINE_RATE,
    DEFAULT_LOAN_DAYS,
    MAX_ACTIVE_LOANS_PER_MEMBER,
    MAX_RENEWALS,
    RENEWAL_DAYS,
)
from app.logger import log_event


# ==================== BOOK OPERATIONS ====================

def create_book(db: Session, book_data: schemas.BookCreate) -> models.Book:
    existing_code = (
        db.query(models.Book)
        .filter(models.Book.book_code == book_data.book_code)
        .first()
    )
    if existing_code:
        log_event(f"Failed to add book {book_data.book_code}: Book code already exists.")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Book code '{book_data.book_code}' already exists.",
        )

    existing_isbn = (
        db.query(models.Book)
        .filter(models.Book.isbn == book_data.isbn)
        .first()
    )
    if existing_isbn:
        log_event(f"Failed to add book ISBN {book_data.isbn}: ISBN already exists.")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"ISBN '{book_data.isbn}' already exists.",
        )

    new_book = models.Book(
        book_code=book_data.book_code,
        title=book_data.title,
        author=book_data.author,
        isbn=book_data.isbn,
        category=book_data.category,
        total_copies=book_data.total_copies,
        available_copies=book_data.total_copies,
    )
    db.add(new_book)
    db.commit()
    db.refresh(new_book)

    log_event(f"Book added: {new_book.book_code} - {new_book.title} ({new_book.total_copies} copies)")
    return get_book_by_id(db, new_book.id)


def list_books(
    db: Session,
    search: Optional[str] = None,
    category: Optional[str] = None,
    available_only: bool = False,
) -> List[models.Book]:
    query = db.query(models.Book).options(
        joinedload(models.Book.reviews),
        joinedload(models.Book.reservations),
    )

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                models.Book.book_code.ilike(term),
                models.Book.title.ilike(term),
                models.Book.author.ilike(term),
                models.Book.isbn.ilike(term),
            )
        )

    if category and category.strip() and category.strip().lower() != "all":
        query = query.filter(models.Book.category.ilike(category.strip()))

    if available_only:
        query = query.filter(models.Book.available_copies > 0)

    return query.order_by(models.Book.created_at.desc()).all()


def get_book_by_id(db: Session, book_id: int) -> models.Book:
    book = (
        db.query(models.Book)
        .options(
            joinedload(models.Book.reviews),
            joinedload(models.Book.reservations),
        )
        .filter(models.Book.id == book_id)
        .first()
    )
    if not book:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Book not found.",
        )
    return book


def update_book(
    db: Session, book_id: int, update_data: schemas.BookUpdate
) -> models.Book:
    book = get_book_by_id(db, book_id)

    if update_data.isbn and update_data.isbn.strip() != book.isbn:
        duplicate_isbn = (
            db.query(models.Book)
            .filter(models.Book.isbn == update_data.isbn.strip(), models.Book.id != book_id)
            .first()
        )
        if duplicate_isbn:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"ISBN '{update_data.isbn}' belongs to another book.",
            )
        book.isbn = update_data.isbn.strip()

    if update_data.title is not None:
        book.title = update_data.title.strip()
    if update_data.author is not None:
        book.author = update_data.author.strip()
    if update_data.category is not None:
        book.category = update_data.category.strip()

    if update_data.total_copies is not None:
        issued_copies = book.total_copies - book.available_copies
        if update_data.total_copies < issued_copies:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot reduce total copies below currently issued count ({issued_copies}).",
            )
        book.total_copies = update_data.total_copies
        book.available_copies = update_data.total_copies - issued_copies

    db.commit()
    db.refresh(book)
    log_event(f"Book updated: {book.book_code} - {book.title}")
    return get_book_by_id(db, book.id)


def delete_book(db: Session, book_id: int) -> dict:
    book = get_book_by_id(db, book_id)

    if book.available_copies < book.total_copies:
        log_event(f"Failed to remove book {book.book_code}: Copies are currently issued.")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete a book while copies are currently issued.",
        )

    existing_tx = (
        db.query(models.Transaction)
        .filter(models.Transaction.book_id == book_id)
        .first()
    )
    if existing_tx:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete a book that has historical loan transactions.",
        )

    code, title = book.book_code, book.title
    db.delete(book)
    db.commit()
    log_event(f"Book removed: {code} - {title}")
    return {"message": f"Book '{title}' ({code}) deleted successfully."}


# ==================== BORROWING LIMITS & TRANSACTION OPERATIONS ====================

def check_borrow_limit(db: Session, user_id: int) -> None:
    active_count = (
        db.query(func.count(models.Transaction.id))
        .filter(
            models.Transaction.user_id == user_id,
            models.Transaction.status == "issued",
        )
        .scalar()
        or 0
    )
    if active_count >= MAX_ACTIVE_LOANS_PER_MEMBER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Borrowing limit reached: members can hold at most "
                f"{MAX_ACTIVE_LOANS_PER_MEMBER} active books simultaneously."
            ),
        )


def issue_book(
    db: Session, request: schemas.IssueBookRequest
) -> models.Transaction:
    user = db.query(models.User).filter(models.User.id == request.user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member account not found.",
        )

    book = get_book_by_id(db, request.book_id)

    if book.available_copies <= 0:
        log_event(f"Failed to issue {book.book_code}: No copies available.")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No copies available for this book. Join the reservation waitlist instead.",
        )

    # Enforce per-member active loan limit
    check_borrow_limit(db, user.id)

    active_duplicate = (
        db.query(models.Transaction)
        .filter(
            models.Transaction.user_id == request.user_id,
            models.Transaction.book_id == request.book_id,
            models.Transaction.status == "issued",
        )
        .first()
    )
    if active_duplicate:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This member already has an active copy of this book.",
        )

    # Enforce FIFO reservation waitlist priority when copies become available
    first_pending = (
        db.query(models.Reservation)
        .options(joinedload(models.Reservation.user))
        .filter(
            models.Reservation.book_id == book.id,
            models.Reservation.status == "pending",
        )
        .order_by(models.Reservation.created_at.asc(), models.Reservation.id.asc())
        .first()
    )
    if first_pending:
        if first_pending.user_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"This book is reserved for {first_pending.user.full_name} "
                    f"(next in the waitlist)."
                ),
            )
        first_pending.status = "fulfilled"

    loan_days = request.loan_days if request.loan_days is not None else DEFAULT_LOAN_DAYS
    now = datetime.now(timezone.utc)
    due_date = now + timedelta(days=loan_days)

    book.available_copies -= 1
    transaction = models.Transaction(
        user_id=user.id,
        book_id=book.id,
        issue_date=now,
        due_date=due_date,
        status="issued",
    )
    db.add(transaction)
    db.commit()
    db.refresh(transaction)

    log_event(f"Book issued: {book.book_code} to {user.email} (Due: {due_date.date()})")
    return (
        db.query(models.Transaction)
        .options(joinedload(models.Transaction.user), joinedload(models.Transaction.book))
        .filter(models.Transaction.id == transaction.id)
        .first()
    )


def renew_book(
    db: Session, transaction_id: int, current_user: models.User
) -> models.Transaction:
    transaction = (
        db.query(models.Transaction)
        .options(joinedload(models.Transaction.user), joinedload(models.Transaction.book))
        .filter(models.Transaction.id == transaction_id)
        .first()
    )
    if not transaction:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transaction record not found.",
        )

    if current_user.role != "admin" and transaction.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only renew your own borrowed books.",
        )

    if transaction.status != "issued":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only active loans can be renewed.",
        )

    now = datetime.now(timezone.utc)
    due = transaction.due_date
    if due.tzinfo is None:
        due = due.replace(tzinfo=timezone.utc)

    if now > due:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Overdue books cannot be renewed. Please return the book first.",
        )

    if (transaction.renewal_count or 0) >= MAX_RENEWALS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Maximum renewal limit ({MAX_RENEWALS} renewals) reached for this loan.",
        )

    has_waitlist = (
        db.query(models.Reservation)
        .filter(
            models.Reservation.book_id == transaction.book_id,
            models.Reservation.status == "pending",
        )
        .first()
    )
    if has_waitlist:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot renew: another member is waiting in the reservation queue for this book.",
        )

    transaction.due_date = due + timedelta(days=RENEWAL_DAYS)
    transaction.renewal_count = (transaction.renewal_count or 0) + 1
    db.commit()
    db.refresh(transaction)

    log_event(
        f"Book renewed: {transaction.book.book_code} by {transaction.user.email} "
        f"(Renewal #{transaction.renewal_count}, New Due: {transaction.due_date.date()})"
    )
    return transaction


def return_book(db: Session, transaction_id: int) -> models.Transaction:
    transaction = (
        db.query(models.Transaction)
        .options(joinedload(models.Transaction.user), joinedload(models.Transaction.book))
        .filter(models.Transaction.id == transaction_id)
        .first()
    )
    if not transaction:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transaction record not found.",
        )

    if transaction.status == "returned":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This book has already been returned.",
        )

    now = datetime.now(timezone.utc)
    due = transaction.due_date
    if due.tzinfo is None:
        due = due.replace(tzinfo=timezone.utc)

    overdue_days = max(0, (now - due).days)
    fine = round(overdue_days * DAILY_FINE_RATE, 2)

    transaction.return_date = now
    transaction.fine_amount = fine
    transaction.fine_paid = fine == 0.0
    transaction.status = "returned"

    book = transaction.book
    book.available_copies = min(book.total_copies, book.available_copies + 1)

    db.commit()
    db.refresh(transaction)

    log_event(
        f"Book returned: {book.book_code} by {transaction.user.email} | Fine: {fine}"
    )
    return transaction


def settle_fine(db: Session, transaction_id: int) -> models.Transaction:
    transaction = (
        db.query(models.Transaction)
        .options(joinedload(models.Transaction.user), joinedload(models.Transaction.book))
        .filter(models.Transaction.id == transaction_id)
        .first()
    )
    if not transaction:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transaction record not found.",
        )

    if (transaction.fine_amount or 0) <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This transaction has no overdue fine to settle.",
        )

    if transaction.fine_paid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This overdue fine has already been settled.",
        )

    transaction.fine_paid = True
    db.commit()
    db.refresh(transaction)

    log_event(
        f"Fine settled: ₹{transaction.fine_amount:.2f} for {transaction.user.email} "
        f"(Transaction #{transaction.id})"
    )
    return transaction


def get_transactions(
    db: Session,
    user_id: Optional[int] = None,
    status_filter: Optional[str] = None,
) -> List[models.Transaction]:
    query = db.query(models.Transaction).options(
        joinedload(models.Transaction.user),
        joinedload(models.Transaction.book),
    )

    if user_id is not None:
        query = query.filter(models.Transaction.user_id == user_id)

    if status_filter and status_filter.strip().lower() in ("issued", "returned"):
        query = query.filter(models.Transaction.status == status_filter.strip().lower())

    return query.order_by(models.Transaction.issue_date.desc()).all()


# ==================== RESERVATION WAITLIST OPERATIONS ====================

def reserve_book(
    db: Session, book_id: int, user_id: int
) -> schemas.ReservationResponse:
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member account not found.",
        )

    book = get_book_by_id(db, book_id)

    if book.available_copies > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Copies are currently available in stock—borrow the book directly.",
        )

    already_borrowed = (
        db.query(models.Transaction)
        .filter(
            models.Transaction.user_id == user_id,
            models.Transaction.book_id == book_id,
            models.Transaction.status == "issued",
        )
        .first()
    )
    if already_borrowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You already have an active copy of this book.",
        )

    existing_reservation = (
        db.query(models.Reservation)
        .filter(
            models.Reservation.user_id == user_id,
            models.Reservation.book_id == book_id,
            models.Reservation.status == "pending",
        )
        .first()
    )
    if existing_reservation:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You are already in the waitlist for this book.",
        )

    reservation = models.Reservation(
        user_id=user_id,
        book_id=book_id,
        status="pending",
    )
    db.add(reservation)
    db.commit()
    db.refresh(reservation)

    pending_list = (
        db.query(models.Reservation)
        .filter(
            models.Reservation.book_id == book_id,
            models.Reservation.status == "pending",
        )
        .order_by(models.Reservation.created_at.asc(), models.Reservation.id.asc())
        .all()
    )
    position = next(
        (idx + 1 for idx, r in enumerate(pending_list) if r.id == reservation.id),
        1,
    )

    log_event(
        f"Book reserved: {book.book_code} by {user.email} (Queue Position #{position})"
    )

    loaded = (
        db.query(models.Reservation)
        .options(joinedload(models.Reservation.user), joinedload(models.Reservation.book))
        .filter(models.Reservation.id == reservation.id)
        .first()
    )
    resp = schemas.ReservationResponse.model_validate(loaded)
    resp.queue_position = position
    return resp


def cancel_reservation(
    db: Session, reservation_id: int, current_user: models.User
) -> schemas.ReservationResponse:
    reservation = (
        db.query(models.Reservation)
        .options(joinedload(models.Reservation.user), joinedload(models.Reservation.book))
        .filter(models.Reservation.id == reservation_id)
        .first()
    )
    if not reservation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reservation record not found.",
        )

    if current_user.role != "admin" and reservation.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only cancel your own reservations.",
        )

    if reservation.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only pending reservations can be cancelled.",
        )

    reservation.status = "cancelled"
    db.commit()
    db.refresh(reservation)

    log_event(
        f"Reservation cancelled: #{reservation.id} for {reservation.book.book_code} "
        f"by {reservation.user.email}"
    )
    return schemas.ReservationResponse.model_validate(reservation)


def get_reservations(
    db: Session, user_id: Optional[int] = None
) -> List[schemas.ReservationResponse]:
    all_rows = (
        db.query(models.Reservation)
        .options(joinedload(models.Reservation.user), joinedload(models.Reservation.book))
        .order_by(models.Reservation.created_at.asc(), models.Reservation.id.asc())
        .all()
    )

    # Calculate FIFO queue position per book for pending reservations
    book_counters: dict[int, int] = {}
    position_map: dict[int, int] = {}
    for row in all_rows:
        if row.status == "pending":
            book_counters[row.book_id] = book_counters.get(row.book_id, 0) + 1
            position_map[row.id] = book_counters[row.book_id]

    results: List[schemas.ReservationResponse] = []
    for row in reversed(all_rows):
        if user_id is not None and row.user_id != user_id:
            continue
        item = schemas.ReservationResponse.model_validate(row)
        item.queue_position = position_map.get(row.id)
        results.append(item)

    return results


# ==================== BOOK RATINGS & MEMBER REVIEWS ====================

def add_book_review(
    db: Session,
    book_id: int,
    user: models.User,
    review_data: schemas.ReviewCreate,
) -> models.Review:
    book = get_book_by_id(db, book_id)

    if user.role != "admin":
        has_borrowed = (
            db.query(models.Transaction)
            .filter(
                models.Transaction.user_id == user.id,
                models.Transaction.book_id == book_id,
            )
            .first()
        )
        if not has_borrowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only review books you have borrowed from the library.",
            )

    existing_review = (
        db.query(models.Review)
        .filter(
            models.Review.user_id == user.id,
            models.Review.book_id == book_id,
        )
        .first()
    )
    if existing_review:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You have already submitted a review for this book.",
        )

    review = models.Review(
        user_id=user.id,
        book_id=book_id,
        rating=review_data.rating,
        comment=review_data.comment,
    )
    db.add(review)
    db.commit()
    db.refresh(review)

    log_event(
        f"Review added: {book.book_code} rated {review.rating}/5 by {user.email}"
    )
    return (
        db.query(models.Review)
        .options(joinedload(models.Review.user))
        .filter(models.Review.id == review.id)
        .first()
    )


def get_book_reviews(db: Session, book_id: int) -> List[models.Review]:
    get_book_by_id(db, book_id)
    return (
        db.query(models.Review)
        .options(joinedload(models.Review.user))
        .filter(models.Review.book_id == book_id)
        .order_by(models.Review.created_at.desc())
        .all()
    )


# ==================== ONE-CLICK CSV EXPORTS ====================

def export_books_csv(db: Session) -> str:
    books = list_books(db)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Book Code",
        "Title",
        "Author",
        "ISBN",
        "Category",
        "Total Copies",
        "Available Copies",
        "Average Rating",
        "Review Count",
    ])
    for b in books:
        writer.writerow([
            b.book_code,
            b.title,
            b.author,
            b.isbn,
            b.category,
            b.total_copies,
            b.available_copies,
            b.average_rating,
            b.review_count,
        ])
    return output.getvalue()


def export_transactions_csv(db: Session, user_id: Optional[int] = None) -> str:
    transactions = get_transactions(db, user_id=user_id)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Transaction ID",
        "Book Code",
        "Book Title",
        "Member Name",
        "Member Email",
        "Issue Date",
        "Due Date",
        "Return Date",
        "Renewals",
        "Status",
        "Fine Amount",
        "Fine Paid",
    ])
    for tx in transactions:
        writer.writerow([
            tx.id,
            tx.book.book_code,
            tx.book.title,
            tx.user.full_name,
            tx.user.email,
            tx.issue_date.strftime("%Y-%m-%d"),
            tx.due_date.strftime("%Y-%m-%d"),
            tx.return_date.strftime("%Y-%m-%d") if tx.return_date else "",
            tx.renewal_count,
            tx.status,
            f"{tx.fine_amount:.2f}",
            "Yes" if tx.fine_paid else "No",
        ])
    return output.getvalue()


# ==================== DASHBOARD ANALYTICS ====================

def get_dashboard_stats(db: Session) -> schemas.DashboardStats:
    now_naive = datetime.now(timezone.utc).replace(tzinfo=None)

    total_titles = db.query(func.count(models.Book.id)).scalar() or 0
    total_copies = db.query(func.coalesce(func.sum(models.Book.total_copies), 0)).scalar() or 0
    available_copies = (
        db.query(func.coalesce(func.sum(models.Book.available_copies), 0)).scalar() or 0
    )
    active_loans = (
        db.query(func.count(models.Transaction.id))
        .filter(models.Transaction.status == "issued")
        .scalar()
        or 0
    )
    overdue_loans = (
        db.query(func.count(models.Transaction.id))
        .filter(
            models.Transaction.status == "issued",
            models.Transaction.due_date < now_naive,
        )
        .scalar()
        or 0
    )
    total_fines = (
        db.query(func.coalesce(func.sum(models.Transaction.fine_amount), 0.0)).scalar()
        or 0.0
    )
    total_members = (
        db.query(func.count(models.User.id))
        .filter(models.User.role == "member")
        .scalar()
        or 0
    )

    return schemas.DashboardStats(
        total_titles=total_titles,
        total_copies=total_copies,
        available_copies=available_copies,
        active_loans=active_loans,
        overdue_loans=overdue_loans,
        total_fines_collected=round(float(total_fines), 2),
        total_members=total_members,
    )