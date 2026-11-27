import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_DB_PATH = os.path.join(BASE_DIR, "library.db").replace("\\", "/")

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DEFAULT_DB_PATH}")
SECRET_KEY = os.getenv("SECRET_KEY", "libradesk-super-secret-jwt-key-2026")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24

DEFAULT_LOAN_DAYS = 14
RENEWAL_DAYS = 7
MAX_RENEWALS = 2
MAX_ACTIVE_LOANS_PER_MEMBER = 3
DAILY_FINE_RATE = 10.0