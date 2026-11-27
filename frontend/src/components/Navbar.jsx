import { useLocation, useNavigate } from "react-router-dom";
import { LogOut, ShieldCheck, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const PAGE_TITLES = {
  "/dashboard": "Library Overview",
  "/catalog": "Book Catalog & Inventory",
  "/transactions": "Lending Desk & History",
  "/members": "Registered Members",
};

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const title = PAGE_TITLES[location.pathname] || "Library Management System";

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-10">
      <h2 className="text-lg font-semibold text-slate-800">{title}</h2>

      <div className="flex items-center gap-4">
        {/* Role Badge */}
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
            isAdmin
              ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
          }`}
        >
          {isAdmin ? (
            <ShieldCheck className="w-3.5 h-3.5" />
          ) : (
            <User className="w-3.5 h-3.5" />
          )}
          {isAdmin ? "Librarian (Admin)" : "Member"}
        </span>

        {/* User Name */}
        <div className="text-right hidden sm:block">
          <p className="text-sm font-medium text-slate-800 leading-none">
            {user?.full_name}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">{user?.email}</p>
        </div>

        {/* Logout Button */}
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}