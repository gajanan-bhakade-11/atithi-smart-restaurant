'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Star, Send, AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { ReviewStatus } from '@atithi/shared';
import type { RestaurantConfigDTO } from '@atithi/shared';
import { apiRequest } from '@/lib/api';
import { formatInr, formatTimeAgo } from '@/lib/format';

export function AdminEngagementTab({
  subTab,
}: {
  subTab: 'customers' | 'reviews' | 'inventory' | 'banquet' | 'automation' | 'settings';
}) {
  const [customers, setCustomers] = useState<
    Array<{
      customerName: string;
      customerPhone: string;
      totalOrders: number;
      totalSpentInr: number;
      feedbackHistory: Array<{ _id: string }>;
    }>
  >([]);
  const [reviews, setReviews] = useState<
    Array<{
      _id: string;
      orderNumber: string;
      customerName: string;
      ratings: { overall: number; foodQuality: number; taste: number };
      comment: string;
      status: ReviewStatus;
      adminReply?: string;
    }>
  >([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [inventory, setInventory] = useState<
    Array<{
      _id: string;
      name: string;
      sku: string;
      unit: string;
      currentStock: number;
      minStockThreshold: number;
      isLowStock: boolean;
    }>
  >([]);
  const [invForm, setInvForm] = useState({
    name: '',
    sku: '',
    unit: 'kg',
    currentStock: 10,
    minStockThreshold: 3,
  });

  const [notifications, setNotifications] = useState<{
    items: Array<{
      _id: string;
      channel: string;
      eventType: string;
      recipientType: string;
      mode: string;
      status: string;
      createdAt: string;
    }>;
    integrations: Record<string, { configured: boolean; mode?: string }>;
  } | null>(null);

  const [banquets, setBanquets] = useState<
    Array<{
      _id: string;
      customerName: string;
      phone: string;
      eventType: string;
      preferredDate: string;
      guestCount: number;
      notes?: string;
      status: 'NEW' | 'CONTACTED' | 'CONFIRMED' | 'CLOSED';
    }>
  >([]);
  const [restaurantForm, setRestaurantForm] = useState<Partial<RestaurantConfigDTO>>({});
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const loadData = useCallback(() => {
    if (subTab === 'customers') {
      apiRequest<{ items: typeof customers }>('/users/customers')
        .then((r) => setCustomers(r.items))
        .catch(() => null);
    } else if (subTab === 'reviews') {
      apiRequest<{ items: typeof reviews }>('/reviews')
        .then((r) => setReviews(r.items))
        .catch(() => null);
    } else if (subTab === 'inventory') {
      apiRequest<typeof inventory>('/inventory').then(setInventory).catch(() => null);
    } else if (subTab === 'banquet') {
      apiRequest<typeof banquets>('/banquet').then(setBanquets).catch(() => null);
    } else if (subTab === 'automation') {
      apiRequest<NonNullable<typeof notifications>>('/notifications')
        .then(setNotifications)
        .catch(() => null);
    } else if (subTab === 'settings') {
      apiRequest<RestaurantConfigDTO>('/restaurant')
        .then(setRestaurantForm)
        .catch(() => null);
    }
  }, [subTab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function moderateReview(id: string, status: ReviewStatus, adminReply?: string) {
    await apiRequest(`/reviews/${id}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ status, adminReply }),
    });
    loadData();
  }

  async function handleStockTx(id: string, type: 'RESTOCK' | 'USAGE') {
    const qtyStr = window.prompt(`Enter ${type.toLowerCase()} quantity:`, '2');
    const qty = Number(qtyStr);
    if (!qty || qty <= 0) return;
    await apiRequest(`/inventory/${id}/transaction`, {
      method: 'POST',
      body: JSON.stringify({ type, quantity: qty }),
    });
    loadData();
  }

  async function handleAddInventory(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/inventory', {
      method: 'POST',
      body: JSON.stringify({
        ...invForm,
        currentStock: Number(invForm.currentStock),
        minStockThreshold: Number(invForm.minStockThreshold),
      }),
    });
    setInvForm({ name: '', sku: '', unit: 'kg', currentStock: 10, minStockThreshold: 3 });
    loadData();
  }

  async function updateBanquetStatus(id: string, status: string) {
    await apiRequest(`/banquet/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    loadData();
  }

  async function triggerDailySummary() {
    await apiRequest('/notifications/daily-summary', { method: 'POST' });
    setSavedBanner('Daily sales summary notification queued via Notification Engine');
    loadData();
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/restaurant', {
      method: 'PUT',
      body: JSON.stringify({
        name: restaurantForm.name,
        tagline: restaurantForm.tagline,
        address: restaurantForm.address,
        phone: restaurantForm.phone,
        email: restaurantForm.email,
        gstRatePercent: Number(restaurantForm.gstRatePercent ?? 5),
        serviceChargePercent: Number(restaurantForm.serviceChargePercent ?? 0),
        isContactConfigured: true,
        isSampleData: false,
      }),
    });
    setSavedBanner('Restaurant configuration saved to MongoDB');
  }

  if (subTab === 'customers') {
    return (
      <div className="overflow-x-auto rounded-2xl border border-burgundy-800/10 bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-cream-100 text-[11px] font-bold uppercase text-burgundy-900">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Mobile</th>
              <th className="px-4 py-3">Total Orders</th>
              <th className="px-4 py-3">Total Spent</th>
              <th className="px-4 py-3">Reviews</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-burgundy-800/10">
            {customers.map((c) => (
              <tr key={c.customerPhone}>
                <td className="px-4 py-3 font-bold text-burgundy-950">{c.customerName}</td>
                <td className="px-4 py-3">{c.customerPhone}</td>
                <td className="px-4 py-3">{c.totalOrders}</td>
                <td className="px-4 py-3 font-bold">{formatInr(c.totalSpentInr)}</td>
                <td className="px-4 py-3">{c.feedbackHistory.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (subTab === 'reviews') {
    return (
      <div className="space-y-4">
        {reviews.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center text-xs text-ink-500">
            No customer reviews submitted yet.
          </div>
        ) : (
          reviews.map((r) => (
            <div
              key={r._id}
              className="rounded-2xl border border-burgundy-800/10 bg-white p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-burgundy-950">{r.customerName}</span>
                  <span className="ml-2 text-xs text-ink-500">Order #{r.orderNumber}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                    <Star className="h-3.5 w-3.5 fill-gold-500 text-gold-500" />
                    {r.ratings.overall}/5
                  </span>
                  <span className="rounded-full bg-cream-200 px-2.5 py-0.5 text-[11px] font-bold">
                    {r.status}
                  </span>
                </div>
              </div>
              <p className="text-sm text-ink-700">“{r.comment}”</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder={r.adminReply || 'Write an official restaurant reply...'}
                  value={replyDrafts[r._id] ?? ''}
                  onChange={(e) => setReplyDrafts({ ...replyDrafts, [r._id]: e.target.value })}
                  className="flex-1 min-w-[200px] rounded-xl border px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    moderateReview(r._id, ReviewStatus.APPROVED, replyDrafts[r._id] || r.adminReply)
                  }
                  className="rounded-full bg-emerald-700 px-3.5 py-1.5 text-[11px] font-bold text-white"
                >
                  Approve & Publish
                </button>
                <button
                  type="button"
                  onClick={() => moderateReview(r._id, ReviewStatus.REJECTED)}
                  className="rounded-full border border-rose-300 px-3 py-1.5 text-[11px] font-semibold text-rose-800"
                >
                  Reject
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  if (subTab === 'inventory') {
    return (
      <div className="space-y-5">
        <form
          onSubmit={handleAddInventory}
          className="grid gap-3 rounded-2xl border bg-white p-4 sm:grid-cols-5"
        >
          <input
            required
            placeholder="Ingredient Name"
            value={invForm.name}
            onChange={(e) => setInvForm({ ...invForm, name: e.target.value })}
            className="rounded-xl border px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="SKU"
            value={invForm.sku}
            onChange={(e) => setInvForm({ ...invForm, sku: e.target.value.toUpperCase() })}
            className="rounded-xl border px-3 py-2 text-xs uppercase"
          />
          <input
            required
            type="number"
            placeholder="Stock"
            value={invForm.currentStock}
            onChange={(e) => setInvForm({ ...invForm, currentStock: Number(e.target.value) })}
            className="rounded-xl border px-3 py-2 text-xs"
          />
          <input
            required
            type="number"
            placeholder="Alert threshold"
            value={invForm.minStockThreshold}
            onChange={(e) =>
              setInvForm({ ...invForm, minStockThreshold: Number(e.target.value) })
            }
            className="rounded-xl border px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-full bg-burgundy-800 px-4 py-2 text-xs font-bold text-cream-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Item
          </button>
        </form>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {inventory.map((item) => (
            <div
              key={item._id}
              className={`rounded-2xl border p-4 shadow-xs space-y-3 ${
                item.isLowStock ? 'border-rose-300 bg-rose-50/70' : 'border-burgundy-800/10 bg-white'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-bold text-burgundy-950">{item.name}</h4>
                  <p className="text-[11px] text-ink-500">{item.sku}</p>
                </div>
                {item.isLowStock && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-700 px-2 py-0.5 text-[10px] font-bold text-white">
                    <AlertTriangle className="h-3 w-3" /> Low Stock
                  </span>
                )}
              </div>
              <div className="text-sm font-bold">
                {item.currentStock} {item.unit}{' '}
                <span className="text-xs font-normal text-ink-500">
                  (Alert ≤ {item.minStockThreshold})
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleStockTx(item._id, 'RESTOCK')}
                  className="flex-1 rounded-full bg-emerald-700 py-1.5 text-[11px] font-bold text-white"
                >
                  + Restock
                </button>
                <button
                  type="button"
                  onClick={() => handleStockTx(item._id, 'USAGE')}
                  className="flex-1 rounded-full border border-burgundy-800/20 py-1.5 text-[11px] font-semibold text-burgundy-900"
                >
                  - Record Usage
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (subTab === 'banquet') {
    return (
      <div className="space-y-4">
        {banquets.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center text-xs text-ink-500">
            No table reservation or banquet enquiries submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-burgundy-800/10 bg-white shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-cream-100 text-[11px] font-bold uppercase text-burgundy-900">
                <tr>
                  <th className="px-4 py-3">Guest</th>
                  <th className="px-4 py-3">Occasion</th>
                  <th className="px-4 py-3">Preferred Date</th>
                  <th className="px-4 py-3">Guests</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {banquets.map((b) => (
                  <tr key={b._id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-burgundy-950">{b.customerName}</div>
                      <div className="text-ink-500">{b.phone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{b.eventType}</div>
                      {b.notes && <div className="text-ink-500">{b.notes}</div>}
                    </td>
                    <td className="px-4 py-3">
                      {new Date(b.preferredDate).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-4 py-3 font-bold">{b.guestCount}</td>
                    <td className="px-4 py-3">
                      <select
                        value={b.status}
                        onChange={(e) => updateBanquetStatus(b._id, e.target.value)}
                        className="rounded-lg border px-2 py-1 text-xs font-semibold"
                      >
                        <option value="NEW">NEW</option>
                        <option value="CONTACTED">CONTACTED</option>
                        <option value="CONFIRMED">CONFIRMED</option>
                        <option value="CLOSED">CLOSED</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (subTab === 'automation') {
    return (
      <div className="space-y-5">
        {savedBanner && (
          <div className="rounded-xl bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900">
            {savedBanner}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-5">
          <div>
            <h3 className="font-display text-xl font-bold text-burgundy-950">
              Integration Modes & Automation Engine
            </h3>
            <p className="text-xs text-ink-500">
              WhatsApp Cloud API, n8n webhooks, Razorpay, Gemini AI & Cloudinary status
            </p>
          </div>
          <button
            type="button"
            onClick={triggerDailySummary}
            className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-800 px-4 py-2 text-xs font-bold text-cream-50"
          >
            <Send className="h-3.5 w-3.5 text-gold-400" /> Send Daily Sales Summary
          </button>
        </div>

        {notifications && (
          <>
            <div className="grid gap-3 sm:grid-cols-5">
              {Object.entries(notifications.integrations).map(([key, val]) => (
                <div key={key} className="rounded-2xl border bg-white p-3.5 text-xs">
                  <div className="font-bold uppercase text-burgundy-900">{key}</div>
                  <div className="mt-1 flex items-center gap-1">
                    <CheckCircle2
                      className={`h-3.5 w-3.5 ${
                        val.configured ? 'text-emerald-600' : 'text-amber-600'
                      }`}
                    />
                    <span>{val.configured ? 'Live Connected' : 'Dev / Test Mode'}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto rounded-2xl border bg-white shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-cream-100 text-[11px] font-bold uppercase">
                  <tr>
                    <th className="px-4 py-3">Channel</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {notifications.items.map((n) => (
                    <tr key={n._id}>
                      <td className="px-4 py-2.5 font-bold">{n.channel}</td>
                      <td className="px-4 py-2.5">{n.eventType}</td>
                      <td className="px-4 py-2.5">{n.recipientType}</td>
                      <td className="px-4 py-2.5 text-ink-500">{n.mode}</td>
                      <td className="px-4 py-2.5 font-semibold">{n.status}</td>
                      <td className="px-4 py-2.5 text-ink-500">{formatTimeAgo(n.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={saveSettings}
      className="max-w-2xl rounded-2xl border border-burgundy-800/10 bg-white p-6 shadow-xs space-y-4"
    >
      <h3 className="font-display text-2xl font-bold text-burgundy-950">
        Configurable Business Details & Tax Rates
      </h3>
      {savedBanner && (
        <div className="rounded-xl bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900">
          {savedBanner}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 text-xs">
        <div>
          <label className="font-semibold block mb-1">Restaurant Name</label>
          <input
            type="text"
            value={restaurantForm.name || ''}
            onChange={(e) => setRestaurantForm({ ...restaurantForm, name: e.target.value })}
            className="w-full rounded-xl border px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold block mb-1">Phone Number</label>
          <input
            type="text"
            value={restaurantForm.phone || ''}
            onChange={(e) => setRestaurantForm({ ...restaurantForm, phone: e.target.value })}
            className="w-full rounded-xl border px-3 py-2"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="font-semibold block mb-1">Street Address (Latur)</label>
          <input
            type="text"
            value={restaurantForm.address || ''}
            onChange={(e) => setRestaurantForm({ ...restaurantForm, address: e.target.value })}
            className="w-full rounded-xl border px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold block mb-1">Contact Email</label>
          <input
            type="email"
            value={restaurantForm.email || ''}
            onChange={(e) => setRestaurantForm({ ...restaurantForm, email: e.target.value })}
            className="w-full rounded-xl border px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold block mb-1">GST Rate (%)</label>
          <input
            type="number"
            min={0}
            max={28}
            step="0.5"
            value={restaurantForm.gstRatePercent ?? 5}
            onChange={(e) =>
              setRestaurantForm({ ...restaurantForm, gstRatePercent: Number(e.target.value) })
            }
            className="w-full rounded-xl border px-3 py-2"
          />
        </div>
      </div>
      <button
        type="submit"
        className="rounded-full bg-burgundy-800 px-6 py-2.5 text-xs font-bold text-cream-50 hover:bg-burgundy-900"
      >
        Save Business Settings
      </button>
    </form>
  );
}
