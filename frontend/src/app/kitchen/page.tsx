'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChefHat,
  Volume2,
  VolumeX,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Flame,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { OrderPriority, OrderStatus, SOCKET_EVENTS } from '@atithi/shared';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/lib/socket';
import { getElapsedMinutes, ORDER_STATUS_META } from '@/lib/format';

interface KdsOrderItem {
  _id: string;
  nameSnapshot: string;
  quantity: number;
  selectedAddOnsSnapshot?: Array<{ name: string }>;
  customizationsSnapshot?: Array<{ groupName: string; optionLabel: string }>;
  specialInstructions?: string;
}

interface KdsOrder {
  _id: string;
  orderNumber: string;
  tableNumber: string;
  customerName: string;
  status: OrderStatus;
  priority: OrderPriority;
  specialInstructions?: string;
  items: KdsOrderItem[];
  createdAt: string;
}

function playKitchenBell() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [784, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.18, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.5);
    });
  } catch {
    // Browser autoplay policy may block audio until first user click
  }
}

export default function KitchenDisplayPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [filterMode, setFilterMode] = useState<'ACTIVE' | 'COMPLETED'>('ACTIVE');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [tick, setTick] = useState(0);
  const [rejectModalOrder, setRejectModalOrder] = useState<KdsOrder | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const isAuthorized = Boolean(
    user &&
      ['SUPER_ADMIN', 'RESTAURANT_ADMIN', 'MANAGER', 'KITCHEN_STAFF'].includes(
        user.roleName
      )
  );

  const loadOrders = useCallback(() => {
    if (!isAuthorized) return;
    const statuses =
      filterMode === 'ACTIVE'
        ? 'NEW,ACCEPTED,PREPARING,READY'
        : 'SERVED,CANCELLED,REJECTED';
    apiRequest<{ items: KdsOrder[] }>(`/orders?status=${statuses}&limit=100`)
      .then((res) => setOrders(res.items))
      .catch(() => null);
  }, [isAuthorized, filterMode]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // Refresh live preparation timer every 30s
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  useSocket({
    rooms: isAuthorized ? [{ event: SOCKET_EVENTS.JOIN_KITCHEN }] : [],
    onEvents: {
      [SOCKET_EVENTS.ORDER_CREATED]: () => {
        if (soundRef.current) playKitchenBell();
        loadOrders();
      },
      [SOCKET_EVENTS.ORDER_STATUS_CHANGED]: () => loadOrders(),
    },
  });

  async function updateStatus(orderId: string, status: OrderStatus, note?: string) {
    await apiRequest(`/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    });
    loadOrders();
  }

  async function updatePriority(order: KdsOrder, priority: OrderPriority) {
    await apiRequest(`/orders/${order._id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: order.status, priority }),
    });
    loadOrders();
  }

  if (authLoading) {
    return <div className="p-16 text-center text-sm">Loading Kitchen Display...</div>;
  }

  if (!isAuthorized) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <div className="rounded-3xl border border-burgundy-800/15 bg-cream-50 p-8 shadow-sm">
          <ChefHat className="mx-auto h-10 w-10 text-burgundy-800" />
          <h1 className="mt-4 font-display text-3xl font-bold text-burgundy-950">
            Kitchen Staff Sign-In Required
          </h1>
          <p className="mt-2 text-sm text-ink-500">
            Only authorized kitchen staff and restaurant managers can access the live KDS queue.
          </p>
          <Link
            href="/staff-login?next=/kitchen"
            className="mt-6 inline-block rounded-full bg-burgundy-800 px-6 py-3 text-xs font-bold text-cream-50"
          >
            Sign In to KDS
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-burgundy-950 text-cream-50">
      {/* Top KDS Bar */}
      <header className="sticky top-0 z-30 border-b border-gold-500/20 bg-burgundy-900 px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-burgundy-800 text-gold-400 ring-1 ring-gold-500/30">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold leading-none text-cream-50">
                Atithi Kitchen Display System
              </h1>
              <p className="text-[11px] text-gold-400">
                Signed in as {user?.name} ({user?.roleName}) · Live Socket.IO Queue
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full bg-burgundy-950 p-1 text-xs">
              <button
                type="button"
                onClick={() => setFilterMode('ACTIVE')}
                className={`rounded-full px-3.5 py-1.5 font-semibold transition ${
                  filterMode === 'ACTIVE'
                    ? 'bg-gold-500 text-burgundy-950'
                    : 'text-cream-200 hover:text-white'
                }`}
              >
                Active Queue
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('COMPLETED')}
                className={`rounded-full px-3.5 py-1.5 font-semibold transition ${
                  filterMode === 'COMPLETED'
                    ? 'bg-gold-500 text-burgundy-950'
                    : 'text-cream-200 hover:text-white'
                }`}
              >
                Completed / History
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playKitchenBell();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/30 bg-burgundy-950 px-3.5 py-2 text-xs font-semibold text-cream-100"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-4 w-4 text-gold-400" /> Chime On
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4 text-rose-400" /> Muted
                </>
              )}
            </button>

            <button
              type="button"
              onClick={loadOrders}
              className="rounded-full border border-gold-500/30 bg-burgundy-950 p-2 text-cream-100 hover:bg-burgundy-800"
              aria-label="Refresh Orders"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1 rounded-full border border-rose-400/30 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-950"
            >
              <LogOut className="h-3.5 w-3.5" /> Exit
            </button>
          </div>
        </div>
      </header>

      {/* Kitchen Orders Grid */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {orders.length === 0 ? (
          <div className="rounded-3xl border border-gold-500/20 bg-burgundy-900/60 p-16 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-gold-400" />
            <h2 className="mt-3 font-display text-3xl font-bold">
              {filterMode === 'ACTIVE' ? 'Kitchen Queue Clear' : 'No Completed Orders Yet'}
            </h2>
            <p className="mt-1 text-xs text-cream-200/70">
              New dine-in table orders appear here instantaneously with a chime alert.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3" data-tick={tick}>
            {orders.map((order) => {
              const elapsed = getElapsedMinutes(order.createdAt);
              const meta = ORDER_STATUS_META[order.status] || {
                label: order.status,
                badgeClass: 'bg-stone-200 text-stone-900',
                kdsBorder: 'border-l-stone-400',
              };
              const isRush = order.priority === OrderPriority.RUSH || elapsed >= 20;

              return (
                <div
                  key={order._id}
                  className={`flex flex-col justify-between rounded-2xl border border-gold-500/20 border-l-8 ${meta.kdsBorder} bg-cream-50 p-5 text-ink-900 shadow-lg`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 border-b border-burgundy-800/10 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-burgundy-900 px-2.5 py-0.5 text-xs font-extrabold text-gold-400">
                            {order.tableNumber}
                          </span>
                          <span className="text-xs font-bold text-ink-500">
                            #{order.orderNumber}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-ink-500">
                          Guest: {order.customerName}
                        </p>
                      </div>

                      <div className="text-right space-y-1">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        <div
                          className={`flex items-center justify-end gap-1 text-xs font-bold ${
                            isRush ? 'text-rose-700' : 'text-ink-500'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          <span>{elapsed}m elapsed</span>
                        </div>
                      </div>
                    </div>

                    {/* Priority Selector */}
                    {filterMode === 'ACTIVE' && (
                      <div className="mt-2.5 flex items-center justify-between text-[11px]">
                        <span className="inline-flex items-center gap-1 font-semibold text-ink-500">
                          <Flame className="h-3.5 w-3.5 text-orange-600" />
                          Priority:
                        </span>
                        <div className="flex gap-1">
                          {[OrderPriority.NORMAL, OrderPriority.HIGH, OrderPriority.RUSH].map(
                            (p) => (
                              <button
                                key={p}
                                type="button"
                                onClick={() => updatePriority(order, p)}
                                className={`rounded px-2 py-0.5 font-bold ${
                                  order.priority === p
                                    ? p === OrderPriority.RUSH
                                      ? 'bg-rose-700 text-white'
                                      : 'bg-burgundy-800 text-cream-50'
                                    : 'bg-cream-200 text-ink-700'
                                }`}
                              >
                                {p}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    )}

                    {/* Items List */}
                    <ul className="mt-3 space-y-2">
                      {order.items.map((item) => (
                        <li
                          key={item._id}
                          className="rounded-xl border border-burgundy-800/10 bg-white px-3 py-2 text-xs"
                        >
                          <div className="flex items-center justify-between font-bold text-burgundy-950">
                            <span>{item.nameSnapshot}</span>
                            <span className="rounded bg-burgundy-100 px-2 py-0.5 text-burgundy-900">
                              × {item.quantity}
                            </span>
                          </div>
                          {item.selectedAddOnsSnapshot && item.selectedAddOnsSnapshot.length > 0 && (
                            <p className="mt-0.5 text-[11px] text-burgundy-700">
                              + {item.selectedAddOnsSnapshot.map((a) => a.name).join(', ')}
                            </p>
                          )}
                          {item.customizationsSnapshot &&
                            item.customizationsSnapshot.length > 0 && (
                              <p className="text-[11px] text-ink-500">
                                {item.customizationsSnapshot
                                  .map((c) => `${c.groupName}: ${c.optionLabel}`)
                                  .join(' · ')}
                              </p>
                            )}
                          {item.specialInstructions && (
                            <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900">
                              Note: {item.specialInstructions}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>

                    {order.specialInstructions && (
                      <div className="mt-3 flex items-start gap-1.5 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs font-semibold text-amber-950">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{order.specialInstructions}</span>
                      </div>
                    )}
                  </div>

                  {/* Status Transition Controls */}
                  {filterMode === 'ACTIVE' && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-burgundy-800/10 pt-3">
                      {order.status === OrderStatus.NEW && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateStatus(order._id, OrderStatus.ACCEPTED)}
                            className="flex-1 rounded-full bg-sky-700 py-2 text-xs font-bold text-white hover:bg-sky-800"
                          >
                            Accept Order
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectModalOrder(order);
                              setRejectReason('');
                            }}
                            className="rounded-full border border-rose-300 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {order.status === OrderStatus.ACCEPTED && (
                        <button
                          type="button"
                          onClick={() => updateStatus(order._id, OrderStatus.PREPARING)}
                          className="w-full rounded-full bg-orange-600 py-2.5 text-xs font-bold text-white hover:bg-orange-700"
                        >
                          Start Preparing
                        </button>
                      )}
                      {order.status === OrderStatus.PREPARING && (
                        <button
                          type="button"
                          onClick={() => updateStatus(order._id, OrderStatus.READY)}
                          className="w-full rounded-full bg-emerald-700 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
                        >
                          Mark Ready to Serve
                        </button>
                      )}
                      {order.status === OrderStatus.READY && (
                        <button
                          type="button"
                          onClick={() => updateStatus(order._id, OrderStatus.SERVED)}
                          className="w-full rounded-full bg-burgundy-800 py-2.5 text-xs font-bold text-cream-50 hover:bg-burgundy-900"
                        >
                          Mark Served
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {rejectModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-cream-50 p-5 text-ink-900 shadow-2xl space-y-3">
            <h3 className="font-display text-xl font-bold text-burgundy-950">
              Reject Order #{rejectModalOrder.orderNumber}
            </h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejection (required)..."
              className="w-full rounded-xl border border-burgundy-800/20 bg-white p-3 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalOrder(null)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-ink-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectReason.trim()}
                onClick={async () => {
                  await updateStatus(
                    rejectModalOrder._id,
                    OrderStatus.REJECTED,
                    rejectReason.trim()
                  );
                  setRejectModalOrder(null);
                }}
                className="rounded-full bg-rose-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
