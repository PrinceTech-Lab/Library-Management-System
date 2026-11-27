import { useEffect, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import axiosClient from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";

export default function IssueModal({
  isOpen,
  onClose,
  onSuccess,
  preselectedBook = null,
}) {
  const { user, isAdmin } = useAuth();
  const [books, setBooks] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedBookId, setSelectedBookId] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [loanDays, setLoanDays] = useState(14);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setLoanDays(14);

    if (preselectedBook) {
      setSelectedBookId(String(preselectedBook.id));
    } else {
      setSelectedBookId("");
    }

    if (!isAdmin && user) {
      setSelectedUserId(String(user.id));
    } else {
      setSelectedUserId("");
    }

    const fetchData = async () => {
      try {
        const booksRes = await axiosClient.get("/books", {
          params: { available_only: true },
        });
        setBooks(booksRes.data);
        if (!preselectedBook && booksRes.data.length > 0) {
          setSelectedBookId(String(booksRes.data[0].id));
        }

        if (isAdmin) {
          const usersRes = await axiosClient.get("/users");
          setUsers(usersRes.data);
          const defaultMember =
            usersRes.data.find((u) => u.role === "member") || usersRes.data[0];
          if (defaultMember) {
            setSelectedUserId(String(defaultMember.id));
          }
        }
      } catch (err) {
        setError("Failed to load available books or members.");
      }
    };

    fetchData();
  }, [isOpen, preselectedBook, isAdmin, user]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await axiosClient.post("/transactions/issue", {
        user_id: Number(selectedUserId),
        book_id: Number(selectedBookId),
        loan_days: Number(loanDays),
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not complete book issue.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">
            {isAdmin ? "Issue Book to Member" : "Borrow Book"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-sm text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Book Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Book
            </label>
            <select
              required
              disabled={Boolean(preselectedBook)}
              value={selectedBookId}
              onChange={(e) => setSelectedBookId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {preselectedBook ? (
                <option value={preselectedBook.id}>
                  {preselectedBook.book_code} — {preselectedBook.title}
                </option>
              ) : (
                books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.book_code} — {b.title} ({b.available_copies} left)
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Member Selector (Admin) or Current User Display (Member) */}
          {isAdmin ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Member
              </label>
              <select
                required
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.email}) — {u.role}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600">
              Borrowing as{" "}
              <span className="font-semibold text-slate-900">
                {user?.full_name}
              </span>{" "}
              ({user?.email})
            </div>
          )}

          {/* Loan Duration */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Loan Duration (Days)
            </label>
            <input
              type="number"
              required
              min={1}
              max={60}
              value={loanDays}
              onChange={(e) => setLoanDays(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <p className="text-xs text-slate-400 mt-1">
              Late returns incur ₹10/day overdue fine.
            </p>
          </div>

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !selectedBookId || !selectedUserId}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white"
            >
              {submitting ? "Processing..." : "Confirm Issue"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}