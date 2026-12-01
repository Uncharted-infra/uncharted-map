"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { advancePreviewOrder, previewOrders, setCartQuantity, type CartLine, type PreviewOrder } from "@/lib/data/design-prototype";

type PrototypeContext = {
  cart: CartLine[];
  setQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  orders: PreviewOrder[];
  advanceOrder: (id: string) => void;
  addOrder: (customer: string) => string;
};
const Context = createContext<PrototypeContext | null>(null);

export function PrototypeProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [orders, setOrders] = useState(previewOrders);
  const addOrder = (customer: string) => {
    const id = `DEMO-${1050 + orders.length - previewOrders.length}`;
    if (cart.length) {
      setOrders(current => [...current, { id, customer: customer.trim(), time: "12:45", status: "placed", lines: cart }]);
      setCart([]);
    }
    return id;
  };
  return <Context.Provider value={{ cart, setQuantity: (id, quantity) => setCart(current => setCartQuantity(current, id, quantity)), clearCart: () => setCart([]), orders, advanceOrder: id => setOrders(current => advancePreviewOrder(current, id)), addOrder }}>{children}</Context.Provider>;
}
export function usePrototype() {
  const value = useContext(Context);
  if (!value) throw new Error("Design prototypes require PrototypeProvider");
  return value;
}
