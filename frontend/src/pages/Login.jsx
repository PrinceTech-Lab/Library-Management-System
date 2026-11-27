import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  KeyRound,
  Library,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isRegisterMode) {
        await register(fullName, email, password, "member");
      } else {
        await login(email, password);
      }
      navigate("/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to connect to server. Ensure FastAPI is running."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleInstantDemo = async (role) => {
    setIsRegisterMode(false);
    setError("");
    setLoading(true);
    const demoEmail = role === "admin" ? "admin@library.com" : "member@library.com";
    const demoPass = role === "admin" ? "admin123" : "member123";
    setEmail(demoEmail);
    setPassword(demoPass);

    try {
      await login(demoEmail, demoPass);
      navigate("/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to connect to server. Ensure FastAPI is running."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-5xl bg-white rounded-3xl shadow-2xl shadow-slate-200/80 border border-slate-200/80 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Showcase Panel */}
        <div className="lg:col-span-6 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-8 lg:p-12 flex flex-col justify-between relative overflow-hidden">
          {/* Decorative Glow Circles */}
          <div className="absolute -top-24 -right-24 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-3">
              <div className="p-2.5 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-600/30">
                <Library className="w-6 h-6 text-white" />
              </div>
              <div>
                <span className="text-xl font-extrabold tracking-tight">
                  LibraDesk
                </span>
                <span className="ml-2 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/20">
                  v1.0 Pro
                </span>
              </div>
            </div>

            <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight mt-8 leading-tight">
              Modern Library & Inventory Intelligence.
            </h1>
            <p className="text-slate-300 text-sm lg:text-base mt-4 leading-relaxed">
              Manage multi-copy catalogs, track member loans in real time, and
              automate overdue fine calculations from a unified workspace.
            </p>

            <div className="mt-8 space-y-3.5">
              {[
                {
                  icon: ShieldCheck,
                  text: "Role-Based Access for Librarians & Members",
                },
                {
                  icon: BookOpen,
                  text: "Live Multi-Copy Stock & Instant ISBN Search",
                },
                {
                  icon: CheckCircle2,
                  text: "Automated Due-Date & Overdue Fine Engine",
                },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-center gap-3 text-sm text-slate-200">
                  <div className="p-1.5 rounded-lg bg-white/10 text-indigo-300">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 pt-8 mt-8 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
            <span>FastAPI • SQLAlchemy • React</span>
            <span>Portfolio Showcase Edition</span>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-6 p-8 lg:p-12 flex flex-col justify-center">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              {isRegisterMode ? "Create Member Account" : "Sign in to Portal"}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {isRegisterMode
                ? "Register a new student or member account in seconds."
                : "Enter your credentials or launch a one-click demo session."}
            </p>
          </div>

          {/* Instant One-Click Demo Launchers */}
          {!isRegisterMode && (
            <div className="mt-6 p-4 bg-gradient-to-r from-indigo-50/80 to-slate-50 rounded-2xl border border-indigo-100">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900 mb-2.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>Instant Portfolio Demo (1-Click Login):</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleInstantDemo("admin")}
                  className="px-3 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-sm transition-all"
                >
                  Login as Admin
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleInstantDemo("member")}
                  className="px-3 py-2 text-xs font-semibold bg-white hover:bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200 transition-all"
                >
                  Login as Member
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-sm text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {isRegisterMode && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Prince Kumar"
                    className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@library.com"
                  className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-semibold rounded-xl text-sm transition-all shadow-md"
            >
              {loading
                ? "Authenticating..."
                : isRegisterMode
                ? "Create Member Account"
                : "Sign In with Email"}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-600">
            {isRegisterMode ? (
              <>
                Already registered?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisterMode(false);
                    setError("");
                  }}
                  className="font-bold text-indigo-600 hover:underline"
                >
                  Sign In
                </button>
              </>
            ) : (
              <>
                New library member?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisterMode(true);
                    setError("");
                  }}
                  className="font-bold text-indigo-600 hover:underline"
                >
                  Create an Account
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}