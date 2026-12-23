'use client';

import React from 'react';
import { Clock, Flame, Plus, Sparkles, SlidersHorizontal } from 'lucide-react';
import type { FoodItemDTO } from '@atithi/shared';
import { formatInr } from '@/lib/format';
import { resolveImageUrl } from '@/lib/api';

interface DishCardProps {
  dish: FoodItemDTO;
  onQuickAdd: (dish: FoodItemDTO) => void;
  onCustomize: (dish: FoodItemDTO) => void;
  adding?: boolean;
}

export function DishCard({ dish, onQuickAdd, onCustomize, adding }: DishCardProps) {
  const hasOptions =
    (dish.addOns && dish.addOns.length > 0) ||
    (dish.customizationOptions && dish.customizationOptions.length > 0);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-burgundy-800/10 bg-cream-50 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-gold-500/50 hover:shadow-lg">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-cream-200">
        <img
          src={resolveImageUrl(dish.imageUrl)}
          alt={dish.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-xs ${
              dish.isVeg
                ? 'bg-emerald-950/90 text-emerald-100'
                : 'bg-rose-950/90 text-rose-100'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                dish.isVeg ? 'bg-emerald-400' : 'bg-rose-400'
              }`}
            />
            {dish.isVeg ? 'Veg' : 'Non-Veg'}
          </span>
          {dish.isPopular && (
            <span className="inline-flex items-center gap-1 rounded-full bg-burgundy-900/90 px-2.5 py-0.5 text-[11px] font-semibold text-gold-400">
              <Sparkles className="h-3 w-3" /> Popular
            </span>
          )}
        </div>
        {!dish.isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-burgundy-950/70 backdrop-blur-[1px]">
            <span className="rounded-full border border-cream-200/40 bg-burgundy-900 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-cream-50">
              Currently Unavailable
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-xl font-bold text-burgundy-950 leading-snug">
            {dish.name}
          </h3>
          <span className="shrink-0 text-base font-bold text-burgundy-900">
            {formatInr(dish.priceInr)}
          </span>
        </div>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-500">
          {dish.description}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-ink-500">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-gold-600" />
            ~{dish.preparationTimeMins} mins
          </span>
          {dish.spiceLevel && dish.spiceLevel !== 'NONE' && (
            <span className="inline-flex items-center gap-1 capitalize">
              <Flame className="h-3.5 w-3.5 text-burgundy-700" />
              {dish.spiceLevel.toLowerCase()}
            </span>
          )}
          {dish.isSampleData && (
            <span className="rounded bg-cream-200 px-1.5 py-0.5 text-[10px] font-medium text-ink-500">
              Sample Price
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center gap-2 pt-4">
          {hasOptions && (
            <button
              type="button"
              disabled={!dish.isAvailable || adding}
              onClick={() => onCustomize(dish)}
              className="inline-flex items-center gap-1.5 rounded-full border border-burgundy-800/20 px-3 py-2 text-xs font-semibold text-burgundy-900 transition hover:bg-cream-200 disabled:opacity-40"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Customize
            </button>
          )}
          <button
            type="button"
            disabled={!dish.isAvailable || adding}
            onClick={() => (hasOptions ? onCustomize(dish) : onQuickAdd(dish))}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-burgundy-800 px-4 py-2 text-xs font-semibold text-cream-50 transition hover:bg-burgundy-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5 text-gold-400" />
            {dish.isAvailable ? 'Add to Order' : 'Unavailable'}
          </button>
        </div>
      </div>
    </article>
  );
}
