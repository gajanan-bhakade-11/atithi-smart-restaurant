'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getOrCreateSessionId } from '@/lib/api';

export interface CartItemClient {
  _id: string;
  foodItemId: string;
  name: string;
  imageUrl?: string;
  isVeg: boolean;
  unitPriceInr: number;
  quantity: number;
  selectedAddOns: Array<{ addOnId: string; name: string; priceInr: number }>;
  customizations: Array<{ groupName: string; optionLabel: string; extraPriceInr: number }>;
  specialInstructions?: string;
  itemTotalInr: number;
}

export interface CartState {
  sessionId: string;
  tableNumber?: string | null;
  items: CartItemClient[];
  couponCode?: string | null;
  discountInr: number;
  subtotalInr: number;
  taxRatePercent: number;
  taxInr: number;
  serviceChargeInr: number;
  grandTotalInr: number;
}

interface TableSession {
  tableNumber: string;
  qrToken: string;
  displayName?: string;
  zone?: string;
}

interface CartContextValue {
  cart: CartState | null;
  loading: boolean;
  tableSession: TableSession | null;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  setTableSession: (session: TableSession | null) => void;
  refreshCart: () => Promise<void>;
  addToCart: (payload: {
    foodItemId: string;
    quantity?: number;
    selectedAddOnIds?: string[];
    customizations?: Array<{ groupName: string; optionLabel: string }>;
    specialInstructions?: string;
  }) => Promise<void>;
  updateItemQuantity: (itemId: string, quantity: number, specialInstructions?: string) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  applyCoupon: (couponCode: string | null) => Promise<void>;
  clearCart: () => Promise<void>;
  itemCount: number;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartState | null>(null);
  const [loading, setLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tableSession, setTableSessionState] = useState<TableSession | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = localStorage.getItem('atithi_table_session');
    if (saved) {
      try {
        setTableSessionState(JSON.parse(saved));
      } catch {
        localStorage.removeItem('atithi_table_session');
      }
    }
  }, []);

  const setTableSession = useCallback((session: TableSession | null) => {
    setTableSessionState(session);
    if (typeof window !== 'undefined') {
      if (session) {
        localStorage.setItem('atithi_table_session', JSON.stringify(session));
      } else {
        localStorage.removeItem('atithi_table_session');
      }
    }
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const sid = getOrCreateSessionId();
      const data = await apiRequest<CartState>(`/cart?sessionId=${encodeURIComponent(sid)}`);
      setCart(data);
    } catch {
      // Backend might be booting; leave cart gracefully null
    }
  }, []);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addToCart = useCallback(
    async (payload: {
      foodItemId: string;
      quantity?: number;
      selectedAddOnIds?: string[];
      customizations?: Array<{ groupName: string; optionLabel: string }>;
      specialInstructions?: string;
    }) => {
      setLoading(true);
      try {
        const sid = getOrCreateSessionId();
        const data = await apiRequest<CartState>('/cart/items', {
          method: 'POST',
          body: JSON.stringify({
            sessionId: sid,
            tableNumber: tableSession?.tableNumber,
            qrToken: tableSession?.qrToken,
            ...payload,
          }),
        });
        setCart(data);
      } finally {
        setLoading(false);
      }
    },
    [tableSession]
  );

  const updateItemQuantity = useCallback(
    async (itemId: string, quantity: number, specialInstructions?: string) => {
      setLoading(true);
      try {
        const data = await apiRequest<CartState>(`/cart/items/${itemId}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity, specialInstructions }),
        });
        setCart(data);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const removeItem = useCallback(async (itemId: string) => {
    setLoading(true);
    try {
      const data = await apiRequest<CartState>(`/cart/items/${itemId}`, {
        method: 'DELETE',
      });
      setCart(data);
    } finally {
      setLoading(false);
    }
  }, []);

  const applyCoupon = useCallback(async (couponCode: string | null) => {
    setLoading(true);
    try {
      const data = await apiRequest<CartState>('/cart/coupon', {
        method: 'POST',
        body: JSON.stringify({ couponCode }),
      });
      setCart(data);
    } finally {
      setLoading(false);
    }
  }, []);

  const clearCart = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<CartState>('/cart', { method: 'DELETE' });
      setCart(data);
    } finally {
      setLoading(false);
    }
  }, []);

  const itemCount = (cart?.items || []).reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        tableSession,
        drawerOpen,
        setDrawerOpen,
        setTableSession,
        refreshCart,
        addToCart,
        updateItemQuantity,
        removeItem,
        applyCoupon,
        clearCart,
        itemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
