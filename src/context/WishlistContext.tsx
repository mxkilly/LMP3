"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from "react";

interface WishlistContextValue {
  items: string[];
  toggle: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  count: number;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

const LOCAL_KEY = "lampsi_wishlist";

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<string[]>([]);
  const [synced, setSynced] = useState(false);

  // Load: prefer DB (if logged in), fall back to localStorage
  useEffect(() => {
    const local = (() => {
      try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]") as string[]; }
      catch { return []; }
    })();

    fetch("/api/account/wishlist")
      .then((r) => {
        if (!r.ok) return null;
        return r.json();
      })
      .then((data) => {
        if (data?.items) {
          // Merge: union of DB + local
          const merged = Array.from(new Set([...data.items, ...local]));
          setItems(merged);
          localStorage.setItem(LOCAL_KEY, JSON.stringify(merged));
          // Sync any local-only items up to DB
          local.filter((id: string) => !data.items.includes(id)).forEach((id: string) => {
            fetch("/api/account/wishlist", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ productId: id }),
            }).catch(() => {});
          });
        } else {
          setItems(local);
        }
        setSynced(true);
      })
      .catch(() => {
        setItems(local);
        setSynced(true);
      });
  }, []);

  // Persist to localStorage whenever items change (after initial load)
  useEffect(() => {
    if (!synced) return;
    localStorage.setItem(LOCAL_KEY, JSON.stringify(items));
  }, [items, synced]);

  const toggle = useCallback((productId: string) => {
    setItems((prev) => {
      const isIn = prev.includes(productId);
      const next = isIn ? prev.filter((id) => id !== productId) : [...prev, productId];

      // Sync to DB in background (ignore auth errors)
      fetch("/api/account/wishlist", {
        method: isIn ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      }).catch(() => {});

      return next;
    });
  }, []);

  const isWishlisted = useCallback((productId: string) => items.includes(productId), [items]);

  return (
    <WishlistContext.Provider value={{ items, toggle, isWishlisted, count: items.length }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be inside WishlistProvider");
  return ctx;
}
