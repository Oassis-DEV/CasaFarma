'use client';

// ==============================================================================
// CasaFarma - Contexto do Carrinho de Compras (Mobile-First E-Commerce)
// Suporte a validação sanitária de itens com receita médica (MSRM)
// ==============================================================================

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

export interface CartItem {
  productId: string;
  name: string;
  dosage: string;
  presentation: string;
  price: number;
  quantity: number;
  requiresPrescription: boolean;
  imageUrl: string;
  pharmacyId: string;
  pharmacyName: string;
  pharmacyProvince: string;
  pharmacyMunicipality: string;
}

interface CartContextType {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'quantity'>, qty?: number) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  subtotal: number;
  hasPrescriptionItem: boolean;
  prescriptionItemCount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = 'casafarma_cart_v1';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const isHydratedRef = useRef(false);

  // Hidrata a partir do localStorage de forma assíncrona (rAF) para
  // evitar o lint react-hooks/set-state-in-effect (setState síncrono)
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      try {
        const stored = localStorage.getItem(CART_STORAGE_KEY);
        if (stored) {
          setItems(JSON.parse(stored));
        }
      } catch {
        // Ignora falhas de parsing de localStorage
      }
      isHydratedRef.current = true;
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Persiste no localStorage quando os itens mudam (apenas após hidratação)
  useEffect(() => {
    if (isHydratedRef.current) {
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      } catch {
        // Ignora erros de quota de storage
      }
    }
  }, [items]);

  const addItem = (item: Omit<CartItem, 'quantity'>, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === item.productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === item.productId ? { ...i, quantity: i.quantity + qty } : i
        );
      }
      return [...prev, { ...item, quantity: qty }];
    });
  };

  const removeItem = (productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(productId);
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity } : i))
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalItems = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = items.reduce((acc, i) => acc + i.price * i.quantity, 0);
  const hasPrescriptionItem = items.some((i) => i.requiresPrescription);
  const prescriptionItemCount = items.filter((i) => i.requiresPrescription).length;

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        totalItems,
        subtotal,
        hasPrescriptionItem,
        prescriptionItemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart deve ser usado dentro de um CartProvider');
  }
  return context;
}
