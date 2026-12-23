"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { CartItem } from "@/types/database";

interface CartContextValue {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (variantId: string, productName: string) => void;
  updateQuantity: (variantId: string, productName: string, quantity: number) => void;
  clearCart: () => void;
  total: number;
  count: number;
  bundleDiscount: number;
}

// Multi-buy deal: 1 pair $25, any 3 pairs $50 (every extra group of 3 is another
// $50, left-over pairs are $25 each). Applied as a discount against the cart total,
// and never more than the cart total, so cheaper pairs are never pushed up in price.
// The value flows through cart, checkout and the Stripe amount as `bundleDiscount`.
export const DEAL_SINGLE_CENTS = 2500;
export const DEAL_TRIPLE_CENTS = 5000;
function calcBundleDiscount(pairs: number, total: number): number {
  const dealTotal = Math.floor(pairs / 3) * DEAL_TRIPLE_CENTS + (pairs % 3) * DEAL_SINGLE_CENTS;
  return Math.max(0, total - dealTotal);
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("n25_cart");
      if (stored) setItems(JSON.parse(stored));
    } catch {}
  }, []);

  useEffect(() => {
    localStorage.setItem("n25_cart", JSON.stringify(items));
  }, [items]);

  const addItem = useCallback((newItem: CartItem) => {
    setItems((prev) => {
      const existing = prev.find(
        (i) => i.variantId === newItem.variantId && i.productName === newItem.productName
      );
      if (existing) {
        return prev.map((i) =>
          i.variantId === newItem.variantId && i.productName === newItem.productName
            ? { ...i, quantity: i.quantity + newItem.quantity }
            : i
        );
      }
      return [...prev, newItem];
    });
  }, []);

  const removeItem = useCallback((variantId: string, productName: string) => {
    setItems((prev) => prev.filter((i) => !(i.variantId === variantId && i.productName === productName)));
  }, []);

  const updateQuantity = useCallback((variantId: string, productName: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(variantId, productName);
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.variantId === variantId && i.productName === productName ? { ...i, quantity } : i
      )
    );
  }, [removeItem]);

  const clearCart = useCallback(() => setItems([]), []);

  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const count = items.reduce((sum, i) => sum + i.quantity, 0);
  const bundleDiscount = calcBundleDiscount(count, total);

  return (
    <CartContext.Provider value={{ items, addItem, removeItem, updateQuantity, clearCart, total, count, bundleDiscount }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
