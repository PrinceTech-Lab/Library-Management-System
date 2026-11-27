import { useCallback, useEffect, useState } from "react";
import { Download, Plus, Search } from "lucide-react";
import axiosClient from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";
import BookCard from "../components/BookCard";
import BookFormModal from "../components/BookFormModal";
import IssueModal from "../components/IssueModal";
import ReviewModal from "../components/ReviewModal";

export default function Catalog() {
  const { isAdmin } = useAuth();
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bannerMessage, setBannerMessage] = useState("");

  // Modals state
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [issuingBook, setIssuingBook] = useState(null);
  const [reviewingBook, setReviewingBook] = useState(null);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [booksRes, catsRes] = await Promise.all([
        axiosClient.get("/books", {
          params: {
            search: search || undefined,
            category: selectedCategory !== "All" ? selectedCategory : undefined,
            available_only: availableOnly,
          },
        }),
        axiosClient.get("/books/categories"),
      ]);
      setBooks(booksRes.data);
      setCategories(catsRes.data);
    } catch (err) {
      console.error("Failed to fetch catalog:", err);
    } finally {
      setLoading(false);
    }
  }, [search, selectedCategory, availableOnly]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCatalog();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchCatalog]);

  const showToast = (msg) => {
    setBannerMessage(msg);
    setTimeout(() => setBannerMessage(""), 4000);
  };

  const handleDeleteBook = async (book) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${book.title}" (${book.book_code})?`
    );
    if (!confirmed) return;

    try {
      const res = await axiosClient.delete(`/books/${book.id}`);
      showToast(res.data.message || "Book deleted successfully.");
      fetchCatalog();
    } catch (err) {
      alert(err.response?.data?.detail || "Unable to delete book.");
    }
  };

  const handleReserveBook = async (book) => {
    try {
      const res = await axiosClient.post("/transactions/reserve", {
        book_id: book.id,
      });
      showToast(
        `Added to waitlist for "${book.title}" (Queue Position #${res.data.queue_position}).`
      );
      fetchCatalog();
    } catch (err) {
      alert(err.response?.data?.detail || "Unable to reserve this book.");
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await axiosClient.get("/books/export", {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "libradesk_books.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast("Catalog exported to libradesk_books.csv");
    } catch (err) {
      alert("Failed to export catalog CSV.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, author, ISBN, or code..."
            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none px-2">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>In Stock Only</span>
          </label>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setEditingBook(null);
                setIsBookModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Book</span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {bannerMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm font-medium">
          {bannerMessage}
        </div>
      )}

      {/* Book Cards Grid */}
      {loading ? (
        <div className="text-center py-12 text-sm text-slate-500">
          Loading catalog...
        </div>
      ) : books.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <p className="text-slate-600 font-medium">
            No books matched your search criteria.
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Try clearing your search filter or add a new book to the library.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {books.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              isAdmin={isAdmin}
              onEdit={(b) => {
                setEditingBook(b);
                setIsBookModalOpen(true);
              }}
              onDelete={handleDeleteBook}
              onIssue={(b) => setIssuingBook(b)}
              onReserve={handleReserveBook}
              onOpenReviews={(b) => setReviewingBook(b)}
            />
          ))}
        </div>
      )}

      {/* Add / Edit Book Modal */}
      <BookFormModal
        isOpen={isBookModalOpen}
        onClose={() => setIsBookModalOpen(false)}
        editBook={editingBook}
        onSuccess={() => {
          showToast(
            editingBook
              ? "Book updated successfully."
              : "New book added to catalog."
          );
          fetchCatalog();
        }}
      />

      {/* Issue / Borrow Book Modal */}
      <IssueModal
        isOpen={Boolean(issuingBook)}
        onClose={() => setIssuingBook(null)}
        preselectedBook={issuingBook}
        onSuccess={() => {
          showToast("Book issued successfully!");
          fetchCatalog();
        }}
      />

      {/* Ratings & Reviews Modal */}
      <ReviewModal
        book={reviewingBook}
        onClose={() => setReviewingBook(null)}
        onReviewSubmitted={() => {
          showToast("Review published!");
          fetchCatalog();
        }}
      />
    </div>
  );
}