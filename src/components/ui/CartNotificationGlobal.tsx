"use client";

import { useCart } from "@/context/CartContext";
import CartToast from "./CartToast";

export default function CartNotificationGlobal() {
  const { notification, clearNotification, totalItems } = useCart();
  if (!notification) return null;
  return (
    <CartToast
      productName={notification.name}
      size={notification.size}
      quantity={notification.quantity}
      cartTotal={totalItems}
      onClose={clearNotification}
    />
  );
}
