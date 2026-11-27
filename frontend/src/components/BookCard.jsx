import {
  BookmarkPlus,
  BookOpen,
  Edit3,
  Send,
  Star,
  Trash2,
} from "lucide-react";

const CATEGORY_THEMES = {
  "Software Engineering": "from-indigo-600 via-blue-600 to-indigo-800",
  "Computer Science": "from-violet-600 via-purple-600 to-indigo-800",
  "Database Systems": "from-rose-600 via-pink-600 to-rose-800",
  "Self-Development": "from-emerald-600 via-teal-600 to-emerald-800",
  Productivity: "from-amber-500 via-orange-600 to-amber-800",
};

const FALLBACK_THEMES = [
  "from-sky-600 via-cyan-600 to-blue-800",
  "from-fuchsia-600 via-purple-600 to-slate-800",
  "from-teal-600 via-emerald-600 to-slate-800",
];

function getCoverGradient(category, id) {
  if (CATEGORY_THEMES[category]) return CATEGORY_THEMES[category];
  return FALLBACK_THEMES[id % FALLBACK_THEMES.length];
}

export default function BookCard({
  book,
  isAdmin,
  onEdit,
  onDelete,
  onIssue,
  onReserve,
  onOpenReviews,
}) {
  const isAvailable = book.available_copies > 0;
  const stockPercent = Math.round(
    (book.available_copies / Math.max(1, book.total_copies)) * 100
  );
  const coverGradient = getCoverGradient(book.category, book.id);

  return (
    <div className="group bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between overflow-hidden">
      <div>
        {/* Illustrated Gradient Book Cover Header */}
        <div
          className={`bg-gradient-to-br ${coverGradient} p-5 text-white relative overflow-hidden`}
        >
          <div className="absolute left-0 top-0 bottom-0 w-2.5 bg-black/20" />
          <div className="absolute -right-8 -bottom-8 w-28 h-28 rounded-full bg-white/10 pointer-events-none" />

          <div className="flex items-center justify-between gap-2 pl-2">
            <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-md bg-black/25 backdrop-blur-sm text-white/95">
              {book.book_code}
            </span>

            {/* Clickable Rating Pill */}
            <button
              type="button"
              onClick={() => onOpenReviews(book)}
              title="View or write reviews"
              className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-black/25 hover:bg-black/40 backdrop-blur-sm text-amber-300 transition-colors"
            >
              <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
              <span>
                {book.average_rating > 0 ? book.average_rating.toFixed(1) : "Rate"}
              </span>
              {book.review_count > 0 && (
                <span className="text-white/80">({book.review_count})</span>
              )}
            </button>
          </div>

          <h3 className="text-lg font-extrabold tracking-tight mt-3.5 pl-2 line-clamp-2 leading-snug">
            {book.title}
          </h3>
          <div className="flex items-center justify-between gap-2 pl-2 mt-1">
            <p className="text-xs text-white/85 font-medium truncate">
              by {book.author}
            </p>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/15 text-white shrink-0">
              {book.category}
            </span>
          </div>
        </div>

        {/* Metadata Body */}
        <div className="px-5 pt-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>ISBN: {book.isbn}</span>
            {book.pending_reservations_count > 0 && (
              <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                {book.pending_reservations_count} in waitlist
              </span>
            )}
          </div>

          {/* Visual Stock Progress Bar */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span
                className={`font-bold ${
                  isAvailable ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {isAvailable ? "In Stock" : "Out of Stock"}
              </span>
              <span className="font-semibold text-slate-600">
                {book.available_copies} / {book.total_copies} copies
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isAvailable ? "bg-emerald-500" : "bg-rose-400"
                }`}
                style={{ width: `${stockPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action Controls */}
      <div className="p-5 pt-4 mt-4 border-t border-slate-100 flex items-center gap-2">
        {isAvailable ? (
          <button
            type="button"
            onClick={() => onIssue(book)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors"
          >
            {isAdmin ? (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Issue Book</span>
              </>
            ) : (
              <>
                <BookOpen className="w-3.5 h-3.5" />
                <span>Borrow Copy</span>
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onReserve(book)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-colors"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Reserve Copy</span>
          </button>
        )}

        {isAdmin && (
          <>
            <button
              type="button"
              onClick={() => onEdit(book)}
              title="Edit Book"
              className="p-2.5 rounded-xl text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition-colors"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(book)}
              title="Delete Book"
              className="p-2.5 rounded-xl text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}