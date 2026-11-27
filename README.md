# LibraDesk — Full-Stack Library Management System

A full-stack **Library Management System** engineered with **FastAPI**, **SQLAlchemy (SQLite)**, and **React (Tailwind CSS)**. Built to manage multi-copy book catalogs, role-based member workflows, lending renewals, reservation waitlists, reader ratings, automated overdue fines, and CSV reporting.

---

## Key Features

- **Role-Based Access Control (RBAC):** JWT-authenticated sessions separating **Librarian (Admin)** permissions (add/edit/delete books, issue books, settle fines, view member directory) from **Member** permissions (browse catalog, live search, self-borrow, join waitlists, renew loans, and review books).
- **Multi-Copy Inventory & Delete Protection:** Tracks `total_copies` vs. `available_copies` per title and blocks deletion of books with active loans or historical transactions.
- **Loan Renewal Engine & Borrowing Limits:** Extends active loans by `+7 days` (up to 2 renewals) while blocking renewals on overdue books or titles with pending reservations, and enforces a 3-book concurrent borrowing cap per member.
- **FIFO Reservation Waitlist:** Automatically switches out-of-stock titles (`0` available copies) to a **Reserve Copy** waitlist queue with priority checkout when copies return.
- **Automated Fine Engine & Settlement:** Computes overdue fines (`₹10/day`) upon return and lets librarians mark penalties as **Paid** from the Lending Desk.
- **Book Ratings & Member Reviews:** Verified borrowers can rate titles (`1–5 ★`) and publish reviews with live average score aggregation.
- **One-Click CSV Reporting & Analytics Dashboard:** Real-time KPI cards, category stock distribution bars, and instant `.csv` exports for both catalog inventory and transaction logs.

---

## Screenshots

### Admin Dashboard & Live Metrics
![LibraDesk Dashboard](docs/assets/dashboard.png)

### Book Catalog & Multi-Copy Inventory
![LibraDesk Book Catalog](docs/assets/catalog.png)

### Lending Desk, Renewals & Waitlist Queue
![LibraDesk Lending Desk](docs/assets/transactions.png)

---

## System Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│  FRONTEND (React 18 + Vite + Tailwind CSS + Axios)          │
│  Login • Dashboard • Catalog • Lending Desk • Members       │
└──────────────────────────────┬──────────────────────────────┘
                               │ REST JSON + JWT Bearer Token
┌──────────────────────────────▼──────────────────────────────┐
│  BACKEND (Python + FastAPI + Pydantic + JWT Auth)           │
│  /auth • /books • /transactions • /users                    │
└──────────────────────────────┬──────────────────────────────┘
                               │ SQLAlchemy ORM
┌──────────────────────────────▼──────────────────────────────┐
│  DATABASE & LOGS (SQLite + Structured Audit Logs)           │
│  users • books • transactions • reservations • reviews      │
└─────────────────────────────────────────────────────────────┘
```

---

## Quick Start Guide

### 1. Clone the Repository
```bash
git clone [https://github.com/PrinceTech-Lab/Library-Management-System.git](https://github.com/PrinceTech-Lab/Library-Management-System.git)
cd Library-Management-System
```

### 2. Install Dependencies (One-Time Setup)
```powershell
npm run setup:backend
npm install
```

### 3. Run the Full-Stack App (Single Command)
```powershell
npm run dev
```
- **Web Application:** `http://localhost:5173`
- **API Base URL:** `http://127.0.0.1:8000`
- **Interactive Swagger API Docs:** `http://127.0.0.1:8000/docs`

### 4. Run Automated Tests
```powershell
cd backend
.\venv\Scripts\Activate.ps1
python -m pytest -v
```

---

## Demo Credentials

The database automatically seeds demo accounts and sample books on initial startup:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Librarian (Admin)** | `admin@library.com` | `admin123` |
| **Library Member** | `member@library.com` | `member123` |

---

## API Endpoints Summary

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | Register a new member account |
| `POST` | `/auth/login` | Public | Authenticate and receive a JWT token |
| `GET` | `/books` | Authenticated | List and search books by title, author, ISBN, or category |
| `GET` | `/books/export` | Authenticated | Download full catalog inventory as CSV |
| `POST` | `/books` | Admin Only | Add a new book title to inventory |
| `PUT` | `/books/{book_id}` | Admin Only | Update book details or copy count |
| `DELETE` | `/books/{book_id}` | Admin Only | Delete a book (blocked if copies are issued) |
| `GET` / `POST` | `/books/{book_id}/reviews` | Authenticated | Read or submit book ratings and reviews |
| `POST` | `/transactions/issue` | Authenticated | Issue a book copy (enforces 3-book limit & waitlist priority) |
| `POST` | `/transactions/renew/{id}` | Authenticated | Extend an active loan due date by 7 days |
| `POST` | `/transactions/return/{id}` | Authenticated | Return a book and compute overdue fines |
| `POST` | `/transactions/settle-fine/{id}` | Admin Only | Mark an overdue fine as paid |
| `GET` | `/transactions/history` | Authenticated | Retrieve loan history (`all` for Admin, `own` for Member) |
| `GET` | `/transactions/export` | Authenticated | Download lending history report as CSV |
| `GET` / `POST` | `/transactions/reservations` | Authenticated | View waitlist queue or reserve an out-of-stock book |
| `GET` | `/transactions/stats` | Authenticated | Fetch real-time dashboard KPI metrics |
| `GET` | `/users` | Admin Only | List all registered user accounts |


## Screenshots

### Admin Dashboard & Live Metrics
![LibraDesk Dashboard](docs/assets/dashboard.png)

### Book Catalog & Multi-Copy Inventory
![LibraDesk Book Catalog](docs/assets/catalog.png)

### Lending Desk & Return History
![LibraDesk Lending Desk](docs/assets/transactions.png)