import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  BookCheck,
  BookOpen,
  Clock,
  IndianRupee,
  Users,
} from "lucide-react";
import axiosClient from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [categoryBreakdown, setCategoryBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const [statsRes, txRes, booksRes] = await Promise.all([
          axiosClient.get("/transactions/stats"),
          axiosClient.get("/transactions/history"),
          axiosClient.get("/books"),
        ]);
        setStats(statsRes.data);
        setRecentTransactions(txRes.data.slice(0, 5));

        // Compute copy distribution per category for visual chart
        const counts = {};
        booksRes.data.forEach((b) => {
          counts[b.category] = (counts[b.category] || 0) + b.total_copies;
        });
        const sortedCats = Object.entries(counts)
          .map(([name, copies]) => ({ name, copies }))
          .sort((a, b) => b.copies - a.copies);
        setCategoryBreakdown(sortedCats);
      } catch (err) {
        console.error("Error loading dashboard:", err);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="text-sm text-slate-500 py-12 text-center">
        Loading library metrics...
      </div>
    );
  }

  const statCards = [
    {
      label: "Total Book Titles",
      value: stats?.total_titles ?? 0,
      sub: `${stats?.total_copies ?? 0} total copies in stock`,
      icon: BookOpen,
      iconBg: "bg-indigo-600 text-white",
      accent: "border-t-4 border-t-indigo-600",
    },
    {
      label: "Available Copies",
      value: stats?.available_copies ?? 0,
      sub: "Ready to issue immediately",
      icon: BookCheck,
      iconBg: "bg-emerald-600 text-white",
      accent: "border-t-4 border-t-emerald-500",
    },
    {
      label: "Active Loans",
      value: stats?.active_loans ?? 0,
      sub: `${stats?.overdue_loans ?? 0} currently overdue`,
      icon: Clock,
      iconBg: "bg-amber-500 text-white",
      accent: "border-t-4 border-t-amber-500",
    },
    {
      label: isAdmin ? "Registered Members" : "Fines Collected",
      value: isAdmin
        ? stats?.total_members ?? 0
        : `₹${stats?.total_fines_collected ?? 0}`,
      sub: isAdmin
        ? `₹${stats?.total_fines_collected ?? 0} total fines collected`
        : "System-wide late fee total",
      icon: isAdmin ? Users : IndianRupee,
      iconBg: "bg-sky-600 text-white",
      accent: "border-t-4 border-t-sky-500",
    },
  ];

  const totalCopies = Math.max(1, stats?.total_copies || 1);

  return (
    <div className="space-y-6">
      {/* Gradient Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-indigo-900 rounded-2xl p-6 lg:p-8 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-72 h-72 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <span className="inline-block text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-white/10 text-indigo-200 mb-3">
            {isAdmin ? "Librarian Command Center" : "Member Reading Portal"}
          </span>
          <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight">
            Welcome back, {user?.full_name}
          </h1>
          <p className="text-sm text-slate-300 mt-1.5 max-w-xl">
            {isAdmin
              ? "Monitor real-time catalog stock, manage lending operations, and track overdue returns."
              : "Search the digital catalog, borrow available titles, and track your return deadlines."}
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3">
          <Link
            to="/transactions"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>{isAdmin ? "Lending Desk" : "My Loans"}</span>
          </Link>
          <Link
            to="/catalog"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-500 hover:bg-indigo-400 text-white shadow-md transition-colors"
          >
            <span>Explore Catalog</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map(({ label, value, sub, icon: Icon, iconBg, accent }) => (
          <div
            key={label}
            className={`bg-white rounded-2xl border border-slate-200/90 ${accent} p-5 shadow-sm hover:shadow-md transition-shadow`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {label}
              </span>
              <div className={`p-2.5 rounded-xl shadow-sm ${iconBg}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-slate-900 mt-3">{value}</p>
            <p className="text-xs text-slate-500 mt-1 font-medium">{sub}</p>
          </div>
        ))}
      </div>

      {/* Overdue Alert Banner if any */}
      {stats?.overdue_loans > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <p className="text-sm text-amber-900">
              There {stats.overdue_loans === 1 ? "is" : "are"}{" "}
              <span className="font-bold">{stats.overdue_loans}</span> overdue{" "}
              {stats.overdue_loans === 1 ? "book" : "books"} awaiting return.
            </p>
          </div>
          <Link
            to="/transactions"
            className="text-xs font-bold text-amber-800 hover:underline"
          >
            Resolve Now →
          </Link>
        </div>
      )}

      {/* Two-Column Lower Section: Recent Transactions + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Lending Activity Table (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-base">
              Recent Lending Activity
            </h3>
            <Link
              to="/transactions"
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              View All →
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No books have been issued yet. Visit the{" "}
              <Link to="/catalog" className="text-indigo-600 font-bold">
                Book Catalog
              </Link>{" "}
              to issue your first book!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3">Book</th>
                    <th className="px-6 py-3">Member</th>
                    <th className="px-6 py-3">Due Date</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/80">
                      <td className="px-6 py-3.5 font-semibold text-slate-900">
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 mr-2">
                          {tx.book.book_code}
                        </span>
                        {tx.book.title}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">
                        {tx.user.full_name}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">
                        {new Date(tx.due_date).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            tx.status === "returned"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {tx.status === "returned" ? "Returned" : "Issued"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Inventory by Category Chart (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900 text-base">
                Inventory by Category
              </h3>
              <BarChart3 className="w-4 h-4 text-indigo-600" />
            </div>

            <div className="space-y-4">
              {categoryBreakdown.map((cat) => {
                const pct = Math.round((cat.copies / totalCopies) * 100);
                return (
                  <div key={cat.name}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-700 truncate pr-2">
                        {cat.name}
                      </span>
                      <span className="font-mono font-semibold text-slate-500">
                        {cat.copies} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Stock Utilization</span>
            <span className="font-bold text-slate-800">
              {Math.round(
                ((stats?.available_copies || 0) / totalCopies) * 100
              )}
              % Available
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}