'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, Phone, Mail, Clock, UtensilsCrossed } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import type { RestaurantConfigDTO } from '@atithi/shared';

export function Footer() {
  const [info, setInfo] = useState<RestaurantConfigDTO | null>(null);

  useEffect(() => {
    apiRequest<RestaurantConfigDTO>('/restaurant')
      .then(setInfo)
      .catch(() => null);
  }, []);

  return (
    <footer className="border-t border-gold-500/25 bg-burgundy-950 text-cream-200">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-burgundy-800 text-gold-400 ring-1 ring-gold-500/40">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold text-cream-50">
                {info?.name || 'Atithi Restaurant'}
              </h3>
              <p className="text-xs uppercase tracking-[0.2em] text-gold-400">
                {info ? `${info.city}, ${info.state}` : 'Latur, Maharashtra'}
              </p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-cream-200/80">
            {info?.tagline ||
              'Warm Indian hospitality, freshly crafted cuisine, and seamless QR table ordering.'}
          </p>
          {info && !info.isContactConfigured && (
            <p className="mt-3 inline-block rounded-md border border-gold-500/30 bg-burgundy-900 px-2.5 py-1 text-[11px] text-gold-400">
              Business address & hours are configurable in Admin Settings.
            </p>
          )}
        </div>

        <div>
          <h4 className="font-display text-lg font-semibold text-cream-50">
            Location & Hours
          </h4>
          <ul className="mt-3 space-y-2.5 text-sm text-cream-200/80">
            <li className="flex items-start gap-2.5">
              <MapPin className="h-4 w-4 shrink-0 text-gold-400 mt-0.5" />
              <span>{info?.address || 'Latur, Maharashtra, India (Configure in Admin)'}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-gold-400" />
              <span>{info?.phone || 'Configure in Admin Settings'}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 shrink-0 text-gold-400" />
              <span>{info?.email || 'Configure in Admin Settings'}</span>
            </li>
            {info?.openingHours?.map((h, i) => (
              <li key={i} className="flex items-start gap-2.5 text-xs">
                <Clock className="h-3.5 w-3.5 shrink-0 text-gold-400 mt-0.5" />
                <span>
                  <strong className="text-cream-100">{h.day}:</strong>{' '}
                  {h.isOpen ? h.hours : 'Closed'}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="font-display text-lg font-semibold text-cream-50">
            Platform Access
          </h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/menu" className="hover:text-gold-400 transition">
                Explore Digital Food Menu
              </Link>
            </li>
            <li>
              <Link href="/checkout" className="hover:text-gold-400 transition">
                Table Checkout
              </Link>
            </li>
            <li>
              <Link href="/kitchen" className="hover:text-gold-400 transition">
                Kitchen Display System (KDS)
              </Link>
            </li>
            <li>
              <Link href="/admin" className="hover:text-gold-400 transition">
                Restaurant Admin Dashboard
              </Link>
            </li>
            <li>
              <Link href="/staff-login" className="hover:text-gold-400 transition">
                Staff Sign In
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-gold-500/15 py-4 text-center text-xs text-cream-200/60">
        © {new Date().getFullYear()} Atithi Restaurant, Latur. Powered by Atithi Smart Restaurant Platform.
      </div>
    </footer>
  );
}
