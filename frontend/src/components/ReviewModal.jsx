import { useCallback, useEffect, useState } from "react";
import { AlertCircle, MessageSquare, Send, Star, X } from "lucide-react";
import axiosClient from "../api/axiosClient";

export default function ReviewModal({ book, onClose, onReviewSubmitted }) {
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const fetchReviews = useCallback(async () => {
    if (!book) return;
    setLoading(true);
    try {
      const res = await axiosClient.get(`/books/${book.id}/reviews`);
      setReviews(res.data);
    } catch (err) {
      console.error("Failed to load reviews:", err);
    } finally {
      setLoading(false);
    }
  }, [book]);

  useEffect(() => {
    setError("");
    setComment("");
    setRating(5);
    fetchReviews();
  }, [fetchReviews]);

  if (!book) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await axiosClient.post(`/books/${book.id}/reviews`, {
        rating: Number(rating),
        comment,
      });
      setComment("");
      await fetchReviews();
      if (onReviewSubmitted) onReviewSubmitted();
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to submit review for this book."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                {book.book_code}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {book.average_rating > 0 ? book.average_rating.toFixed(1) : "New"} (
                {reviews.length} {reviews.length === 1 ? "review" : "reviews"})
              </span>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900 mt-1">
              {book.title}
            </h3>
            <p className="text-xs text-slate-500">by {book.author}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Review Submission Form */}
        <form
          onSubmit={handleSubmit}
          className="p-5 bg-slate-50 border-b border-slate-200 space-y-3"
        >
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Rate & Review This Title
            </label>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-0.5 transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-5 h-5 ${
                      star <= rating
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-300"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              required
              minLength={3}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your thoughts after reading this book..."
              className="flex-1 px-3.5 py-2 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? "Posting..." : "Post"}</span>
            </button>
          </div>
        </form>

        {/* Reviews List */}
        <div className="p-5 overflow-y-auto space-y-3 flex-1">
          {loading ? (
            <p className="text-xs text-slate-500 text-center py-6">
              Loading reader reviews...
            </p>
          ) : reviews.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <MessageSquare className="w-7 h-7 mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-medium">No reviews yet</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Be the first reader to rate this title!
              </p>
            </div>
          ) : (
            reviews.map((rev) => (
              <div
                key={rev.id}
                className="p-3.5 rounded-xl border border-slate-200/80 bg-white"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    {rev.user.full_name}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-600">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {rev.rating}.0
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(rev.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  {rev.comment}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}