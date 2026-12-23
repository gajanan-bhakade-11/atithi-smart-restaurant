'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download, RotateCcw, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { CouponType, PaymentStatus } from '@atithi/shared';
import { API_BASE_URL, apiRequest, getAuthToken } from '@/lib/api';
import { formatInr } from '@/lib/format';

interface PaymentRecord {
  _id: string;
  orderNumber: string;
  gateway: string;
  mode: string;
  amountInr: number;
  status: PaymentStatus;
  transactionId?: string;
  razorpayPaymentId?: string;
  createdAt: string;
}

interface CouponRecord {
  _id: string;
  code: string;
  title: string;
  discountType: CouponType;
  discountValue: number;
  minOrderAmountInr: number;
  isActive: boolean;
  usedCount: number;
}

interface ReportsData {
  period: string;
  orderTrends: Array<{ _id: string; orders: number; revenueInr: number }>;
  categoryPerformance: Array<{ _id: string; quantitySold: number; revenueInr: number }>;
  paymentBreakdown: Array<{ _id: string; count: number; totalAmountInr: number }>;
}

export function AdminFinanceTab({ subTab }: { subTab: 'payments' | 'coupons' | 'reports' }) {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [reports, setReports] = useState<ReportsData | null>(null);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const [couponForm, setCouponForm] = useState({
    code: '',
    title: '',
    discountType: CouponType.PERCENTAGE,
    discountValue: 10,
    minOrderAmountInr: 300,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
  });

  const loadData = useCallback(() => {
    if (subTab === 'payments') {
      apiRequest<{ items: PaymentRecord[] }>('/payments?limit=50')
        .then((res) => setPayments(res.items))
        .catch(() => null);
    } else if (subTab === 'coupons') {
      apiRequest<CouponRecord[]>('/coupons').then(setCoupons).catch(() => null);
    } else {
      apiRequest<ReportsData>(`/analytics/reports?period=${period}`)
        .then(setReports)
        .catch(() => null);
    }
  }, [subTab, period]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function markCounterPaid(paymentId: string) {
    await apiRequest(`/payments/${paymentId}/mark-counter-paid`, { method: 'POST' });
    loadData();
  }

  async function issueRefund(paymentId: string) {
    const reason = window.prompt('Enter refund reason:', 'Customer refund request');
    if (!reason) return;
    await apiRequest(`/payments/${paymentId}/refund`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    loadData();
  }

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/coupons', {
      method: 'POST',
      body: JSON.stringify({
        ...couponForm,
        discountValue: Number(couponForm.discountValue),
        minOrderAmountInr: Number(couponForm.minOrderAmountInr),
      }),
    });
    setCouponForm({ ...couponForm, code: '', title: '' });
    loadData();
  }

  async function toggleCoupon(c: CouponRecord) {
    await apiRequest(`/coupons/${c._id}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    loadData();
  }

  async function deleteCoupon(id: string) {
    await apiRequest(`/coupons/${id}`, { method: 'DELETE' });
    loadData();
  }

  async function downloadCsv() {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE_URL}/analytics/export`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    const text = await res.text();
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'atithi-orders-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  if (subTab === 'payments') {
    return (
      <div className="overflow-x-auto rounded-2xl border border-burgundy-800/10 bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-cream-100 text-[11px] font-bold uppercase text-burgundy-900">
            <tr>
              <th className="px-4 py-3">Order #</th>
              <th className="px-4 py-3">Gateway / Mode</th>
              <th className="px-4 py-3">Transaction ID</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-burgundy-800/10">
            {payments.map((p) => (
              <tr key={p._id}>
                <td className="px-4 py-3 font-bold text-burgundy-950">{p.orderNumber}</td>
                <td className="px-4 py-3">
                  {p.gateway} ({p.mode})
                </td>
                <td className="px-4 py-3 text-ink-500">
                  {p.transactionId || p.razorpayPaymentId || '—'}
                </td>
                <td className="px-4 py-3 font-bold">{formatInr(p.amountInr)}</td>
                <td className="px-4 py-3 font-semibold">{p.status}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  {p.gateway === 'COUNTER' && p.status === PaymentStatus.PENDING && (
                    <button
                      type="button"
                      onClick={() => markCounterPaid(p._id)}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3 py-1 text-[11px] font-bold text-white"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Mark Paid
                    </button>
                  )}
                  {p.status === PaymentStatus.PAID && (
                    <button
                      type="button"
                      onClick={() => issueRefund(p._id)}
                      className="inline-flex items-center gap-1 rounded-full border border-rose-300 px-3 py-1 text-[11px] font-semibold text-rose-800"
                    >
                      <RotateCcw className="h-3 w-3" /> Refund
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (subTab === 'coupons') {
    return (
      <div className="space-y-6">
        <form
          onSubmit={createCoupon}
          className="grid gap-3 rounded-2xl border border-burgundy-800/10 bg-white p-5 shadow-xs sm:grid-cols-6"
        >
          <input
            required
            type="text"
            placeholder="Code (SAVE20)"
            value={couponForm.code}
            onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
            className="rounded-xl border px-3 py-2 text-xs uppercase"
          />
          <input
            required
            type="text"
            placeholder="Offer Title"
            value={couponForm.title}
            onChange={(e) => setCouponForm({ ...couponForm, title: e.target.value })}
            className="rounded-xl border px-3 py-2 text-xs sm:col-span-2"
          />
          <select
            value={couponForm.discountType}
            onChange={(e) =>
              setCouponForm({ ...couponForm, discountType: e.target.value as CouponType })
            }
            className="rounded-xl border px-3 py-2 text-xs"
          >
            <option value={CouponType.PERCENTAGE}>Percentage (%)</option>
            <option value={CouponType.FIXED}>Fixed (₹)</option>
          </select>
          <input
            required
            type="number"
            min={1}
            placeholder="Value"
            value={couponForm.discountValue}
            onChange={(e) =>
              setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })
            }
            className="rounded-xl border px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-full bg-burgundy-800 px-4 py-2 text-xs font-bold text-cream-50"
          >
            <Plus className="h-3.5 w-3.5" /> Create Offer
          </button>
        </form>

        <div className="grid gap-4 md:grid-cols-2">
          {coupons.map((c) => (
            <div
              key={c._id}
              className="flex items-center justify-between rounded-2xl border border-burgundy-800/10 bg-white p-4 shadow-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-burgundy-900 px-2.5 py-0.5 text-xs font-bold text-gold-400">
                    {c.code}
                  </span>
                  <span className="text-xs text-ink-500">Used {c.usedCount} times</span>
                </div>
                <p className="mt-1.5 text-sm font-bold text-ink-900">{c.title}</p>
                <p className="text-xs text-ink-500">
                  {c.discountType === 'PERCENTAGE'
                    ? `${c.discountValue}% off`
                    : `₹${c.discountValue} off`}{' '}
                  · Min ₹{c.minOrderAmountInr}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleCoupon(c)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                    c.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {c.isActive ? 'Active' : 'Paused'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteCoupon(c._id)}
                  className="text-rose-600 p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-burgundy-800/15 bg-white p-1 text-xs">
          {(['daily', 'weekly', 'monthly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-full px-4 py-1.5 font-semibold capitalize ${
                period === p ? 'bg-burgundy-800 text-cream-50' : 'text-ink-700'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={downloadCsv}
          className="inline-flex items-center gap-2 rounded-full bg-burgundy-800 px-5 py-2.5 text-xs font-bold text-cream-50 hover:bg-burgundy-900"
        >
          <Download className="h-4 w-4 text-gold-400" /> Export Orders CSV
        </button>
      </div>

      {reports && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-burgundy-800/10 bg-white p-5 shadow-xs">
            <h3 className="font-display text-xl font-bold text-burgundy-950">Order Trends</h3>
            <div className="mt-3 space-y-2 text-xs">
              {reports.orderTrends.map((t) => (
                <div key={t._id} className="flex justify-between border-b pb-1.5">
                  <span className="font-semibold">{t._id}</span>
                  <span>
                    {t.orders} orders · <strong>{formatInr(t.revenueInr)}</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-burgundy-800/10 bg-white p-5 shadow-xs">
            <h3 className="font-display text-xl font-bold text-burgundy-950">
              Category Performance
            </h3>
            <div className="mt-3 space-y-2 text-xs">
              {reports.categoryPerformance.map((c) => (
                <div key={c._id} className="flex justify-between border-b pb-1.5">
                  <span className="font-semibold">{c._id}</span>
                  <span>
                    {c.quantitySold} sold · <strong>{formatInr(c.revenueInr)}</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-burgundy-800/10 bg-white p-5 shadow-xs">
            <h3 className="font-display text-xl font-bold text-burgundy-950">
              Payment Breakdown
            </h3>
            <div className="mt-3 space-y-2 text-xs">
              {reports.paymentBreakdown.map((pb) => (
                <div key={pb._id} className="flex justify-between border-b pb-1.5">
                  <span className="font-semibold">{pb._id}</span>
                  <span>
                    {pb.count} txns · <strong>{formatInr(pb.totalAmountInr)}</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
