'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  Tag,
  ArrowRight,
  QrCode,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatInr } from '@/lib/format';
import { resolveImageUrl } from '@/lib/api';

export function CartDrawer() {
  const {
    cart,
    drawerOpen,
    setDrawerOpen,
    updateItemQuantity,
    removeItem,
    applyCoupon,
    tableSession,
    loading,
  } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);

  const items = cart?.items || [];

  async function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    setCouponError(null);
    try {
      await applyCoupon(couponInput.trim() || null);
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : 'Unable to apply coupon');
    }
  }

  return (
    <AnimatePresence>
      {drawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-50 bg-burgundy-950/50 backdrop-blur-xs"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-cream-50 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-burgundy-800/10 bg-burgundy-900 px-5 py-4 text-cream-50">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-gold-400" />
                <div>
                  <h2 className="font-display text-xl font-semibold">Your Table Order</h2>
                  {tableSession ? (
                    <p className="text-xs text-gold-400">
                      {tableSession.displayName || `Table ${tableSession.tableNumber}`} · QR Verified
                    </p>
                  ) : (
                    <p className="text-xs text-cream-200/80">Dine-In Cart</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-full p-1.5 text-cream-200 hover:bg-burgundy-800"
                aria-label="Close Cart"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-12">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-cream-200 text-burgundy-800">
                    <ShoppingBag className="h-7 w-7" />
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-burgundy-900">
                    Your plate is waiting
                  </h3>
                  <p className="mt-1.5 max-w-xs text-sm text-ink-500">
                    Explore our freshly prepared starters, curries, breads, dosas, and desserts.
                  </p>
                  <Link
                    href="/menu"
                    onClick={() => setDrawerOpen(false)}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-burgundy-800 px-5 py-2.5 text-sm font-semibold text-cream-50 hover:bg-burgundy-900"
                  >
                    Browse Digital Menu <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map((item) => (
                    <div
                      key={item._id}
                      className="rounded-xl border border-burgundy-800/10 bg-white p-3.5 shadow-xs"
                    >
                      <div className="flex gap-3">
                        <img
                          src={resolveImageUrl(item.imageUrl)}
                          alt={item.name}
                          className="h-16 w-16 rounded-lg object-cover"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-sm font-semibold text-ink-900 leading-snug">
                              {item.name}
                            </h4>
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => removeItem(item._id)}
                              className="text-ink-500 hover:text-rose-700"
                              aria-label={`Remove ${item.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          <p className="text-xs text-ink-500">
                            {formatInr(item.unitPriceInr)} each
                          </p>
                          {item.selectedAddOns.length > 0 && (
                            <p className="mt-1 text-[11px] text-burgundy-700">
                              + {item.selectedAddOns.map((a) => a.name).join(', ')}
                            </p>
                          )}
                          {item.customizations.length > 0 && (
                            <p className="text-[11px] text-ink-500">
                              {item.customizations
                                .map((c) => `${c.groupName}: ${c.optionLabel}`)
                                .join(' · ')}
                            </p>
                          )}
                          {item.specialInstructions && (
                            <p className="mt-1 rounded bg-cream-100 px-2 py-0.5 text-[11px] italic text-ink-700">
                              “{item.specialInstructions}”
                            </p>
                          )}
                          <div className="mt-2.5 flex items-center justify-between">
                            <div className="inline-flex items-center rounded-full border border-burgundy-800/20 bg-cream-100">
                              <button
                                type="button"
                                disabled={loading}
                                onClick={() =>
                                  updateItemQuantity(item._id, item.quantity - 1)
                                }
                                className="p-1.5 text-burgundy-900 hover:bg-cream-200 rounded-l-full"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="px-2.5 text-xs font-bold text-ink-900">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={loading}
                                onClick={() =>
                                  updateItemQuantity(item._id, item.quantity + 1)
                                }
                                className="p-1.5 text-burgundy-900 hover:bg-cream-200 rounded-r-full"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <span className="text-sm font-bold text-burgundy-900">
                              {formatInr(item.itemTotalInr)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {items.length > 0 && cart && (
              <div className="border-t border-burgundy-800/10 bg-cream-100 px-5 py-4 space-y-3">
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="absolute left-3 top-2.5 h-4 w-4 text-ink-500" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder={cart.couponCode || 'Promo code (e.g. ATITHI10)'}
                      className="w-full rounded-lg border border-burgundy-800/20 bg-white py-2 pl-9 pr-3 text-xs font-medium uppercase focus:border-burgundy-700 focus:outline-none"
                    />
                  </div>
                  {cart.couponCode ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCouponInput('');
                        applyCoupon(null);
                      }}
                      className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={loading}
                      className="rounded-lg bg-burgundy-800 px-3.5 py-2 text-xs font-semibold text-cream-50 hover:bg-burgundy-900"
                    >
                      Apply
                    </button>
                  )}
                </form>
                {couponError && <p className="text-xs text-rose-700">{couponError}</p>}

                <div className="space-y-1.5 text-xs text-ink-700 border-t border-burgundy-800/10 pt-2.5">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatInr(cart.subtotalInr)}</span>
                  </div>
                  {cart.discountInr > 0 && (
                    <div className="flex justify-between text-emerald-700 font-medium">
                      <span>Discount ({cart.couponCode})</span>
                      <span>- {formatInr(cart.discountInr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>GST ({cart.taxRatePercent}%)</span>
                    <span>{formatInr(cart.taxInr)}</span>
                  </div>
                  {cart.serviceChargeInr > 0 && (
                    <div className="flex justify-between">
                      <span>Service Charge</span>
                      <span>{formatInr(cart.serviceChargeInr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-burgundy-800/10 pt-2 text-base font-bold text-burgundy-900">
                    <span>Payable Total</span>
                    <span>{formatInr(cart.grandTotalInr)}</span>
                  </div>
                </div>

                {!tableSession && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                    <QrCode className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Table QR verification is required to place dine-in orders. Scan your table QR code or proceed to select a verified table session on checkout.
                    </span>
                  </div>
                )}

                <Link
                  href="/checkout"
                  onClick={() => setDrawerOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-burgundy-800 py-3 text-sm font-semibold text-cream-50 shadow-sm transition hover:bg-burgundy-900"
                >
                  Proceed to Checkout <ArrowRight className="h-4 w-4 text-gold-400" />
                </Link>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
