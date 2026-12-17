import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Star } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { PageMeta } from '../components/PageMeta';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export function ReviewsPage() {
  const { settings, reviews, user, userProfile, t } = useStudio();
  const [rating, setRating] = useState(5);
  const [serviceCategory, setServiceCategory] = useState('bridal');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const isVerifiedClient = Boolean(user && user.emailVerified);

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!isVerifiedClient || !user) return;
    setErrorMsg('');
    setSubmittedMsg('');
    const trimmed = comment.trim();
    if (trimmed.length < 5) {
      setErrorMsg('Please write at least 5 characters for your review.');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'reviews'), {
        authorName: (userProfile?.fullName || user.displayName || 'Studio Client').slice(0, 100),
        authorUid: user.uid,
        serviceCategory,
        rating,
        comment: trimmed.slice(0, 1000),
        source: 'Verified Studio Client',
        visible: false,
        createdAt: serverTimestamp(),
      });
      setComment('');
      setSubmittedMsg(
        'Thank you. Your review has been submitted and will appear once approved by the studio.',
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'reviews');
      } catch {
        setErrorMsg('Could not submit review right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageMeta
        title="Reviews"
        description="Verified Google rating (4.9 from 8 reviews as of December 2026) and client feedback for Khushi Noor Makeup Studio & Salon in Multan."
      />

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 border-b border-[#4A1F33]/15 pb-12">
          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs text-[#A8854E] font-semibold tracking-wide">
              Client Feedback
            </p>
            <h1 className="font-display text-3xl sm:text-5xl text-[#4A1F33]">
              {t('navReviews')}
            </h1>
            <p className="text-sm sm:text-base text-[#5B4A51] max-w-xl leading-relaxed">
              We publish only real client feedback and verified studio ratings—never invented quotes or inflated review counts.
            </p>
          </div>

          <div className="lg:col-span-5 bg-[#F3E7E1] p-6 sm:p-8 rounded-lg flex flex-col justify-center">
            <p className="text-xs text-[#5B4A51]">Verified Google Summary</p>
            <div className="mt-2 flex items-baseline gap-3 tabular-nums">
              <span className="font-display text-4xl sm:text-5xl text-[#4A1F33]">
                {settings.googleRating}
              </span>
              <span className="text-sm text-[#5B4A51]">
                / 5 from {settings.googleReviewCount} reviews ({settings.googleRatingPeriod})
              </span>
            </div>
            <div className="flex items-center gap-1 mt-3 text-[#A8854E]" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} className="w-4 h-4 fill-[#A8854E]" />
              ))}
            </div>
          </div>
        </div>

        {/* Approved Client Reviews from Database */}
        <div className="py-12">
          {reviews.length === 0 ? (
            <div className="py-10 text-sm text-[#5B4A51] border-b border-[#4A1F33]/10">
              Individual client testimonials added by verified clients and approved by the studio will appear here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="p-6 border border-[#4A1F33]/15 rounded-lg bg-white/60 space-y-3"
                >
                  <div className="flex items-center justify-between text-xs text-[#5B4A51]">
                    <span className="font-semibold text-[#4A1F33]">{rev.authorName}</span>
                    <span className="tabular-nums">{rev.rating} / 5</span>
                  </div>
                  <p className="text-sm sm:text-base text-[#22181C] leading-relaxed">
                    “{rev.comment}”
                  </p>
                  <p className="text-xs text-[#5B4A51]">
                    {rev.serviceCategory || 'Studio Visit'} · {rev.source || 'Google / Studio'}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Verified Client Review Form */}
        <div className="max-w-2xl pt-6">
          <h2 className="font-display text-2xl text-[#4A1F33] mb-3">
            Share Your Visit Experience
          </h2>
          {isVerifiedClient ? (
            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5B4A51] mb-1">
                    Service
                  </label>
                  <select
                    value={serviceCategory}
                    onChange={(e) => setServiceCategory(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                  >
                    <option value="bridal">Bridal Makeup</option>
                    <option value="party">Party Makeup</option>
                    <option value="hair">Hair</option>
                    <option value="spa">Spa</option>
                    <option value="manicure">Manicure</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5B4A51] mb-1">
                    Rating (1–5)
                  </label>
                  <select
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B4A51] mb-1">
                  Your Review
                </label>
                <textarea
                  rows={4}
                  required
                  maxLength={1000}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share honest feedback from your appointment..."
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                />
              </div>
              {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}
              {submittedMsg && <p className="text-xs text-emerald-800">{submittedMsg}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md disabled:opacity-50 btn-press"
              >
                {submitting ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          ) : (
            <p className="text-sm text-[#5B4A51]">
              Only signed-in clients with verified emails can post a review.{' '}
              <Link to="/login" className="text-[#4A1F33] underline underline-offset-4">
                Sign in
              </Link>{' '}
              or{' '}
              <Link to="/register" className="text-[#4A1F33] underline underline-offset-4">
                create an account
              </Link>
              .
            </p>
          )}
        </div>
      </section>
    </>
  );
}
