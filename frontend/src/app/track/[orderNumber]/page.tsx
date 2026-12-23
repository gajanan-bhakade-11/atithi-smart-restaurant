'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  ChefHat,
  Utensils,
  BellRing,
  Star,
  AlertTriangle,
  Receipt,
} from 'lucide-react';
import { SOCKET_EVENTS } from '@atithi/shared';
import { apiRequest } from '@/lib/api';
import { useSocket } from '@/lib/socket';
import { formatInr, ORDER_STATUS_META } from '@/lib/format';

interface TrackResponse {
  order: {
    _id: string;
    orderNumber: string;
    trackingToken: string;
    tableNumber: string;
    customerName: string;
    status: string;
    paymentMethod: string;
    paymentStatus: string;
    subtotalInr: number;
    discountInr: number;
    taxInr: number;
    grandTotalInr: number;
    estimatedPrepMins: number;
    rejectionReason?: string;
    cancellationReason?: string;
    feedbackEligible: boolean;
    reviewSubmitted: boolean;
    items: Array<{
      _id: string;
      nameSnapshot: string;
      quantity: number;
      lineTotalInr: number;
      specialInstructions?: string;
    }>;
    createdAt: string;
  };
  payment?: {
    gateway: string;
    status: string;
    transactionId?: string;
    razorpayPaymentId?: string;
  } | null;
  journey: Array<{
    status: string;
    label: string;
    completed: boolean;
    current: boolean;
  }>;
}

const STEP_ICONS = [Receipt, CheckCircle2, ChefHat, BellRing, Utensils];

