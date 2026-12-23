'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  QrCode,
  CreditCard,
  Users,
  MessageSquareHeart,
  Tag,
  BarChart3,
  Boxes,
  Bell,
  Calendar,
  Settings,
  LogOut,
  ShieldAlert,
  ChefHat,
} from 'lucide-react';
import { SOCKET_EVENTS } from '@atithi/shared';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/lib/socket';
import { AdminOverviewTab } from '@/components/admin/AdminOverviewTab';
import { AdminOrdersTab } from '@/components/admin/AdminOrdersTab';
import { AdminMenuTab } from '@/components/admin/AdminMenuTab';
import { AdminTablesQrTab } from '@/components/admin/AdminTablesQrTab';
import { AdminFinanceTab } from '@/components/admin/AdminFinanceTab';
import { AdminEngagementTab } from '@/components/admin/AdminEngagementTab';

type TabKey =
  | 'overview'
  | 'orders'
  | 'menu'
  | 'tables'
  | 'payments'
  | 'customers'
  | 'reviews'
  | 'coupons'
  | 'reports'
  | 'inventory'
  | 'banquet'
  | 'automation'
  | 'settings';

const NAV_ITEMS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'orders', label: 'Orders', icon: ClipboardList },
  { key: 'menu', label: 'Menu & Categories', icon: UtensilsCrossed },
  { key: 'tables', label: 'Tables & QR Codes', icon: QrCode },
  { key: 'payments', label: 'Payments & Refunds', icon: CreditCard },
  { key: 'customers', label: 'Customers', icon: Users },
  { key: 'reviews', label: 'Reviews', icon: MessageSquareHeart },
  { key: 'coupons', label: 'Offers & Coupons', icon: Tag },
  { key: 'reports', label: 'Reports & CSV', icon: BarChart3 },
  { key: 'inventory', label: 'Inventory & Stock', icon: Boxes },
  { key: 'banquet', label: 'Banquet & Reservations', icon: Calendar },
  { key: 'automation', label: 'WhatsApp & n8n Logs', icon: Bell },
  { key: 'settings', label: 'Restaurant Settings', icon: Settings },
];

export default function AdminDashboardPage() {
  const { user, loading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const isAdmin = Boolean(
    user && ['SUPER_ADMIN', 'RESTAURANT_ADMIN', 'MANAGER'].includes(user.roleName)
  );

  useSocket({
    rooms: isAdmin ? [{ event: SOCKET_EVENTS.JOIN_ADMIN }] : [],
    onEvents: {
      [SOCKET_EVENTS.ORDER_CREATED]: () => setRefreshTrigger((n) => n + 1),
      [SOCKET_EVENTS.ORDER_STATUS_CHANGED]: () => setRefreshTrigger((n) => n + 1),
      [SOCKET_EVENTS.PAYMENT_UPDATED]: () => setRefreshTrigger((n) => n + 1),
      [SOCKET_EVENTS.TABLE_UPDATED]: () => setRefreshTrigger((n) => n + 1),
    },
  });

  if (loading) {
    return <div className="p-16 text-center text-sm">Verifying Admin Session...</div>;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <div className="rounded-3xl border border-burgundy-800/15 bg-cream-50 p-8 shadow-sm">
          <ShieldAlert className="mx-auto h-10 w-10 text-burgundy-800" />
          <h1 className="mt-4 font-display text-3xl font-bold text-burgundy-950">
            Admin Access Restricted
          </h1>
          <p className="mt-2 text-sm text-ink-500">
            {user
              ? `Signed in as ${user.roleName}. Kitchen staff and customer accounts cannot access financial or admin settings.`
              : 'Sign in with a Restaurant Admin or Manager account to continue.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/staff-login?next=/admin"
              className="rounded-full bg-burgundy-800 px-6 py-2.5 text-xs font-bold text-cream-50"
            >
              Admin Sign In
            </Link>
            {user?.roleName === 'KITCHEN_STAFF' && (
              <Link
                href="/kitchen"
                className="rounded-full border border-burgundy-800/20 px-6 py-2.5 text-xs font-bold text-burgundy-900"
              >
                Go to Kitchen Display
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream-100 lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full border-b border-gold-500/20 bg-burgundy-950 text-cream-100 lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between border-b border-gold-500/20 px-5 py-4">
          <div>
            <div className="font-display text-2xl font-bold tracking-wide text-cream-50">
              ATITHI ADMIN
            </div>
            <div className="text-[11px] text-gold-400">
              {user?.name} · {user?.roleName}
            </div>
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-burgundy-800 text-gold-400 ring-1 ring-gold-500/40'
                    : 'text-cream-200/80 hover:bg-burgundy-900 hover:text-cream-50'
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden border-t border-gold-500/20 p-3 space-y-2 lg:block">
          <Link
            href="/kitchen"
            className="flex items-center gap-2 rounded-xl border border-gold-500/25 px-3.5 py-2 text-xs font-semibold text-cream-100 hover:bg-burgundy-900"
          >
            <ChefHat className="h-4 w-4 text-gold-400" /> Open KDS Screen
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-950/50"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 p-5 sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-burgundy-800/10 pb-4">
          <h1 className="font-display text-3xl font-bold text-burgundy-950">
            {NAV_ITEMS.find((i) => i.key === activeTab)?.label}
          </h1>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-full border border-burgundy-800/20 bg-white px-4 py-1.5 text-xs font-semibold text-burgundy-900"
            >
              View Customer Website
            </Link>
            <button
              type="button"
              onClick={logout}
              className="rounded-full border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 lg:hidden"
            >
              Sign Out
            </button>
          </div>
        </div>

        {activeTab === 'overview' && <AdminOverviewTab refreshTrigger={refreshTrigger} />}
        {activeTab === 'orders' && <AdminOrdersTab refreshTrigger={refreshTrigger} />}
        {activeTab === 'menu' && <AdminMenuTab />}
        {activeTab === 'tables' && <AdminTablesQrTab refreshTrigger={refreshTrigger} />}
        {(activeTab === 'payments' || activeTab === 'coupons' || activeTab === 'reports') && (
          <AdminFinanceTab subTab={activeTab} />
        )}
        {(activeTab === 'customers' ||
          activeTab === 'reviews' ||
          activeTab === 'inventory' ||
          activeTab === 'banquet' ||
          activeTab === 'automation' ||
          activeTab === 'settings') && <AdminEngagementTab subTab={activeTab} />}
      </div>
    </div>
  );
}
