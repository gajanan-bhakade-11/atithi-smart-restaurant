'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Search, Eye, X } from 'lucide-react';
import { OrderStatus } from '@atithi/shared';
import { apiRequest } from '@/lib/api';
import { formatInr, ORDER_STATUS_META } from '@/lib/format';

interface OrderItemRecord {
  _id: string;
  nameSnapshot: string;
  quantity: number;
  unitPriceSnapshotInr: number;
  lineTotalInr: number;
  specialInstructions?: string;
}

interface OrderRecord {
  _id: string;
  orderNumber: string;
  tableNumber: string;
  customerName: string;
  customerPhone: string;
  status: OrderStatus;
  paymentMethod: string;
  paymentStatus: string;
  subtotalInr: number;
  discountInr: number;
  taxInr: number;
  grandTotalInr: number;
  specialInstructions?: string;
  items: OrderItemRecord[];
  createdAt: string;
}

export function AdminOrdersTab({ refreshTrigger }: { refreshTrigger: number }) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [actionNote, setActionNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(() => {
    const qs = new URLSearchParams({ limit: '50' });
    if (search.trim()) qs.set('q', search.trim());
    if (statusFilter) qs.set('status', statusFilter);
    if (fromDate) qs.set('from', fromDate);
    if (toDate) qs.set('to', toDate);

    apiRequest<{ items: OrderRecord[] }>(`/orders?${qs.toString()}`)
      .then((res) => setOrders(res.items))
      .catch(() => null);
  }, [search, statusFilter, fromDate, toDate]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders, refreshTrigger]);

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus, note?: string) {
    setError(null);
    try {
      await apiRequest(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, note }),
      });
      setSelectedOrder(null);
      setActionNote('');
      loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3 rounded-2xl border border-burgundy-800/10 bg-white p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, table, guest, phone..."
            className="w-full rounded-xl border border-burgundy-800/15 py-2 pl-9 pr-3 text-xs focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs font-medium"
        >
          <option value="">All Statuses</option>
          {Object.values(OrderStatus).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
        />
      </div>

      {error && (
        <p className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs text-rose-800">
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-burgundy-800/10 bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-burgundy-800/10 bg-cream-100 text-[11px] font-bold uppercase text-burgundy-900">
            <tr>
              <th className="px-4 py-3">Order #</th>
              <th className="px-4 py-3">Table</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-burgundy-800/10">
            {orders.map((o) => {
              const meta = ORDER_STATUS_META[o.status];
              return (
                <tr key={o._id} className="hover:bg-cream-50">
                  <td className="px-4 py-3 font-bold text-burgundy-950">{o.orderNumber}</td>
                  <td className="px-4 py-3 font-semibold">{o.tableNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink-900">{o.customerName}</div>
                    <div className="text-ink-500">{o.customerPhone}</div>
                  </td>
                  <td className="px-4 py-3">{o.items.length} dishes</td>
                  <td className="px-4 py-3 font-bold text-burgundy-900">
                    {formatInr(o.grandTotalInr)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{o.paymentStatus}</div>
                    <div className="text-[11px] text-ink-500">{o.paymentMethod}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        meta?.badgeClass || ''
                      }`}
                    >
                      {meta?.label || o.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(o)}
                      className="inline-flex items-center gap-1 rounded-full border border-burgundy-800/20 px-3 py-1 font-semibold text-burgundy-900 hover:bg-cream-200"
                    >
                      <Eye className="h-3.5 w-3.5" /> Manage
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-cream-50 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-burgundy-800/10 pb-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-burgundy-950">
                  Order #{selectedOrder.orderNumber}
                </h3>
                <p className="text-xs text-ink-500">
                  Table {selectedOrder.tableNumber} · {selectedOrder.customerName} (
                  {selectedOrder.customerPhone})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-full p-1 hover:bg-cream-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 rounded-2xl bg-white p-4 text-xs">
              {selectedOrder.items.map((item) => (
                <div key={item._id} className="flex justify-between">
                  <span>
                    {item.quantity} × {item.nameSnapshot}
                  </span>
                  <span className="font-bold">{formatInr(item.lineTotalInr)}</span>
                </div>
              ))}
              <div className="border-t pt-2 flex justify-between font-bold text-sm text-burgundy-900">
                <span>Grand Total</span>
                <span>{formatInr(selectedOrder.grandTotalInr)}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-700 mb-1">
                Status / Rejection / Cancellation Note
              </label>
              <input
                type="text"
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="Required for rejection or optional note..."
                className="w-full rounded-xl border border-burgundy-800/20 bg-white px-3 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedOrder.status === OrderStatus.NEW && (
                <>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(selectedOrder._id, OrderStatus.ACCEPTED)}
                    className="rounded-full bg-sky-700 px-4 py-2 text-xs font-bold text-white"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusChange(selectedOrder._id, OrderStatus.REJECTED, actionNote)
                    }
                    className="rounded-full bg-rose-700 px-4 py-2 text-xs font-bold text-white"
                  >
                    Reject
                  </button>
                </>
              )}
              {selectedOrder.status === OrderStatus.ACCEPTED && (
                <button
                  type="button"
                  onClick={() => handleStatusChange(selectedOrder._id, OrderStatus.PREPARING)}
                  className="rounded-full bg-orange-600 px-4 py-2 text-xs font-bold text-white"
                >
                  Preparing
                </button>
              )}
              {selectedOrder.status === OrderStatus.PREPARING && (
                <button
                  type="button"
                  onClick={() => handleStatusChange(selectedOrder._id, OrderStatus.READY)}
                  className="rounded-full bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
                >
                  Ready
                </button>
              )}
              {selectedOrder.status === OrderStatus.READY && (
                <button
                  type="button"
                  onClick={() => handleStatusChange(selectedOrder._id, OrderStatus.SERVED)}
                  className="rounded-full bg-burgundy-800 px-4 py-2 text-xs font-bold text-cream-50"
                >
                  Served
                </button>
              )}
              {[OrderStatus.NEW, OrderStatus.ACCEPTED, OrderStatus.PREPARING].includes(
                selectedOrder.status
              ) && (
                <button
                  type="button"
                  onClick={() =>
                    handleStatusChange(
                      selectedOrder._id,
                      OrderStatus.CANCELLED,
                      actionNote || 'Cancelled by Admin'
                    )
                  }
                  className="rounded-full border border-rose-300 px-4 py-2 text-xs font-semibold text-rose-800"
                >
                  Cancel Order
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
