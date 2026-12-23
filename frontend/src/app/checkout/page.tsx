'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CreditCard,
  Wallet,
  QrCode,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { PaymentMethod } from '@atithi/shared';
import { apiRequest, getOrCreateSessionId } from '@/lib/api';
import { useCart } from '@/context/CartContext';
import { formatInr } from '@/lib/format';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, tableSession, refreshCart } = useCart();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.ONLINE);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Test-mode Razorpay modal state when live credentials are not configured
  const [testModal, setTestModal] = useState<{
    orderId: string;
    orderNumber: string;
    trackingToken: string;
    razorpayOrderId: string;
    amountInr: number;
  } | null>(null);

  const items = cart?.items || [];

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!tableSession) {
      setError('No verified dining table linked. Please scan your table QR code first.');
      return;
    }
    if (items.length === 0) {
      setError('Your cart is empty.');
      return;
    }

    setSubmitting(true);
    try {
      const sid = getOrCreateSessionId();
      const orderRes = await apiRequest<{
        order: {
          _id: string;
          orderNumber: string;
          trackingToken: string;
          grandTotalInr: number;
        };
      }>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: sid,
          tableNumber: tableSession.tableNumber,
          qrToken: tableSession.qrToken,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          paymentMethod,
          specialInstructions: specialInstructions.trim() || undefined,
          couponCode: cart?.couponCode || null,
        }),
      });

      const createdOrder = orderRes.order;
      await refreshCart();

      if (paymentMethod === PaymentMethod.PAY_AT_COUNTER) {
        router.push(
          `/track/${createdOrder.orderNumber}?t=${encodeURIComponent(
            createdOrder.trackingToken
          )}`
        );
        return;
      }

      // Create Razorpay gateway order on backend
      const rzpRes = await apiRequest<{
        razorpayOrderId: string;
        amountPaise: number;
        amountInr: number;
        currency: string;
        keyId: string;
        mode: 'TEST' | 'LIVE';
        isSimulatedTestGateway: boolean;
      }>('/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({
          orderId: createdOrder._id,
          trackingToken: createdOrder.trackingToken,
        }),
      });

      if (rzpRes.isSimulatedTestGateway) {
        setTestModal({
          orderId: createdOrder._id,
          orderNumber: createdOrder.orderNumber,
          trackingToken: createdOrder.trackingToken,
          razorpayOrderId: rzpRes.razorpayOrderId,
          amountInr: rzpRes.amountInr,
        });
        setSubmitting(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay checkout SDK. Check network connectivity.');
      }

      const rzp = new window.Razorpay({
        key: rzpRes.keyId,
        amount: rzpRes.amountPaise,
        currency: rzpRes.currency,
        name: 'Atithi Restaurant, Latur',
        description: `Table ${tableSession.tableNumber} · Order ${createdOrder.orderNumber}`,
        order_id: rzpRes.razorpayOrderId,
        prefill: {
          name: customerName.trim(),
          contact: customerPhone.trim(),
        },
        theme: { color: '#5C0A1E' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          await apiRequest('/payments/verify', {
            method: 'POST',
            body: JSON.stringify({
              orderId: createdOrder._id,
              trackingToken: createdOrder.trackingToken,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          });
          router.push(
            `/track/${createdOrder.orderNumber}?t=${encodeURIComponent(
              createdOrder.trackingToken
            )}`
          );
        },
        modal: {
          ondismiss: async () => {
            await apiRequest('/payments/failed', {
              method: 'POST',
              body: JSON.stringify({
                orderId: createdOrder._id,
                trackingToken: createdOrder.trackingToken,
                reason: 'Customer dismissed Razorpay modal',
                cancelled: true,
              }),
            }).catch(() => null);
            router.push(
              `/track/${createdOrder.orderNumber}?t=${encodeURIComponent(
                createdOrder.trackingToken
              )}`
            );
          },
        },
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTestGatewayAction(outcome: 'success' | 'fail' | 'cancel') {
    if (!testModal) return;
    setSubmitting(true);
    try {
      if (outcome === 'success') {
        await apiRequest('/payments/test-complete', {
          method: 'POST',
          body: JSON.stringify({
            orderId: testModal.orderId,
            trackingToken: testModal.trackingToken,
            razorpayOrderId: testModal.razorpayOrderId,
          }),
        });
      } else {
        await apiRequest('/payments/failed', {
          method: 'POST',
          body: JSON.stringify({
            orderId: testModal.orderId,
            trackingToken: testModal.trackingToken,
            reason:
              outcome === 'cancel'
                ? 'Customer cancelled test payment'
                : 'Simulated test payment failure',
            cancelled: outcome === 'cancel',
          }),
        });
      }
      router.push(
        `/track/${testModal.orderNumber}?t=${encodeURIComponent(testModal.trackingToken)}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test payment error');
      setTestModal(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-burgundy-700">
          Dine-In Checkout
        </p>
        <h1 className="mt-1 font-display text-4xl font-bold text-burgundy-950">
          Confirm Your Order
        </h1>
      </div>

      {!tableSession && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <QrCode className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Table QR Verification Required</p>
            <p className="mt-1 text-xs">
              To ensure accurate table service and prevent unauthorized orders, please scan the QR code on your dining table (or open a verified table QR link from the Admin Table Manager).
            </p>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-3xl border border-burgundy-800/15 bg-cream-50 p-10 text-center">
          <h2 className="font-display text-2xl font-bold text-burgundy-950">
            Your cart is empty
          </h2>
          <p className="mt-2 text-sm text-ink-500">
            Add dishes from our digital menu before checking out.
          </p>
          <Link
            href="/menu"
            className="mt-5 inline-block rounded-full bg-burgundy-800 px-6 py-2.5 text-sm font-semibold text-cream-50"
          >
            Browse Digital Menu
          </Link>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          <form onSubmit={handlePlaceOrder} className="lg:col-span-7 space-y-6">
            <div className="rounded-3xl border border-burgundy-800/10 bg-cream-50 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-burgundy-800/10 pb-3">
                <h2 className="font-display text-2xl font-bold text-burgundy-950">
                  Guest & Table Details
                </h2>
                {tableSession && (
                  <span className="rounded-full bg-burgundy-900 px-3 py-1 text-xs font-semibold text-gold-400">
                    {tableSession.displayName || tableSession.tableNumber}
                  </span>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink-700 mb-1">
                    Guest Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g., Aarav Patil"
                    className="w-full rounded-xl border border-burgundy-800/15 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-700 mb-1">
                    Mobile Number (for order & receipt alerts) *
                  </label>
                  <input
                    required
                    type="tel"
                    pattern="[0-9+\-\s]{8,16}"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g., 9876543210"
                    className="w-full rounded-xl border border-burgundy-800/15 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-700 mb-1">
                  Order Notes for Kitchen (optional)
                </label>
                <textarea
                  rows={2}
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Serve starters first, allergy notes, etc."
                  className="w-full rounded-xl border border-burgundy-800/15 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-700 focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-3xl border border-burgundy-800/10 bg-cream-50 p-6 shadow-xs space-y-4">
              <h2 className="font-display text-2xl font-bold text-burgundy-950">
                Select Payment Method
              </h2>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod(PaymentMethod.ONLINE)}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    paymentMethod === PaymentMethod.ONLINE
                      ? 'border-burgundy-800 bg-burgundy-900 text-cream-50 shadow-sm'
                      : 'border-burgundy-800/15 bg-white text-ink-900'
                  }`}
                >
                  <CreditCard
                    className={`h-5 w-5 shrink-0 mt-0.5 ${
                      paymentMethod === PaymentMethod.ONLINE
                        ? 'text-gold-400'
                        : 'text-burgundy-800'
                    }`}
                  />
                  <div>
                    <div className="text-sm font-bold">Pay Online (Razorpay)</div>
                    <div
                      className={`mt-0.5 text-xs ${
                        paymentMethod === PaymentMethod.ONLINE
                          ? 'text-cream-200/80'
                          : 'text-ink-500'
                      }`}
                    >
                      UPI, Credit/Debit Cards, Netbanking
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod(PaymentMethod.PAY_AT_COUNTER)}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    paymentMethod === PaymentMethod.PAY_AT_COUNTER
                      ? 'border-burgundy-800 bg-burgundy-900 text-cream-50 shadow-sm'
                      : 'border-burgundy-800/15 bg-white text-ink-900'
                  }`}
                >
                  <Wallet
                    className={`h-5 w-5 shrink-0 mt-0.5 ${
                      paymentMethod === PaymentMethod.PAY_AT_COUNTER
                        ? 'text-gold-400'
                        : 'text-burgundy-800'
                    }`}
                  />
                  <div>
                    <div className="text-sm font-bold">Pay at Counter</div>
                    <div
                      className={`mt-0.5 text-xs ${
                        paymentMethod === PaymentMethod.PAY_AT_COUNTER
                          ? 'text-cream-200/80'
                          : 'text-ink-500'
                      }`}
                    >
                      Settle cash/UPI directly with our cashier
                    </div>
                  </div>
                </button>
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !tableSession}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-burgundy-800 py-3.5 text-sm font-bold text-cream-50 shadow-md transition hover:bg-burgundy-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4 text-gold-400" />
                {submitting
                  ? 'Creating Order...'
                  : paymentMethod === PaymentMethod.ONLINE
                    ? `Place Order & Pay ${formatInr(cart?.grandTotalInr || 0)}`
                    : `Confirm Order (${formatInr(cart?.grandTotalInr || 0)})`}
              </button>
            </div>
          </form>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-3xl border border-burgundy-800/15 bg-cream-50 p-6 shadow-sm space-y-4">
              <h2 className="font-display text-2xl font-bold text-burgundy-950">
                Order Summary
              </h2>
              <div className="space-y-3 border-b border-burgundy-800/10 pb-4">
                {items.map((item) => (
                  <div key={item._id} className="flex justify-between gap-2 text-sm">
                    <div>
                      <span className="font-semibold text-ink-900">
                        {item.quantity} × {item.name}
                      </span>
                      {item.selectedAddOns.length > 0 && (
                        <p className="text-[11px] text-ink-500">
                          + {item.selectedAddOns.map((a) => a.name).join(', ')}
                        </p>
                      )}
                    </div>
                    <span className="font-semibold text-burgundy-900">
                      {formatInr(item.itemTotalInr)}
                    </span>
                  </div>
                ))}
              </div>

              {cart && (
                <div className="space-y-2 text-sm text-ink-700">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatInr(cart.subtotalInr)}</span>
                  </div>
                  {cart.discountInr > 0 && (
                    <div className="flex justify-between text-emerald-700 font-medium">
                      <span>Discount ({cart.couponCode})</span>
                      <span>- {formatInr(cart.discountInr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>GST ({cart.taxRatePercent}%)</span>
                    <span>{formatInr(cart.taxInr)}</span>
                  </div>
                  <div className="flex justify-between border-t border-burgundy-800/15 pt-3 text-lg font-bold text-burgundy-950">
                    <span>Total Payable</span>
                    <span>{formatInr(cart.grandTotalInr)}</span>
                  </div>
                  <p className="text-[11px] text-ink-500">
                    All totals and taxes are re-verified on the backend before billing.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Razorpay Sandbox Test-Mode Checkout Modal */}
      {testModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-burgundy-950/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-gold-500/40 bg-cream-50 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-burgundy-800/10 pb-3">
              <div>
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900">
                  Razorpay Test Mode
                </span>
                <h3 className="mt-1 font-display text-2xl font-bold text-burgundy-950">
                  Atithi Payment Gateway
                </h3>
              </div>
              <div className="text-right">
                <div className="text-xs text-ink-500">Order {testModal.orderNumber}</div>
                <div className="text-lg font-bold text-burgundy-900">
                  {formatInr(testModal.amountInr)}
                </div>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-ink-700">
              Live Razorpay API keys are not configured in `.env`, so the platform is running in safe <strong>Test-Mode Verification</strong>. Simulate a payment outcome below — cryptographic HMAC-SHA256 signature verification will run on the backend.
            </p>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleTestGatewayAction('success')}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-700 py-3 text-xs font-bold text-white hover:bg-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4" />
                Complete Verified Test Payment (UPI / Card)
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleTestGatewayAction('fail')}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-rose-300 bg-rose-50 py-2.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
              >
                <XCircle className="h-4 w-4" />
                Simulate Payment Failure
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleTestGatewayAction('cancel')}
                className="w-full rounded-full py-2 text-xs font-medium text-ink-500 hover:text-ink-900"
              >
                Cancel & Return to Order Tracking
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
