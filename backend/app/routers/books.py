from typing import List, Optional
from fastapi import APIRouter, Depends, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import get_current_user, require_admin
from app.database import get_db
from app.services import library_service

router = APIRouter(prefix="/books", tags=["Books"])


@router.get("", response_model=List[schemas.BookResponse])
def get_books(
    search: Optional[str] = None,
    category: Optional[str] = None,
    available_only: bool = False,
    db: Session = Depends(get_db),
    _: models.User = Depends(get_current_user),
):
    return library_service.list_books(
        db=db,
        search=search,
        category=category,
        available_only=available_only,
    )


@router.get("/categories", response_model=List[str])
def get_categories(
    db: Session = Depends(get_db),
    _: models.User = Depends(get_current_user),
):
    rows = db.query(models.Book.category).distinct().all()
    return sorted([row[0] for row in rows if row[0]])


@router.get("/export")
def export_books_csv(
    db: Session = Depends(get_db),
    _: models.User = Depends(get_current_user),
):
    csv_content = library_service.export_books_csv(db=db)
    return StreamingResponse(
        iter([csv_content]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=libradesk_books.csv"},
    )


@router.get("/{book_id}", response_model=schemas.BookResponse)
def get_book(
    book_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(get_current_user),
):
    return library_service.get_book_by_id(db=db, book_id=book_id)


@router.get("/{book_id}/reviews", response_model=List[schemas.ReviewResponse])
def list_reviews(
    book_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(get_current_user),
):
    return library_service.get_book_reviews(db=db, book_id=book_id)


@router.post("/{book_id}/reviews", response_model=schemas.ReviewResponse, status_code=status.HTTP_201_CREATED)
def create_review(
    book_id: int,
    review_data: schemas.ReviewCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return library_service.add_book_review(
        db=db,
        book_id=book_id,
        user=current_user,
        review_data=review_data,
    )


@router.post("", response_model=schemas.BookResponse, status_code=status.HTTP_201_CREATED)
def add_book(
    book_data: schemas.BookCreate,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_admin),
):
    return library_service.create_book(db=db, book_data=book_data)


@router.put("/{book_id}", response_model=schemas.BookResponse)
def update_book(
    book_id: int,
    update_data: schemas.BookUpdate,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_admin),
):
    return library_service.update_book(db=db, book_id=book_id, update_data=update_data)


@router.delete("/{book_id}")
def remove_book(
    book_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_admin),
):
    return library_service.delete_book(db=db, book_id=book_id)