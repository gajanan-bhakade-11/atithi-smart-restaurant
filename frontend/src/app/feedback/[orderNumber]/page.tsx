'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Star, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest } from '@/lib/api';

interface EligibilityData {
  orderNumber: string;
  tableNumber: string;
  customerName: string;
  status: string;
  eligible: boolean;
  alreadySubmitted: boolean;
}

const CATEGORIES: Array<{
  key: 'foodQuality' | 'taste' | 'service' | 'cleanliness' | 'overall';
  label: string;
}> = [
  { key: 'foodQuality', label: 'Food Quality' },
  { key: 'taste', label: 'Taste & Flavor' },
  { key: 'service', label: 'Table & Kitchen Service' },
  { key: 'cleanliness', label: 'Cleanliness & Hygiene' },
  { key: 'overall', label: 'Overall Dining Experience' },
];

function FeedbackContent() {
  const params = useParams<{ orderNumber: string }>();
  const searchParams = useSearchParams();
  const orderNumber = (params.orderNumber || '').toUpperCase();
  const token = searchParams.get('t') || '';

  const [eligibility, setEligibility] = useState<EligibilityData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [ratings, setRatings] = useState({
    foodQuality: 5,
    taste: 5,
    service: 5,
    cleanliness: 5,
    overall: 5,
  });
  const [comment, setComment] = useState('');

  useEffect(() => {
    apiRequest<EligibilityData>(
      `/reviews/eligibility/${encodeURIComponent(orderNumber)}?t=${encodeURIComponent(token)}`
    )
      .then(setEligibility)
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to verify feedback link');
      });
  }, [orderNumber, token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          orderNumber,
          trackingToken: token,
          ratings,
          comment: comment.trim(),
        }),
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save review');
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted || eligibility?.alreadySubmitted) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-emerald-200 bg-cream-50 p-10 shadow-sm">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-700" />
          <h1 className="mt-4 font-display text-3xl font-bold text-burgundy-950">
            Thank You for Your Honest Feedback
          </h1>
          <p className="mt-2 text-sm text-ink-700">
            Your review for Order #{orderNumber} has been saved to our guest feedback ledger.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-full bg-burgundy-800 px-6 py-3 text-xs font-bold text-cream-50"
          >
            Return to Atithi Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="rounded-3xl border border-burgundy-800/15 bg-cream-50 p-8 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-burgundy-700">
          Guest Experience · Order #{orderNumber}
        </p>
        <h1 className="mt-1 font-display text-4xl font-bold text-burgundy-950">
          Share Your Dining Feedback
        </h1>
        <p className="mt-2 text-sm text-ink-500">
          We welcome honest positive and constructive feedback alike — every rating helps Atithi serve Latur better.
        </p>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {eligibility && !eligibility.eligible ? (
          <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
            Feedback becomes available once your order status reaches <strong>SERVED</strong>. Current status: <strong>{eligibility.status}</strong>.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {CATEGORIES.map((cat) => (
              <div
                key={cat.key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-burgundy-800/10 bg-white px-4 py-3"
              >
                <span className="text-sm font-semibold text-ink-900">{cat.label}</span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatings((prev) => ({ ...prev, [cat.key]: star }))}
                      className="p-0.5 transition hover:scale-110"
                      aria-label={`${cat.label} ${star} stars`}
                    >
                      <Star
                        className={`h-6 w-6 ${
                          star <= ratings[cat.key]
                            ? 'fill-gold-500 text-gold-500'
                            : 'text-cream-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            ))}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-burgundy-900 mb-1.5">
                Your Comments *
              </label>
              <textarea
                required
                minLength={3}
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Tell us what you enjoyed or what we can improve..."
                className="w-full rounded-2xl border border-burgundy-800/15 bg-white p-4 text-sm focus:border-burgundy-700 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !eligibility}
              className="w-full rounded-full bg-burgundy-800 py-3.5 text-sm font-bold text-cream-50 hover:bg-burgundy-900 disabled:opacity-50"
            >
              {submitting ? 'Submitting Review...' : 'Submit Honest Feedback'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function FeedbackPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm">Loading Feedback Form...</div>}>
      <FeedbackContent />
    </Suspense>
  );
}
