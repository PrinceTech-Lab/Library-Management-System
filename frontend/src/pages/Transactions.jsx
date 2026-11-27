import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Download,
  IndianRupee,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import axiosClient from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";
import IssueModal from "../components/IssueModal";

export default function Transactions() {
  const { isAdmin } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [bannerMessage, setBannerMessage] = useState("");
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [txRes, resList] = await Promise.all([
        axiosClient.get("/transactions/history", {
          params: {
            status_filter: statusFilter !== "all" ? statusFilter : undefined,
          },
        }),
        axiosClient.get("/transactions/reservations"),
      ]);
      setTransactions(txRes.data);
      setReservations(resList.data);
    } catch (err) {
      console.error("Failed to fetch lending records:", err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const showToast = (msg) => {
    setBannerMessage(msg);
    setTimeout(() => setBannerMessage(""), 4000);
  };

  const handleRenewBook = async (tx) => {
    setBusyId(`renew-${tx.id}`);
    try {
      const res = await axiosClient.post(`/transactions/renew/${tx.id}`);
      const newDue = new Date(res.data.due_date).toLocaleDateString();
      showToast(
        `Renewed "${tx.book.title}" (+7 days). New due date: ${newDue}`
      );
      fetchAllData();
    } catch (err) {
      alert(err.response?.data?.detail || "Unable to renew this loan.");
    } finally {
      setBusyId(null);
    }
  };

  const handleReturnBook = async (tx) => {
    setBusyId(`return-${tx.id}`);
    try {
      const res = await axiosClient.post(`/transactions/return/${tx.id}`);
      const fine = res.data.fine_amount || 0;
      showToast(
        fine > 0
          ? `Returned "${tx.book.title}". Overdue fine recorded: ₹${fine.toFixed(2)}`
          : `Returned "${tx.book.title}" on time. No fine charged.`
      );
      fetchAllData();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to return book.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSettleFine = async (tx) => {
    setBusyId(`fine-${tx.id}`);
    try {
      await axiosClient.post(`/transactions/settle-fine/${tx.id}`);
      showToast(
        `Marked ₹${tx.fine_amount.toFixed(2)} fine as paid for ${tx.user.full_name}.`
      );
      fetchAllData();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to settle fine.");
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelReservation = async (resItem) => {
    setBusyId(`res-${resItem.id}`);
    try {
      await axiosClient.post(
        `/transactions/reservations/${resItem.id}/cancel`
      );
      showToast(`Cancelled reservation for "${resItem.book.title}".`);
      fetchAllData();
    } catch (err) {
      alert(err.response?.data?.detail || "Unable to cancel reservation.");
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await axiosClient.get("/transactions/export", {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "libradesk_transactions.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast("Lending report exported to libradesk_transactions.csv");
    } catch (err) {
      alert("Failed to export transactions CSV.");
    }
  };

  const filteredTransactions = transactions.filter((tx) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      tx.book.title.toLowerCase().includes(term) ||
      tx.book.book_code.toLowerCase().includes(term) ||
      tx.user.full_name.toLowerCase().includes(term) ||
      tx.user.email.toLowerCase().includes(term)
    );
  });

  const getLoanStatusDetails = (tx) => {
    if (tx.status === "returned") {
      return {
        label: "Returned",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        icon: CheckCircle2,
        isOverdue: false,
        fineDisplay: `₹${tx.fine_amount.toFixed(2)}`,
      };
    }

    const now = new Date();
    const due = new Date(tx.due_date);
    const isOverdue = now > due;

    if (isOverdue) {
      const overdueDays = Math.floor((now - due) / (1000 * 60 * 60 * 24));
      const estimatedFine = overdueDays * 10;
      return {
        label: "Overdue",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
        icon: AlertTriangle,
        isOverdue: true,
        fineDisplay: `₹${estimatedFine.toFixed(2)} (est.)`,
      };
    }

    return {
      label: "Issued",
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
      icon: Clock,
      isOverdue: false,
      fineDisplay: "₹0.00",
    };
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by book title, code, or member..."
            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {[
              { key: "all", label: "All" },
              { key: "issued", label: "Active Loans" },
              { key: "returned", label: "Returned" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  statusFilter === tab.key
                    ? "bg-white text-indigo-600 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setIsIssueModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{isAdmin ? "Issue Book" : "Borrow Book"}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {bannerMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm font-medium">
          {bannerMessage}
        </div>
      )}

      {/* Transactions Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading transaction records...
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-slate-600 font-medium">
              No loan records found for this filter.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Click "{isAdmin ? "Issue Book" : "Borrow Book"}" above to create a
              new loan.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3.5">Book Details</th>
                  <th className="px-6 py-3.5">Member</th>
                  <th className="px-6 py-3.5">Due Date</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Fine</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((tx) => {
                  const statusInfo = getLoanStatusDetails(tx);
                  const StatusIcon = statusInfo.icon;
                  const canRenew =
                    tx.status === "issued" &&
                    !statusInfo.isOverdue &&
                    (tx.renewal_count || 0) < 2;
                  const hasUnpaidFine =
                    tx.status === "returned" &&
                    tx.fine_amount > 0 &&
                    !tx.fine_paid;

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/80">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-900">
                          {tx.book.title}
                        </div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">
                          {tx.book.book_code} • {tx.book.author}
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="font-medium text-slate-800">
                          {tx.user.full_name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {tx.user.email}
                        </div>
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        <div>{new Date(tx.due_date).toLocaleDateString()}</div>
                        {tx.renewal_count > 0 && (
                          <span className="inline-block mt-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                            Renewed {tx.renewal_count}/2
                          </span>
                        )}
                        {tx.return_date && (
                          <div className="text-xs text-emerald-600 mt-0.5">
                            Returned:{" "}
                            {new Date(tx.return_date).toLocaleDateString()}
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${statusInfo.badgeClass}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5" />
                          {statusInfo.label}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="font-mono text-xs font-bold text-slate-800">
                          {statusInfo.fineDisplay}
                        </div>
                        {tx.status === "returned" && tx.fine_amount > 0 && (
                          <span
                            className={`inline-block mt-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              tx.fine_paid
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {tx.fine_paid ? "Paid" : "Unpaid"}
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {canRenew && (
                            <button
                              type="button"
                              disabled={busyId === `renew-${tx.id}`}
                              onClick={() => handleRenewBook(tx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Renew (+7d)</span>
                            </button>
                          )}

                          {tx.status === "issued" && (
                            <button
                              type="button"
                              disabled={busyId === `return-${tx.id}`}
                              onClick={() => handleReturnBook(tx)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>
                                {busyId === `return-${tx.id}`
                                  ? "Returning..."
                                  : "Return Book"}
                              </span>
                            </button>
                          )}

                          {isAdmin && hasUnpaidFine && (
                            <button
                              type="button"
                              disabled={busyId === `fine-${tx.id}`}
                              onClick={() => handleSettleFine(tx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white transition-colors"
                            >
                              <IndianRupee className="w-3.5 h-3.5" />
                              <span>Mark Paid</span>
                            </button>
                          )}

                          {tx.status === "returned" && !hasUnpaidFine && (
                            <span className="text-xs text-slate-400">
                              Completed
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reservation Waitlist Queue Section */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookmarkCheck className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-base">
              Reservation Waitlist Queue
            </h3>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            {reservations.filter((r) => r.status === "pending").length} Pending
          </span>
        </div>

        {reservations.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No active reservations. When a title reaches 0 available copies,
            members can join the waitlist from the Book Catalog.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Book</th>
                  <th className="px-6 py-3">Member</th>
                  <th className="px-6 py-3">Queue Position</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reservations.map((resItem) => (
                  <tr key={resItem.id} className="hover:bg-slate-50/80">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 mr-2">
                        {resItem.book.book_code}
                      </span>
                      {resItem.book.title}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">
                      {resItem.user.full_name}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs font-bold text-indigo-700">
                      {resItem.queue_position ? `#${resItem.queue_position}` : "—"}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${
                          resItem.status === "pending"
                            ? "bg-amber-50 text-amber-700"
                            : resItem.status === "fulfilled"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {resItem.status}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      {resItem.status === "pending" ? (
                        <button
                          type="button"
                          disabled={busyId === `res-${resItem.id}`}
                          onClick={() => handleCancelReservation(resItem)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Issue / Borrow Modal */}
      <IssueModal
        isOpen={isIssueModalOpen}
        onClose={() => setIsIssueModalOpen(false)}
        onSuccess={() => {
          showToast("Book issued successfully!");
          fetchAllData();
        }}
      />
    </div>
  );
}