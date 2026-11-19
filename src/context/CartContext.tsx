"use client";

import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useState,
  useRef,
  ReactNode,
} from "react";
import type { LocalCartItem } from "@/types";

interface CartState {
  items: LocalCartItem[];
}

type CartAction =
  | { type: "ADD_ITEM"; payload: LocalCartItem }
  | { type: "REMOVE_ITEM"; payload: { productId: string; variantId?: string } }
  | {
      type: "UPDATE_QTY";
      payload: { productId: string; variantId?: string; quantity: number };
    }
  | { type: "CLEAR" }
  | { type: "HYDRATE"; payload: LocalCartItem[] };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "HYDRATE":
      return { items: action.payload };
    case "ADD_ITEM": {
      const exists = state.items.find(
        (i) =>
          i.productId === action.payload.productId &&
          i.variantId === action.payload.variantId
      );
      if (exists) {
        return {
          items: state.items.map((i) =>
            i.productId === action.payload.productId &&
            i.variantId === action.payload.variantId
              ? { ...i, ...action.payload, quantity: i.quantity + action.payload.quantity }
              : i
          ),
        };
      }
      return { items: [...state.items, action.payload] };
    }
    case "REMOVE_ITEM":
      return {
        items: state.items.filter(
          (i) =>
            !(
              i.productId === action.payload.productId &&
              i.variantId === action.payload.variantId
            )
        ),
      };
    case "UPDATE_QTY":
      if (action.payload.quantity <= 0) {
        return {
          items: state.items.filter(
            (i) =>
              !(
                i.productId === action.payload.productId &&
                i.variantId === action.payload.variantId
              )
          ),
        };
      }
      return {
        items: state.items.map((i) =>
          i.productId === action.payload.productId &&
          i.variantId === action.payload.variantId
            ? { ...i, quantity: action.payload.quantity }
            : i
        ),
      };
    case "CLEAR":
      return { items: [] };
    default:
      return state;
  }
}

export interface CartNotification {
  name: string;
  productId: string;
  variantId?: string;
  slug?: string;
  imageUrl?: string;
  color?: string;
  unitPrice?: number;
  size?: string;
  quantity: number;
}

interface CartContextValue {
  items: LocalCartItem[];
  hydrated: boolean;
  addItem: (item: LocalCartItem, notification?: CartNotification) => void;
  removeItem: (productId: string, variantId?: string) => void;
  updateQty: (productId: string, quantity: number, variantId?: string) => void;
  clearCart: () => void;
  totalItems: number;
  notification: CartNotification | null;
  clearNotification: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { items: [] });
  const [hydrated, setHydrated] = useState(false);
  const [notification, setNotification] = useState<CartNotification | null>(null);
  const notifTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("lampsi_cart");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) dispatch({ type: "HYDRATE", payload: parsed });
      }
    } catch {
      // Ignore malformed client storage and retain a usable empty cart.
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("lampsi_cart", JSON.stringify(state.items));
  }, [hydrated, state.items]);

  useEffect(() => () => {
    if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
  }, []);

  const totalItems = state.items.reduce((sum, i) => sum + i.quantity, 0);

  function addItem(item: LocalCartItem, notif?: CartNotification) {
    dispatch({ type: "ADD_ITEM", payload: item });
    if (notif) {
      setNotification(notif);
      if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
      notifTimerRef.current = setTimeout(() => setNotification(null), 8000);
    }
  }

  return (
    <CartContext.Provider
      value={{
        items: state.items,
        hydrated,
        addItem,
        removeItem: (productId, variantId) =>
          dispatch({ type: "REMOVE_ITEM", payload: { productId, variantId } }),
        updateQty: (productId, quantity, variantId) =>
          dispatch({
            type: "UPDATE_QTY",
            payload: { productId, variantId, quantity },
          }),
        clearCart: () => dispatch({ type: "CLEAR" }),
        totalItems,
        notification,
        clearNotification: () => setNotification(null),
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be inside CartProvider");
  return ctx;
}
