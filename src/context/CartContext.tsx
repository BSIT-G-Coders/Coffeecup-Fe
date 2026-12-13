import React, { createContext, useContext, useMemo, useReducer } from 'react';

import {
  cartReducer,
  EMPTY_CART,
  getCartSummary,
} from '@/lib/core';
import type { CartState, Product } from '@/lib/types';

type CartProduct = Pick<Product, 'id' | 'name' | 'price' | 'image_url'>;

interface CartContextValue {
  cart: CartState;
  itemCount: number;
  subtotalCents: number;
  addItem: (shopId: number, shopName: string, product: CartProduct) => void;
  replaceCartWithItem: (
    shopId: number,
    shopName: string,
    product: CartProduct
  ) => void;
  setQuantity: (productId: number, quantity: number) => void;
  removeItem: (productId: number) => void;
  clearCart: () => void;
  getItemQuantity: (productId: number) => number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, dispatch] = useReducer(cartReducer, EMPTY_CART);

  const summary = useMemo(() => getCartSummary(cart), [cart]);

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      itemCount: summary.itemCount,
      subtotalCents: summary.subtotalCents,
      addItem: (shopId, shopName, product) =>
        dispatch({ type: 'ADD_ITEM', shopId, shopName, product }),
      replaceCartWithItem: (shopId, shopName, product) =>
        dispatch({ type: 'REPLACE_WITH_ITEM', shopId, shopName, product }),
      setQuantity: (productId, quantity) =>
        dispatch({ type: 'SET_QTY', productId, quantity }),
      removeItem: (productId) => dispatch({ type: 'REMOVE_ITEM', productId }),
      clearCart: () => dispatch({ type: 'CLEAR' }),
      getItemQuantity: (productId) =>
        cart.items.find((item) => item.productId === productId)?.quantity ?? 0,
    }),
    [cart, summary]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside CartProvider');
  }
  return ctx;
}