function OrderTrackingContent() {
  const params = useParams<{ orderNumber: string }>();
  const searchParams = useSearchParams();
  const orderNumber = (params.orderNumber || '').toUpperCase();
  const token = searchParams.get('t') || '';

  const [data, setData] = useState<TrackResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(() => {
    apiRequest<TrackResponse>(
      `/orders/track/${encodeURIComponent(orderNumber)}?t=${encodeURIComponent(token)}`
    )
      .then(setData)
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load order tracking');
      });
  }, [orderNumber, token]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  useSocket({
    rooms: [{ event: SOCKET_EVENTS.JOIN_ORDER, payload: orderNumber }],
    onEvents: {
      [SOCKET_EVENTS.ORDER_STATUS_CHANGED]: () => loadOrder(),
      [SOCKET_EVENTS.PAYMENT_UPDATED]: () => loadOrder(),
    },
  });

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-rose-300 bg-white p-8 shadow-sm">
          <AlertTriangle className="mx-auto h-10 w-10 text-rose-600" />
          <h1 className="mt-4 font-display text-3xl font-bold text-burgundy-950">
            Tracking Unavailable
          </h1>
          <p className="mt-2 text-sm text-ink-700">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center text-sm text-ink-500">
        Loading live status for Order {orderNumber}...
      </div>
    );
  }

  const { order, payment, journey } = data;
  const statusMeta = ORDER_STATUS_META[order.status] || {
    label: order.status,
    badgeClass: 'bg-stone-100 text-stone-900 border-stone-300',
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="rounded-3xl bg-burgundy-900 p-6 text-cream-50 shadow-md sm:flex sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">
            Live Order Tracking · Table {order.tableNumber}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">
            Order #{order.orderNumber}
          </h1>
          <p className="mt-1 text-xs text-cream-200/80">
            Guest: {order.customerName} · Estimated Prep Time: ~{order.estimatedPrepMins} mins
          </p>
        </div>

        <div className="mt-4 sm:mt-0 text-left sm:text-right space-y-1.5">
          <span
            className={`inline-block rounded-full border px-3.5 py-1 text-xs font-bold ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
          <div className="text-xs text-cream-200">
            Payment: <strong>{order.paymentStatus}</strong> ({order.paymentMethod.replace(/_/g, ' ')})
          </div>
        </div>
      </div>

      {/* Order Journey Stepper */}
      {order.status === 'REJECTED' || order.status === 'CANCELLED' ? (
        <div className="rounded-3xl border border-rose-300 bg-rose-50 p-6 text-rose-900">
          <h2 className="font-display text-2xl font-bold">Order {statusMeta.label}</h2>
          <p className="mt-1 text-sm">
            Reason: {order.rejectionReason || order.cancellationReason || 'Updated by staff'}
          </p>
        </div>
      ) : (
        <div className="rounded-3xl border border-burgundy-800/10 bg-cream-50 p-6 shadow-xs">
          <h2 className="font-display text-2xl font-bold text-burgundy-950">
            Kitchen Journey
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-5">
            {journey.map((step, idx) => {
              const Icon = STEP_ICONS[idx] || Clock;
              return (
                <div
                  key={step.status}
                  className={`flex flex-col items-center rounded-2xl border p-4 text-center transition ${
                    step.current
                      ? 'border-burgundy-800 bg-burgundy-900 text-cream-50 shadow-md'
                      : step.completed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-burgundy-800/10 bg-white text-ink-500'
                  }`}
                >
                  <Icon
                    className={`h-6 w-6 ${
                      step.current
                        ? 'text-gold-400'
                        : step.completed
                          ? 'text-emerald-700'
                          : 'text-ink-500/50'
                    }`}
                  />
                  <span className="mt-2.5 text-xs font-bold">{step.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Feedback Callout once Served */}
      {order.status === 'SERVED' && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-gold-500/40 bg-burgundy-950 p-6 text-cream-50 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-gold-400 text-xs font-bold uppercase tracking-wider">
              <Star className="h-4 w-4 fill-gold-400" /> Meal Served
            </div>
            <h3 className="mt-1 font-display text-2xl font-bold">
              {order.reviewSubmitted
                ? 'Thank you for sharing your review!'
                : 'How was your meal at Atithi?'}
            </h3>
            <p className="mt-1 text-xs text-cream-200/80">
              {order.reviewSubmitted
                ? 'Your honest feedback has been recorded for our kitchen and management team.'
                : 'Share your honest rating on food quality, taste, service, and cleanliness.'}
            </p>
          </div>
          {!order.reviewSubmitted && (
            <Link
              href={`/feedback/${order.orderNumber}?t=${encodeURIComponent(order.trackingToken)}`}
              className="shrink-0 rounded-full bg-gold-500 px-6 py-3 text-xs font-bold text-burgundy-950 hover:bg-gold-400"
            >
              Rate Your Experience →
            </Link>
          )}
        </div>
      )}

      {/* Ordered Items & Receipt Summary */}
      <div className="rounded-3xl border border-burgundy-800/10 bg-cream-50 p-6 shadow-xs space-y-4">
        <h2 className="font-display text-2xl font-bold text-burgundy-950">
          Digital Bill & Items
        </h2>
        <div className="space-y-2.5 border-b border-burgundy-800/10 pb-4">
          {order.items.map((item) => (
            <div key={item._id} className="flex justify-between text-sm">
              <div>
                <span className="font-semibold text-ink-900">
                  {item.quantity} × {item.nameSnapshot}
                </span>
                {item.specialInstructions && (
                  <p className="text-xs italic text-ink-500">“{item.specialInstructions}”</p>
                )}
              </div>
              <span className="font-semibold text-burgundy-900">
                {formatInr(item.lineTotalInr)}
              </span>
            </div>
          ))}
        </div>
        <div className="space-y-1.5 text-sm text-ink-700">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatInr(order.subtotalInr)}</span>
          </div>
          {order.discountInr > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount</span>
              <span>- {formatInr(order.discountInr)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>GST</span>
            <span>{formatInr(order.taxInr)}</span>
          </div>
          <div className="flex justify-between border-t border-burgundy-800/10 pt-2 text-base font-bold text-burgundy-950">
            <span>Grand Total</span>
            <span>{formatInr(order.grandTotalInr)}</span>
          </div>
          {payment?.transactionId && (
            <p className="pt-1 text-xs text-ink-500">
              Transaction Reference: <strong>{payment.transactionId}</strong>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm">Loading Order Status...</div>}>
      <OrderTrackingContent />
    </Suspense>
  );
}
