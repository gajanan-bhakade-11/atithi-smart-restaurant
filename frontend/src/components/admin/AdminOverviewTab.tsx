'use client';

import React, { useEffect, useState } from 'react';
import {
  ShoppingBag,
  IndianRupee,
  Clock,
  CheckCircle2,
  XCircle,
  TrendingUp,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { formatInr, formatTimeAgo } from '@/lib/format';

interface OverviewData {
  todaysOrders: number;
  totalSalesInr: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  averageOrderValueInr: number;
  bestSellingDishes: Array<{
    _id: string;
    name: string;
    totalQuantity: number;
    totalRevenueInr: number;
  }>;
  recentTransactions: Array<{
    _id: string;
    orderNumber: string;
    gateway: string;
    mode: string;
    amountInr: number;
    status: string;
    transactionId?: string;
    razorpayPaymentId?: string;
    createdAt: string;
  }>;
}

export function AdminOverviewTab({ refreshTrigger }: { refreshTrigger: number }) {
  const [data, setData] = useState<OverviewData | null>(null);

  useEffect(() => {
    apiRequest<OverviewData>('/analytics/overview')
      .then(setData)
      .catch(() => null);
  }, [refreshTrigger]);

  if (!data) {
    return <div className="py-12 text-center text-sm text-ink-500">Loading analytics...</div>;
  }

  const metrics = [
    { label: "Today's Orders", value: data.todaysOrders, icon: ShoppingBag, tone: 'text-burgundy-800' },
    { label: 'Total Sales', value: formatInr(data.totalSalesInr), icon: IndianRupee, tone: 'text-emerald-700' },
    { label: 'Pending Orders', value: data.pendingOrders, icon: Clock, tone: 'text-amber-700' },
    { label: 'Completed Orders', value: data.completedOrders, icon: CheckCircle2, tone: 'text-emerald-700' },
    { label: 'Cancelled / Rejected', value: data.cancelledOrders, icon: XCircle, tone: 'text-rose-700' },
    { label: 'Avg Order Value', value: formatInr(data.averageOrderValueInr), icon: TrendingUp, tone: 'text-burgundy-800' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="flex items-center justify-between rounded-2xl border border-burgundy-800/10 bg-white p-5 shadow-xs"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                {m.label}
              </p>
              <p className="mt-1.5 font-display text-3xl font-bold text-burgundy-950">
                {m.value}
              </p>
            </div>
            <div className={`rounded-xl bg-cream-100 p-3 ${m.tone}`}>
              <m.icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-burgundy-800/10 bg-white p-5 shadow-xs">
          <h3 className="font-display text-xl font-bold text-burgundy-950">
            Best-Selling Dishes
          </h3>
          {data.bestSellingDishes.length === 0 ? (
            <p className="mt-4 text-xs text-ink-500">No dish sales recorded yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-burgundy-800/10 text-sm">
              {data.bestSellingDishes.map((d) => (
                <div key={d._id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-ink-900">{d.name}</p>
                    <p className="text-xs text-ink-500">{d.totalQuantity} units ordered</p>
                  </div>
                  <span className="font-bold text-burgundy-900">
                    {formatInr(d.totalRevenueInr)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-burgundy-800/10 bg-white p-5 shadow-xs">
          <h3 className="font-display text-xl font-bold text-burgundy-950">
            Recent Transactions
          </h3>
          {data.recentTransactions.length === 0 ? (
            <p className="mt-4 text-xs text-ink-500">No payment transactions recorded yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-burgundy-800/10 text-sm">
              {data.recentTransactions.map((tx) => (
                <div key={tx._id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-ink-900">
                      #{tx.orderNumber} · {tx.gateway} ({tx.mode})
                    </p>
                    <p className="text-xs text-ink-500">
                      {tx.transactionId || tx.razorpayPaymentId || 'Awaiting settlement'} ·{' '}
                      {formatTimeAgo(tx.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-burgundy-900">
                      {formatInr(tx.amountInr)}
                    </div>
                    <span className="text-[11px] font-semibold text-ink-500">{tx.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
