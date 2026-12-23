'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Plus, Minus, Check } from 'lucide-react';
import type { FoodItemDTO } from '@atithi/shared';
import { formatInr } from '@/lib/format';
import { resolveImageUrl } from '@/lib/api';

interface DishDetailModalProps {
  dish: FoodItemDTO | null;
  onClose: () => void;
  onConfirmAdd: (payload: {
    foodItemId: string;
    quantity: number;
    selectedAddOnIds: string[];
    customizations: Array<{ groupName: string; optionLabel: string }>;
    specialInstructions: string;
  }) => Promise<void>;
}

export function DishDetailModal({ dish, onClose, onConfirmAdd }: DishDetailModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [selectedCustomizations, setSelectedCustomizations] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!dish) return null;

  const toggleAddOn = (id: string) => {
    setSelectedAddOns((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const addOnTotal = (dish.addOns || [])
    .filter((a) => selectedAddOns.includes(a._id))
    .reduce((sum, a) => sum + a.priceInr, 0);

  const customTotal = (dish.customizationOptions || []).reduce((sum, grp) => {
    const chosen = selectedCustomizations[grp.name];
    const opt = grp.options.find((o) => o.label === chosen);
    return sum + (opt?.extraPriceInr || 0);
  }, 0);

  const computedTotal = (dish.priceInr + addOnTotal + customTotal) * quantity;

  async function handleSubmit() {
    if (!dish) return;
    setSubmitting(true);
    try {
      const customizations = Object.entries(selectedCustomizations).map(
        ([groupName, optionLabel]) => ({ groupName, optionLabel })
      );
      await onConfirmAdd({
        foodItemId: dish._id,
        quantity,
        selectedAddOnIds: selectedAddOns,
        customizations,
        specialInstructions: notes.trim(),
      });
      setQuantity(1);
      setSelectedAddOns([]);
      setSelectedCustomizations({});
      setNotes('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-burgundy-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-cream-50 shadow-2xl sm:rounded-3xl"
        >
          <div className="relative h-48 w-full bg-cream-200">
            <img
              src={resolveImageUrl(dish.imageUrl)}
              alt={dish.name}
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 rounded-full bg-burgundy-950/80 p-2 text-cream-50 hover:bg-burgundy-900"
              aria-label="Close customization modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            <div>
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-2xl font-bold text-burgundy-950">
                  {dish.name}
                </h3>
                <span className="text-lg font-bold text-burgundy-900">
                  {formatInr(dish.priceInr)}
                </span>
              </div>
              <p className="mt-1 text-sm text-ink-500">{dish.description}</p>
            </div>

            {dish.customizationOptions?.map((group) => (
              <div key={group.name} className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-burgundy-900">
                  {group.name}
                </h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {group.options.map((opt) => {
                    const active = selectedCustomizations[group.name] === opt.label;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() =>
                          setSelectedCustomizations((prev) => ({
                            ...prev,
                            [group.name]: opt.label,
                          }))
                        }
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                          active
                            ? 'border-burgundy-800 bg-burgundy-900 text-cream-50'
                            : 'border-burgundy-800/15 bg-white text-ink-900 hover:border-burgundy-800/40'
                        }`}
                      >
                        <span className="font-medium">{opt.label}</span>
                        {opt.extraPriceInr > 0 && (
                          <span className={active ? 'text-gold-400' : 'text-burgundy-800'}>
                            +{formatInr(opt.extraPriceInr)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {dish.addOns && dish.addOns.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-burgundy-900">
                  Optional Add-ons
                </h4>
                <div className="space-y-2">
                  {dish.addOns
                    .filter((a) => a.isAvailable)
                    .map((addon) => {
                      const checked = selectedAddOns.includes(addon._id);
                      return (
                        <button
                          key={addon._id}
                          type="button"
                          onClick={() => toggleAddOn(addon._id)}
                          className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs transition ${
                            checked
                              ? 'border-burgundy-800 bg-burgundy-50'
                              : 'border-burgundy-800/15 bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded border ${
                                checked
                                  ? 'border-burgundy-800 bg-burgundy-800 text-cream-50'
                                  : 'border-ink-500/40'
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </span>
                            <span className="font-medium text-ink-900">{addon.name}</span>
                          </div>
                          <span className="font-semibold text-burgundy-900">
                            +{formatInr(addon.priceInr)}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-burgundy-900">
                Special Kitchen Instructions
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Less oil, Jain preparation, extra crisp..."
                className="w-full rounded-xl border border-burgundy-800/15 bg-white p-3 text-xs focus:border-burgundy-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-burgundy-800/10 bg-cream-100 px-5 py-4">
            <div className="inline-flex items-center rounded-full border border-burgundy-800/20 bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-2.5 text-burgundy-900"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="px-3 text-sm font-bold">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(25, q + 1))}
                className="p-2.5 text-burgundy-900"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="flex-1 rounded-full bg-burgundy-800 py-3 text-sm font-semibold text-cream-50 shadow-sm hover:bg-burgundy-900 disabled:opacity-50"
            >
              {submitting ? 'Adding...' : `Add Item · ${formatInr(computedTotal)}`}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
