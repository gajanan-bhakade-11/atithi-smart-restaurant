'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal, Sparkles, Leaf, QrCode, ShoppingBag } from 'lucide-react';
import type { CategoryDTO, FoodItemDTO } from '@atithi/shared';
import { apiRequest } from '@/lib/api';
import { useCart } from '@/context/CartContext';
import { DishCard } from '@/components/DishCard';
import { DishDetailModal } from '@/components/DishDetailModal';
import { formatInr } from '@/lib/format';

function DigitalMenuContent() {
  const searchParams = useSearchParams();
  const initialCat = searchParams.get('category') || 'all';

  const { addToCart, setDrawerOpen, tableSession, itemCount, cart } = useCart();

  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [dishes, setDishes] = useState<FoodItemDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState(initialCat);
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [popularOnly, setPopularOnly] = useState(false);
  const [recommendedOnly, setRecommendedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [selectedDish, setSelectedDish] = useState<FoodItemDTO | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<CategoryDTO[]>('/categories')
      .then(setCategories)
      .catch(() => null);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams();
    params.set('limit', '100');
    if (activeCategory !== 'all') params.set('category', activeCategory);
    if (search.trim()) params.set('q', search.trim());
    if (vegOnly) params.set('isVeg', 'true');
    if (popularOnly) params.set('popular', 'true');
    if (recommendedOnly) params.set('recommended', 'true');
    if (sortBy !== 'featured') params.set('sort', sortBy);

    apiRequest<{ items: FoodItemDTO[] }>(`/menu?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((res) => setDishes(res.items))
      .catch(() => null)
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [activeCategory, search, vegOnly, popularOnly, recommendedOnly, sortBy]);

  async function handleQuickAdd(dish: FoodItemDTO) {
    await addToCart({ foodItemId: dish._id, quantity: 1 });
    setToast(`${dish.name} added to your table order`);
    setTimeout(() => setToast(null), 2500);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-burgundy-800/10 pb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-burgundy-700">
            Atithi Kitchen · Latur
          </p>
          <h1 className="mt-1 font-display text-4xl font-bold text-burgundy-950 sm:text-5xl">
            Digital Food Menu
          </h1>
          <p className="mt-1.5 text-sm text-ink-500">
            Browse freshly prepared dishes, customize spice or add-ons, and manage your cart live.
          </p>
        </div>

        {tableSession ? (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-gold-500/40 bg-burgundy-900 px-4 py-2.5 text-xs font-semibold text-gold-400">
            <QrCode className="h-4 w-4" />
            <span>
              Ordering for {tableSession.displayName || tableSession.tableNumber} (Verified)
            </span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-burgundy-800/15 bg-cream-50 px-4 py-2.5 text-xs text-ink-700">
            <QrCode className="h-4 w-4 text-burgundy-800" />
            <span>Scan your table QR code to link your dining table automatically.</span>
          </div>
        )}
      </div>

      {/* Search & Filter Controls */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-ink-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search paneer, dosa, biryani, naan..."
            className="w-full rounded-full border border-burgundy-800/15 bg-cream-50 py-2.5 pl-10 pr-4 text-sm focus:border-burgundy-700 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
              vegOnly
                ? 'border-emerald-700 bg-emerald-800 text-white'
                : 'border-burgundy-800/15 bg-cream-50 text-ink-700 hover:border-burgundy-800/35'
            }`}
          >
            <Leaf className="h-3.5 w-3.5" /> Veg Only
          </button>

          <button
            type="button"
            onClick={() => setPopularOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
              popularOnly
                ? 'border-burgundy-800 bg-burgundy-800 text-cream-50'
                : 'border-burgundy-800/15 bg-cream-50 text-ink-700 hover:border-burgundy-800/35'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" /> Popular
          </button>

          <button
            type="button"
            onClick={() => setRecommendedOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
              recommendedOnly
                ? 'border-burgundy-800 bg-burgundy-800 text-cream-50'
                : 'border-burgundy-800/15 bg-cream-50 text-ink-700 hover:border-burgundy-800/35'
            }`}
          >
            Chef Recommended
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-burgundy-800/15 bg-cream-50 px-3 py-1.5 text-xs">
            <SlidersHorizontal className="h-3.5 w-3.5 text-burgundy-800" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="bg-transparent font-semibold text-ink-900 focus:outline-none"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Category Pills */}
      <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
            activeCategory === 'all'
              ? 'bg-burgundy-900 text-gold-400 shadow-sm'
              : 'border border-burgundy-800/15 bg-cream-50 text-ink-700 hover:bg-cream-200'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat._id}
            type="button"
            onClick={() => setActiveCategory(cat.slug)}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
              activeCategory === cat.slug
                ? 'bg-burgundy-900 text-gold-400 shadow-sm'
                : 'border border-burgundy-800/15 bg-cream-50 text-ink-700 hover:bg-cream-200'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Dishes Grid */}
      {loading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-80 animate-pulse rounded-2xl border border-burgundy-800/10 bg-cream-200/70"
            />
          ))}
        </div>
      ) : dishes.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-burgundy-800/15 bg-cream-50 p-12 text-center">
          <h3 className="font-display text-2xl font-bold text-burgundy-950">
            No matching dishes found
          </h3>
          <p className="mt-2 text-sm text-ink-500">
            Try clearing one of the filters or searching a different ingredient.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('all');
              setSearch('');
              setVegOnly(false);
              setPopularOnly(false);
              setRecommendedOnly(false);
            }}
            className="mt-4 rounded-full bg-burgundy-800 px-5 py-2 text-xs font-semibold text-cream-50"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {dishes.map((dish) => (
            <DishCard
              key={dish._id}
              dish={dish}
              onQuickAdd={handleQuickAdd}
              onCustomize={setSelectedDish}
            />
          ))}
        </div>
      )}

      {/* Floating bottom cart bar on mobile when items > 0 */}
      {itemCount > 0 && cart && (
        <div className="fixed bottom-5 left-4 right-4 z-30 mx-auto max-w-md sm:left-6 sm:right-auto">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex w-full items-center justify-between gap-4 rounded-full bg-burgundy-900 px-5 py-3 text-cream-50 shadow-xl ring-1 ring-gold-500/40 hover:bg-burgundy-800"
          >
            <div className="flex items-center gap-2.5 text-xs font-semibold">
              <ShoppingBag className="h-4 w-4 text-gold-400" />
              <span>
                {itemCount} {itemCount === 1 ? 'item' : 'items'} in Cart
              </span>
            </div>
            <span className="text-sm font-bold text-gold-400">
              {formatInr(cart.grandTotalInr)} →
            </span>
          </button>
        </div>
      )}

      {toast && (
        <div className="fixed top-20 right-5 z-50 rounded-xl bg-burgundy-900 px-4 py-2.5 text-xs font-semibold text-cream-50 shadow-lg ring-1 ring-gold-500/40">
          {toast}
        </div>
      )}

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

export default function MenuPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading Atithi Menu...</div>}>
      <DigitalMenuContent />
    </Suspense>
  );
}
