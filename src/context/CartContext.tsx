import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useState,
} from 'react';

import type { PickupWindow } from '@/lib/checkout';
import {
  cartReducer,
  EMPTY_CART,
  getCartSummary,
} from '@/lib/core';
import type { CartItem, CartState, Product } from '@/lib/types';

type CartProduct = Pick<Product, 'id' | 'name' | 'price' | 'image_url'>;

interface CartContextValue {
  cart: CartState;
  itemCount: number;
  subtotalCents: number;
  notes: string;
  pickupWindow: PickupWindow;
  setNotes: (notes: string) => void;
  setPickupWindow: (window: PickupWindow) => void;
  addItem: (shopId: number, shopName: string, product: CartProduct) => void;
  replaceCartWithItem: (
    shopId: number,
    shopName: string,
    product: CartProduct
  ) => void;
  setQuantity: (productId: number, quantity: number) => void;
  removeItem: (productId: number) => void;
  restoreItem: (shopId: number, shopName: string, item: CartItem) => void;
  clearCart: () => void;
  getItemQuantity: (productId: number) => number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, dispatch] = useReducer(cartReducer, EMPTY_CART);
  const [notes, setNotes] = useState('');
  const [pickupWindow, setPickupWindow] = useState<PickupWindow>('asap');

  const summary = useMemo(() => getCartSummary(cart), [cart]);

  const replaceCartWithItem = useCallback(
    (shopId: number, shopName: string, product: CartProduct) => {
      dispatch({ type: 'REPLACE_WITH_ITEM', shopId, shopName, product });
      setNotes('');
      setPickupWindow('asap');
    },
    []
  );

  const clearCart = useCallback(() => {
    dispatch({ type: 'CLEAR' });
    setNotes('');
    setPickupWindow('asap');
  }, []);

  const restoreItem = useCallback(
    (shopId: number, shopName: string, item: CartItem) => {
      if (cart.shopId !== null && cart.shopId !== shopId) {
        return;
      }

      const existingQty =
        cart.items.find((i) => i.productId === item.productId)?.quantity ?? 0;

      if (existingQty > 0) {
        dispatch({
          type: 'SET_QTY',
          productId: item.productId,
          quantity: existingQty + item.quantity,
        });
        return;
      }

      dispatch({
        type: 'ADD_ITEM',
        shopId,
        shopName,
        product: {
          id: item.productId,
          name: item.name,
          price: (item.priceCents / 100).toFixed(2),
          image_url: item.imageUrl,
        },
      });

      if (item.quantity > 1) {
        dispatch({
          type: 'SET_QTY',
          productId: item.productId,
          quantity: item.quantity,
        });
      }
    },
    [cart.items, cart.shopId]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      itemCount: summary.itemCount,
      subtotalCents: summary.subtotalCents,
      notes,
      pickupWindow,
      setNotes,
      setPickupWindow,
      addItem: (shopId, shopName, product) =>
        dispatch({ type: 'ADD_ITEM', shopId, shopName, product }),
      replaceCartWithItem,
      setQuantity: (productId, quantity) =>
        dispatch({ type: 'SET_QTY', productId, quantity }),
      removeItem: (productId) => dispatch({ type: 'REMOVE_ITEM', productId }),
      restoreItem,
      clearCart,
      getItemQuantity: (productId) =>
        cart.items.find((item) => item.productId === productId)?.quantity ?? 0,
    }),
    [
      cart,
      clearCart,
      notes,
      pickupWindow,
      replaceCartWithItem,
      restoreItem,
      summary,
    ]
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
