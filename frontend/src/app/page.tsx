'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  QrCode,
  Sparkles,
  CheckCircle2,
  MapPin,
  Clock,
  Phone,
  Star,
  Copy,
  Check,
  Calendar,
} from 'lucide-react';
import type { CategoryDTO, FoodItemDTO, RestaurantConfigDTO } from '@atithi/shared';
import { apiRequest, resolveImageUrl } from '@/lib/api';
import { useCart } from '@/context/CartContext';
import { DishCard } from '@/components/DishCard';
import { DishDetailModal } from '@/components/DishDetailModal';

interface CouponItem {
  _id: string;
  code: string;
  title: string;
  description?: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minOrderAmountInr: number;
  isSampleData?: boolean;
}

interface PublicReviewItem {
  _id: string;
  customerName: string;
  tableNumber: string;
  ratings: { overall: number; foodQuality: number; taste: number; service: number; cleanliness: number };
  comment: string;
  adminReply?: string;
  createdAt: string;
}

export default function HomePage() {
  const { addToCart, setDrawerOpen } = useCart();

  const [restaurant, setRestaurant] = useState<RestaurantConfigDTO | null>(null);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [featuredDishes, setFeaturedDishes] = useState<FoodItemDTO[]>([]);
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [reviews, setReviews] = useState<PublicReviewItem[]>([]);
  const [selectedDish, setSelectedDish] = useState<FoodItemDTO | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [banquetForm, setBanquetForm] = useState({
    customerName: '',
    phone: '',
    email: '',
    eventType: 'Family Dinner Reservation',
    preferredDate: '',
    guestCount: 4,
    notes: '',
  });
  const [banquetStatus, setBanquetStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null
  );
  const [banquetSaving, setBanquetSaving] = useState(false);

  useEffect(() => {
    Promise.allSettled([
      apiRequest<RestaurantConfigDTO>('/restaurant'),
      apiRequest<CategoryDTO[]>('/categories'),
      apiRequest<{ items: FoodItemDTO[] }>('/menu?popular=true&limit=6'),
      apiRequest<CouponItem[]>('/coupons/active'),
      apiRequest<{ reviews: PublicReviewItem[] }>('/reviews/public?limit=6'),
    ]).then(([restRes, catRes, menuRes, coupRes, revRes]) => {
      if (restRes.status === 'fulfilled') setRestaurant(restRes.value);
      if (catRes.status === 'fulfilled') setCategories(catRes.value);
      if (menuRes.status === 'fulfilled') setFeaturedDishes(menuRes.value.items);
      if (coupRes.status === 'fulfilled') setCoupons(coupRes.value);
      if (revRes.status === 'fulfilled') setReviews(revRes.value.reviews);
    });
  }, []);

  async function handleQuickAdd(dish: FoodItemDTO) {
    await addToCart({ foodItemId: dish._id, quantity: 1 });
    setDrawerOpen(true);
  }

  function handleCopyCode(code: string) {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  }

  async function handleBanquetSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBanquetSaving(true);
    setBanquetStatus(null);
    try {
      await apiRequest('/banquet', {
        method: 'POST',
        body: JSON.stringify({
          ...banquetForm,
          guestCount: Number(banquetForm.guestCount),
        }),
      });
      setBanquetStatus({
        type: 'ok',
        msg: 'Your reservation / banquet enquiry has been recorded. Our team will reach out shortly.',
      });
      setBanquetForm({
        customerName: '',
        phone: '',
        email: '',
        eventType: 'Family Dinner Reservation',
        preferredDate: '',
        guestCount: 4,
        notes: '',
      });
    } catch (err) {
      setBanquetStatus({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to submit enquiry right now.',
      });
    } finally {
      setBanquetSaving(false);
    }
  }

  return (
    <div className="bg-cream-100">
      {/* 1. PREMIUM HERO SECTION */}
      <section className="relative overflow-hidden bg-burgundy-950 text-cream-50">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-gold-500/40 bg-burgundy-900 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">
              <Sparkles className="h-3.5 w-3.5" />
              Latur, Maharashtra · Smart Hospitality
            </div>

            <h1 className="font-display text-5xl font-bold leading-[1.06] tracking-tight text-cream-50 sm:text-6xl">
              {restaurant?.name || 'Atithi Restaurant'}
              <span className="mt-2 block text-3xl font-medium italic text-gold-400 sm:text-4xl">
                {restaurant?.tagline || 'Warm Indian Hospitality & QR-Smart Dining'}
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-cream-200/85">
              {restaurant?.aboutSummary ||
                'Scan your table QR code to explore freshly prepared dishes, customize spice and portion preferences, pay effortlessly, and follow live kitchen updates.'}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/menu"
                className="inline-flex items-center gap-2 rounded-full bg-gold-500 px-7 py-3.5 text-sm font-bold text-burgundy-950 shadow-md transition hover:bg-gold-400"
              >
                Explore Menu <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/menu?mode=order"
                className="inline-flex items-center gap-2 rounded-full border border-gold-500/50 bg-burgundy-900 px-7 py-3.5 text-sm font-semibold text-cream-50 transition hover:bg-burgundy-800"
              >
                <QrCode className="h-4 w-4 text-gold-400" />
                Order Now
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65 }}
            className="lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-3xl border border-gold-500/30 shadow-2xl">
              <img
                src="/images/hero-dining.jpg"
                alt="Atithi Restaurant Dining Ambience in Latur"
                className="aspect-[4/3] w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-burgundy-950 via-burgundy-950/60 to-transparent p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">
                  Table-Side Digital Service
                </p>
                <p className="mt-1 text-sm text-cream-100">
                  Scan Table QR → Customize Dish → Pay Online or At Counter → Live Kitchen Tracking
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. RESTAURANT INTRODUCTION */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 rounded-3xl border border-burgundy-800/10 bg-cream-50 p-8 shadow-sm lg:grid-cols-12 lg:p-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-burgundy-700">
              Our Philosophy
            </p>
            <h2 className="mt-2 font-display text-4xl font-bold text-burgundy-950">
              Atithi Devo Bhava, Reimagined for Modern Dining
            </h2>
          </div>
          <div className="lg:col-span-7 space-y-4 text-sm leading-relaxed text-ink-700">
            <p>
              {restaurant?.aboutSummary ||
                'Atithi Restaurant brings attentive Latur hospitality together with a modern digital kitchen experience. Every table is equipped with a unique verified QR experience so guests can browse live availability without waiting.'}
            </p>
            <p>
              Whether you are visiting for a family thali, crisp South Indian breakfast, charcoal tandoor starters, or an evening celebration, every order flows directly to our Kitchen Display System with transparent INR pricing.
            </p>
          </div>
        </div>
      </section>

      {/* 3. FEATURED DISHES */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-burgundy-700">
              Kitchen Highlights
            </p>
            <h2 className="mt-1 font-display text-4xl font-bold text-burgundy-950">
              Featured Dishes
            </h2>
          </div>
          <Link
            href="/menu"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-burgundy-800 hover:text-burgundy-950"
          >
            View Complete Menu <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featuredDishes.map((dish) => (
            <DishCard
              key={dish._id}
              dish={dish}
              onQuickAdd={handleQuickAdd}
              onCustomize={setSelectedDish}
            />
          ))}
        </div>
      </section>

      {/* 4. FOOD CATEGORIES */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-burgundy-700">
            Curated Culinary Sections
          </p>
          <h2 className="mt-1 font-display text-4xl font-bold text-burgundy-950">
            Explore by Category
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {categories.map((cat) => (
            <Link
              key={cat._id}
              href={`/menu?category=${cat.slug}`}
              className="group overflow-hidden rounded-2xl border border-burgundy-800/10 bg-cream-50 p-3 text-center transition hover:-translate-y-0.5 hover:border-gold-500/60 hover:shadow-md"
            >
              <div className="aspect-square w-full overflow-hidden rounded-xl bg-cream-200">
                <img
                  src={resolveImageUrl(cat.imageUrl)}
                  alt={cat.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <h3 className="mt-3 font-display text-lg font-bold text-burgundy-950">
                {cat.name}
              </h3>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. SPECIAL OFFERS */}
      <section id="offers" className="bg-burgundy-900 py-16 text-cream-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-gold-400">
                Dine-In Privileges
              </p>
              <h2 className="mt-1 font-display text-4xl font-bold text-cream-50">
                Active Offers & Coupons
              </h2>
            </div>
            <p className="text-xs text-cream-200/75">
              Apply codes in your cart — verified automatically on the server.
            </p>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {coupons.length === 0 ? (
              <div className="rounded-2xl border border-gold-500/25 bg-burgundy-950/60 p-6 text-sm text-cream-200">
                No promotional coupons are active right now. Check back soon or ask Atithi AI!
              </div>
            ) : (
              coupons.map((c) => (
                <div
                  key={c._id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-gold-500/35 bg-burgundy-950/75 p-6 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-gold-500 px-2.5 py-0.5 text-xs font-extrabold tracking-wider text-burgundy-950">
                        {c.code}
                      </span>
                      {c.isSampleData && (
                        <span className="text-[10px] uppercase tracking-wider text-cream-200/60">
                          Sample Offer
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 font-display text-2xl font-bold text-cream-50">
                      {c.title}
                    </h3>
                    <p className="mt-1 text-xs text-cream-200/80">
                      {c.description} {c.minOrderAmountInr > 0 && `(Min order ₹${c.minOrderAmountInr})`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(c.code)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gold-400/50 px-4 py-2 text-xs font-semibold text-gold-400 hover:bg-gold-500 hover:text-burgundy-950 transition"
                  >
                    {copiedCode === c.code ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy Code
                      </>
                    )}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 6. WHY CHOOSE ATITHI */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-burgundy-700">
            The Atithi Standard
          </p>
          <h2 className="mt-1 font-display text-4xl font-bold text-burgundy-950">
            Why Choose Atithi
          </h2>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {(restaurant?.whyChoosePoints || []).map((pt, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-burgundy-800/10 bg-cream-50 p-6 shadow-xs"
            >
              <CheckCircle2 className="h-6 w-6 text-gold-600" />
              <h3 className="mt-4 font-display text-xl font-bold text-burgundy-950">
                {pt.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink-500">{pt.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. VERIFIED CUSTOMER REVIEWS */}
      <section className="bg-cream-200/70 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-burgundy-700">
              Verified Guest Feedback
            </p>
            <h2 className="mt-1 font-display text-4xl font-bold text-burgundy-950">
              What Our Guests Say
            </h2>
          </div>

          {reviews.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-burgundy-800/15 bg-cream-50 p-8 text-sm text-ink-700">
              Only authentic, post-meal reviews submitted by verified dine-in guests and moderated by the restaurant appear here. Once orders are served and guests share their feedback, approved reviews will be showcased automatically.
            </div>
          ) : (
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {reviews.map((rev) => (
                <div
                  key={rev._id}
                  className="flex flex-col justify-between rounded-2xl border border-burgundy-800/10 bg-cream-50 p-6 shadow-xs"
                >
                  <div>
                    <div className="flex items-center gap-1 text-gold-500">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-4 w-4 ${
                            i < rev.ratings.overall ? 'fill-gold-500 text-gold-500' : 'text-cream-300'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-ink-700">“{rev.comment}”</p>
                    {rev.adminReply && (
                      <div className="mt-3 rounded-lg border-l-2 border-gold-500 bg-cream-100 p-2.5 text-xs text-ink-700">
                        <strong className="text-burgundy-900">Atithi Response:</strong>{' '}
                        {rev.adminReply}
                      </div>
                    )}
                  </div>
                  <div className="mt-4 border-t border-burgundy-800/10 pt-3 text-xs font-semibold text-burgundy-900">
                    {rev.customerName} · Table {rev.tableNumber}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 8. RESTAURANT GALLERY */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-burgundy-700">
            Visual Impressions
          </p>
          <h2 className="mt-1 font-display text-4xl font-bold text-burgundy-950">
            Inside Atithi
          </h2>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(restaurant?.galleryImages || []).map((img, i) => (
            <div
              key={i}
              className="group relative overflow-hidden rounded-2xl border border-burgundy-800/10 bg-cream-200"
            >
              <img
                src={resolveImageUrl(img.url)}
                alt={img.caption}
                className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="bg-cream-50 px-3.5 py-2.5 text-xs font-semibold text-burgundy-950">
                {img.caption}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 9. LOCATION, HOURS & BANQUET / TABLE RESERVATION */}
      <section id="banquet" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="grid gap-8 rounded-3xl border border-burgundy-800/15 bg-cream-50 p-6 shadow-sm lg:grid-cols-12 lg:p-10">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-burgundy-700">
              Visit or Book
            </p>
            <h2 className="font-display text-4xl font-bold text-burgundy-950">
              Location & Opening Hours
            </h2>
            <div className="space-y-3 text-sm text-ink-700">
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 shrink-0 text-burgundy-800 mt-0.5" />
                <span>{restaurant?.address || 'Latur, Maharashtra (Configurable in Admin)'}</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="h-5 w-5 shrink-0 text-burgundy-800" />
                <span>{restaurant?.phone || 'Configure Phone in Admin Settings'}</span>
              </div>
              {restaurant?.openingHours?.map((h, i) => (
                <div key={i} className="flex items-start gap-3">
                  <Clock className="h-5 w-5 shrink-0 text-burgundy-800 mt-0.5" />
                  <span>
                    <strong>{h.day}:</strong> {h.isOpen ? h.hours : 'Closed'}
                  </span>
                </div>
              ))}
            </div>
            {restaurant && !restaurant.isContactConfigured && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                Business contact & opening hours shown above are configurable placeholders. Update them in the Admin Settings tab once live store hours are finalized.
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleBanquetSubmit}
              className="rounded-2xl border border-burgundy-800/10 bg-cream-100 p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-burgundy-800" />
                <h3 className="font-display text-2xl font-bold text-burgundy-950">
                  Table Reservation & Banquet Enquiry
                </h3>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  type="text"
                  placeholder="Your Full Name"
                  value={banquetForm.customerName}
                  onChange={(e) =>
                    setBanquetForm({ ...banquetForm, customerName: e.target.value })
                  }
                  className="rounded-xl border border-burgundy-800/15 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-700 focus:outline-none"
                />
                <input
                  required
                  type="tel"
                  placeholder="Mobile Number"
                  value={banquetForm.phone}
                  onChange={(e) => setBanquetForm({ ...banquetForm, phone: e.target.value })}
                  className="rounded-xl border border-burgundy-800/15 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-700 focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Occasion (e.g., Family Dinner, Birthday)"
                  value={banquetForm.eventType}
                  onChange={(e) =>
                    setBanquetForm({ ...banquetForm, eventType: e.target.value })
                  }
                  className="rounded-xl border border-burgundy-800/15 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-700 focus:outline-none"
                />
                <input
                  required
                  type="date"
                  value={banquetForm.preferredDate}
                  onChange={(e) =>
                    setBanquetForm({ ...banquetForm, preferredDate: e.target.value })
                  }
                  className="rounded-xl border border-burgundy-800/15 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-700 focus:outline-none"
                />
                <input
                  required
                  type="number"
                  min={1}
                  max={500}
                  placeholder="Guests"
                  value={banquetForm.guestCount}
                  onChange={(e) =>
                    setBanquetForm({ ...banquetForm, guestCount: Number(e.target.value) })
                  }
                  className="rounded-xl border border-burgundy-800/15 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-700 focus:outline-none"
                />
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={banquetForm.email}
                  onChange={(e) => setBanquetForm({ ...banquetForm, email: e.target.value })}
                  className="rounded-xl border border-burgundy-800/15 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-700 focus:outline-none"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Special seating or dining requests (optional)"
                value={banquetForm.notes}
                onChange={(e) => setBanquetForm({ ...banquetForm, notes: e.target.value })}
                className="w-full rounded-xl border border-burgundy-800/15 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-700 focus:outline-none"
              />
              {banquetStatus && (
                <p
                  className={`rounded-lg px-3 py-2 text-xs font-medium ${
                    banquetStatus.type === 'ok'
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-rose-50 text-rose-800'
                  }`}
                >
                  {banquetStatus.msg}
                </p>
              )}
              <button
                type="submit"
                disabled={banquetSaving}
                className="rounded-full bg-burgundy-800 px-6 py-3 text-sm font-semibold text-cream-50 hover:bg-burgundy-900 disabled:opacity-50"
              >
                {banquetSaving ? 'Submitting...' : 'Submit Reservation Enquiry'}
              </button>
            </form>
          </div>
        </div>
      </section>

      <DishDetailModal
        dish={selectedDish}
        onClose={() => setSelectedDish(null)}
        onConfirmAdd={async (payload) => {
          await addToCart(payload);
          setDrawerOpen(true);
        }}
      />
    </div>
  );
}
