from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


# ==================== AUTH & USER SCHEMAS ====================

class UserCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=100)
    role: str = Field(default="member")

    @field_validator("role")
    @classmethod
    def validate_role(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if cleaned not in ("admin", "member"):
            raise ValueError("Role must be either 'admin' or 'member'.")
        return cleaned


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# ==================== BOOK SCHEMAS ====================

class BookCreate(BaseModel):
    book_code: str = Field(..., min_length=2, max_length=20)
    title: str = Field(..., min_length=1, max_length=200)
    author: str = Field(..., min_length=1, max_length=150)
    isbn: str = Field(..., min_length=5, max_length=30)
    category: str = Field(default="General", max_length=80)
    total_copies: int = Field(default=1, ge=1, le=500)

    @field_validator("book_code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return value.strip().upper()

    @field_validator("title", "author", "isbn", "category")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class BookUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    author: Optional[str] = Field(default=None, min_length=1, max_length=150)
    isbn: Optional[str] = Field(default=None, min_length=5, max_length=30)
    category: Optional[str] = Field(default=None, max_length=80)
    total_copies: Optional[int] = Field(default=None, ge=1, le=500)


class BookResponse(BaseModel):
    id: int
    book_code: str
    title: str
    author: str
    isbn: str
    category: str
    total_copies: int
    available_copies: int
    average_rating: float = 0.0
    review_count: int = 0
    pending_reservations_count: int = 0
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ==================== TRANSACTION SCHEMAS ====================

class IssueBookRequest(BaseModel):
    user_id: int
    book_id: int
    loan_days: Optional[int] = Field(default=None, ge=1, le=60)


class TransactionResponse(BaseModel):
    id: int
    user_id: int
    book_id: int
    issue_date: datetime
    due_date: datetime
    return_date: Optional[datetime] = None
    fine_amount: float
    fine_paid: bool = False
    renewal_count: int = 0
    status: str
    user: UserResponse
    book: BookResponse

    model_config = ConfigDict(from_attributes=True)


# ==================== RESERVATION & REVIEW SCHEMAS ====================

class ReservationRequest(BaseModel):
    book_id: int
    user_id: Optional[int] = None


class ReservationResponse(BaseModel):
    id: int
    user_id: int
    book_id: int
    created_at: datetime
    status: str
    queue_position: Optional[int] = None
    user: UserResponse
    book: BookResponse

    model_config = ConfigDict(from_attributes=True)


class ReviewCreate(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    comment: str = Field(..., min_length=3, max_length=500)

    @field_validator("comment")
    @classmethod
    def clean_comment(cls, value: str) -> str:
        return value.strip()


class ReviewResponse(BaseModel):
    id: int
    user_id: int
    book_id: int
    rating: int
    comment: str
    created_at: datetime
    user: UserResponse

    model_config = ConfigDict(from_attributes=True)


# ==================== DASHBOARD ANALYTICS ====================

class DashboardStats(BaseModel):
    total_titles: int
    total_copies: int
    available_copies: int
    active_loans: int
    overdue_loans: int
    total_fines_collected: float
    total_members: int