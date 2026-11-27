from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import get_current_user, require_admin
from app.database import get_db
from app.services import library_service

router = APIRouter(prefix="/transactions", tags=["Transactions"])


@router.get("/stats", response_model=schemas.DashboardStats)
def dashboard_stats(
    db: Session = Depends(get_db),
    _: models.User = Depends(get_current_user),
):
    return library_service.get_dashboard_stats(db=db)


@router.get("/history", response_model=List[schemas.TransactionResponse])
def transaction_history(
    status_filter: Optional[str] = None,
    user_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    target_user_id = current_user.id if current_user.role != "admin" else user_id
    return library_service.get_transactions(
        db=db,
        user_id=target_user_id,
        status_filter=status_filter,
    )


@router.get("/export")
def export_transactions_csv(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    target_user_id = None if current_user.role == "admin" else current_user.id
    csv_content = library_service.export_transactions_csv(db=db, user_id=target_user_id)
    return StreamingResponse(
        iter([csv_content]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=libradesk_transactions.csv"},
    )


@router.post("/issue", response_model=schemas.TransactionResponse, status_code=status.HTTP_201_CREATED)
def issue_book(
    request: schemas.IssueBookRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if current_user.role != "admin" and request.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Members can only borrow books for their own account.",
        )
    return library_service.issue_book(db=db, request=request)


@router.post("/renew/{transaction_id}", response_model=schemas.TransactionResponse)
def renew_book(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return library_service.renew_book(
        db=db,
        transaction_id=transaction_id,
        current_user=current_user,
    )


@router.post("/return/{transaction_id}", response_model=schemas.TransactionResponse)
def return_book(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    tx = db.query(models.Transaction).filter(models.Transaction.id == transaction_id).first()
    if not tx:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transaction record not found.",
        )
    if current_user.role != "admin" and tx.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only return your own borrowed books.",
        )
    return library_service.return_book(db=db, transaction_id=transaction_id)


@router.post("/settle-fine/{transaction_id}", response_model=schemas.TransactionResponse)
def settle_fine(
    transaction_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_admin),
):
    return library_service.settle_fine(db=db, transaction_id=transaction_id)


# ==================== RESERVATION WAITLIST ENDPOINTS ====================

@router.get("/reservations", response_model=List[schemas.ReservationResponse])
def list_reservations(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    target_user_id = None if current_user.role == "admin" else current_user.id
    return library_service.get_reservations(db=db, user_id=target_user_id)


@router.post("/reserve", response_model=schemas.ReservationResponse, status_code=status.HTTP_201_CREATED)
def reserve_book(
    request: schemas.ReservationRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    target_user_id = (
        request.user_id
        if (current_user.role == "admin" and request.user_id is not None)
        else current_user.id
    )
    return library_service.reserve_book(
        db=db,
        book_id=request.book_id,
        user_id=target_user_id,
    )


@router.post("/reservations/{reservation_id}/cancel", response_model=schemas.ReservationResponse)
def cancel_reservation(
    reservation_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return library_service.cancel_reservation(
        db=db,
        reservation_id=reservation_id,
        current_user=current_user,
    )