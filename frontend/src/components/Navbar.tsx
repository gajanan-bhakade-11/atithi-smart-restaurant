'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Menu,
  X,
  ShoppingBag,
  QrCode,
  ChefHat,
  ShieldCheck,
  UtensilsCrossed,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';

export function Navbar() {
  const pathname = usePathname() || '/';
  const { itemCount, setDrawerOpen, tableSession } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/menu', label: 'Digital Menu' },
    { href: '/#offers', label: 'Offers' },
    { href: '/#banquet', label: 'Banquet & Reserve' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-burgundy-800/10 bg-cream-50/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-burgundy-900 text-gold-400 ring-1 ring-gold-500/40 transition group-hover:bg-burgundy-800">
            <UtensilsCrossed className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-2xl font-bold tracking-wide text-burgundy-900 leading-none">
              ATITHI
            </div>
            <div className="text-[11px] font-medium uppercase tracking-[0.2em] text-ink-500">
              Latur · Maharashtra
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm font-medium transition-colors ${
                  active
                    ? 'text-burgundy-800 underline decoration-gold-500 decoration-2 underline-offset-8'
                    : 'text-ink-700 hover:text-burgundy-800'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          {tableSession && (
            <Link
              href={`/order/${tableSession.tableNumber}?token=${encodeURIComponent(
                tableSession.qrToken
              )}`}
              className="hidden items-center gap-1.5 rounded-full border border-gold-500/40 bg-burgundy-900 px-3 py-1.5 text-xs font-semibold text-gold-400 sm:inline-flex"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>{tableSession.displayName || tableSession.tableNumber}</span>
            </Link>
          )}

          <Link
            href="/kitchen"
            className="hidden items-center gap-1.5 rounded-lg border border-burgundy-800/15 px-3 py-2 text-xs font-semibold text-ink-700 transition hover:border-burgundy-800/35 hover:text-burgundy-900 lg:inline-flex"
          >
            <ChefHat className="h-3.5 w-3.5 text-burgundy-700" />
            <span>KDS</span>
          </Link>

          <Link
            href="/admin"
            className="hidden items-center gap-1.5 rounded-lg border border-burgundy-800/15 px-3 py-2 text-xs font-semibold text-ink-700 transition hover:border-burgundy-800/35 hover:text-burgundy-900 lg:inline-flex"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-burgundy-700" />
            <span>Admin</span>
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="relative inline-flex items-center gap-2 rounded-full bg-burgundy-800 px-4 py-2 text-sm font-semibold text-cream-50 shadow-sm transition hover:bg-burgundy-900"
            aria-label="Open Cart"
          >
            <ShoppingBag className="h-4 w-4 text-gold-400" />
            <span className="hidden sm:inline">Cart</span>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-500 px-1.5 text-xs font-bold text-burgundy-950">
              {itemCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex rounded-lg border border-burgundy-800/15 p-2 text-burgundy-900 md:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-burgundy-800/10 bg-cream-50 md:hidden"
          >
            <div className="space-y-1 px-4 py-3">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-ink-900 hover:bg-cream-200"
                >
                  {link.label}
                </Link>
              ))}
              {tableSession && (
                <Link
                  href={`/order/${tableSession.tableNumber}?token=${encodeURIComponent(
                    tableSession.qrToken
                  )}`}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-lg bg-burgundy-900 px-3 py-2 text-sm font-semibold text-gold-400"
                >
                  <QrCode className="h-4 w-4" />
                  Active Table: {tableSession.tableNumber}
                </Link>
              )}
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Link
                  href="/kitchen"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-burgundy-800/20 py-2 text-xs font-semibold text-burgundy-900"
                >
                  <ChefHat className="h-3.5 w-3.5" /> Kitchen Display
                </Link>
                <Link
                  href="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-burgundy-800/20 py-2 text-xs font-semibold text-burgundy-900"
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Admin Portal
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
