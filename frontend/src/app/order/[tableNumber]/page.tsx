'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  QrCode,
  ShieldAlert,
  CheckCircle2,
  Search,
  Leaf,
  ShoppingBag,
  ArrowRight,
} from 'lucide-react';
import type { CategoryDTO, FoodItemDTO } from '@atithi/shared';
import { apiRequest } from '@/lib/api';
import { useCart } from '@/context/CartContext';
import { DishCard } from '@/components/DishCard';
import { DishDetailModal } from '@/components/DishDetailModal';
import { formatInr } from '@/lib/format';

interface VerifiedTablePayload {
  verified: boolean;
  table: {
    _id: string;
    tableNumber: string;
    displayName: string;
    capacity: number;
    zone: string;
    status: string;
  };
}

function QrTableOrderContent() {
  const params = useParams<{ tableNumber: string }>();
  const searchParams = useSearchParams();
  const tableNumber = (params.tableNumber || '').toUpperCase();
  const token = searchParams.get('token') || '';

  const { setTableSession, addToCart, setDrawerOpen, itemCount, cart } = useCart();

  const [verifying, setVerifying] = useState(true);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [tableInfo, setTableInfo] = useState<VerifiedTablePayload['table'] | null>(null);

  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [dishes, setDishes] = useState<FoodItemDTO[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [selectedDish, setSelectedDish] = useState<FoodItemDTO | null>(null);

  useEffect(() => {
    setVerifying(true);
    setVerifyError(null);

    apiRequest<VerifiedTablePayload>(
      `/qr/resolve?table=${encodeURIComponent(tableNumber)}&token=${encodeURIComponent(token)}`
    )
      .then((res) => {
        setTableInfo(res.table);
        setTableSession({
          tableNumber: res.table.tableNumber,
          qrToken: token,
          displayName: res.table.displayName,
          zone: res.table.zone,
        });
      })
      .catch((err) => {
        setVerifyError(
          err instanceof Error
            ? err.message
            : 'Invalid or expired table QR code. Please scan the QR code on your dining table.'
        );
      })
      .finally(() => setVerifying(false));
  }, [tableNumber, token, setTableSession]);

  useEffect(() => {
    if (!tableInfo) return;
    apiRequest<CategoryDTO[]>('/categories').then(setCategories).catch(() => null);
  }, [tableInfo]);

  useEffect(() => {
    if (!tableInfo) return;
    const qs = new URLSearchParams({ limit: '100' });
    if (activeCategory !== 'all') qs.set('category', activeCategory);
    if (search.trim()) qs.set('q', search.trim());
    if (vegOnly) qs.set('isVeg', 'true');

    apiRequest<{ items: FoodItemDTO[] }>(`/menu?${qs.toString()}`)
      .then((res) => setDishes(res.items))
      .catch(() => null);
  }, [tableInfo, activeCategory, search, vegOnly]);

  if (verifying) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <div className="mx-auto flex h-16 w-16 animate-pulse items-center justify-center rounded-full bg-burgundy-900 text-gold-400">
          <QrCode className="h-8 w-8" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold text-burgundy-950">
          Verifying Table {tableNumber}...
        </h1>
        <p className="mt-2 text-sm text-ink-500">
          Validating your dining table QR signature with Atithi kitchen.
        </p>
      </div>
    );
  }

  if (verifyError || !tableInfo) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20">
        <div className="rounded-3xl border border-rose-300 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-700">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold text-burgundy-950">
            Table QR Verification Failed
          </h1>
          <p className="mt-2 text-sm text-ink-700">{verifyError}</p>
          <p className="mt-3 text-xs text-ink-500">
            For table security, Atithi only accepts orders from active cryptographically signed table QR codes. Please scan the standee on your table or ask our staff to refresh it.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/menu"
              className="rounded-full bg-burgundy-800 px-6 py-2.5 text-xs font-semibold text-cream-50"
            >
              Browse Public Menu
            </Link>
            <Link
              href="/"
              className="rounded-full border border-burgundy-800/20 px-6 py-2.5 text-xs font-semibold text-burgundy-900"
            >
              Back Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Verified Table Banner */}
      <div className="rounded-3xl bg-burgundy-900 p-6 text-cream-50 shadow-md sm:flex sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-gold-500/40 bg-burgundy-950 px-3 py-1 text-xs font-semibold text-gold-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            QR Verified · {tableInfo.displayName} ({tableInfo.zone})
          </div>
          <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">
            Welcome to Atithi, {tableInfo.displayName}
          </h1>
          <p className="mt-1 text-xs text-cream-200/80">
            Select your dishes below — no registration required. Your order goes straight to our kitchen.
          </p>
        </div>

        <div className="mt-4 flex items-center gap-3 sm:mt-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-gold-500 px-5 py-2.5 text-xs font-bold text-burgundy-950 hover:bg-gold-400"
          >
            <ShoppingBag className="h-4 w-4" />
            View Cart ({itemCount})
          </button>
          {itemCount > 0 && (
            <Link
              href="/checkout"
              className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/50 px-5 py-2.5 text-xs font-semibold text-cream-50 hover:bg-burgundy-800"
            >
              Checkout <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Quick Search & Category Bar */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-ink-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu for this table..."
            className="w-full rounded-full border border-burgundy-800/15 bg-cream-50 py-2.5 pl-10 pr-4 text-sm focus:border-burgundy-700 focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => setVegOnly((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold ${
            vegOnly
              ? 'border-emerald-700 bg-emerald-800 text-white'
              : 'border-burgundy-800/15 bg-cream-50 text-ink-700'
          }`}
        >
          <Leaf className="h-3.5 w-3.5" /> Veg Only
        </button>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${
            activeCategory === 'all'
              ? 'bg-burgundy-900 text-gold-400'
              : 'border border-burgundy-800/15 bg-cream-50 text-ink-700'
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat._id}
            type="button"
            onClick={() => setActiveCategory(cat.slug)}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${
              activeCategory === cat.slug
                ? 'bg-burgundy-900 text-gold-400'
                : 'border border-burgundy-800/15 bg-cream-50 text-ink-700'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {dishes.map((dish) => (
          <DishCard
            key={dish._id}
            dish={dish}
            onQuickAdd={async (d) => {
              await addToCart({ foodItemId: d._id, quantity: 1 });
            }}
            onCustomize={setSelectedDish}
          />
        ))}
      </div>

      {itemCount > 0 && cart && (
        <div className="sticky bottom-4 z-30 mt-8 mx-auto max-w-lg">
          <Link
            href="/checkout"
            className="flex items-center justify-between rounded-full bg-burgundy-900 px-6 py-3.5 text-cream-50 shadow-2xl ring-1 ring-gold-500/40 hover:bg-burgundy-800"
          >
            <span className="text-xs font-semibold">
              {itemCount} items · {tableInfo.displayName}
            </span>
            <span className="text-sm font-bold text-gold-400">
              Review & Place Order ({formatInr(cart.grandTotalInr)}) →
            </span>
          </Link>
        </div>
      )}

      <DishDetailModal
        dish={selectedDish}
        onClose={() => setSelectedDish(null)}
        onConfirmAdd={async (payload) => {
          await addToCart(payload);
        }}
      />
    </div>
  );
}

export default function QrTableOrderPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm">Verifying Table QR...</div>}>
      <QrTableOrderContent />
    </Suspense>
  );
}
