import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from "@/hooks/use-auth-fixed";
import { apiRequest } from '@/lib/queryClient';
import type { Photo, Cart } from '@shared/schema';

interface CartContextType {
  cart: Photo[];
  addToCart: (photo: Photo) => Promise<void>;
  removeFromCart: (photoId: number) => Promise<void>;
  clearCart: () => Promise<void>;
  totalItems: number;
  totalPrice: number;
  isLoading: boolean;
  sessionId: string;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cart, setCart] = useState<Photo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useAuth();

  const getSessionId = React.useCallback(() => {
    let sessionId = localStorage.getItem('cart_session_id');
    if (!sessionId) {
      sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem('cart_session_id', sessionId);
    }
    return sessionId;
  }, []);

  const loadCart = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const sessionId = getSessionId();
      const response = await fetch(`/api/cart/${sessionId}`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const cartData: Cart = await response.json();
        if (cartData.photoIds && cartData.photoIds.length > 0) {
          const photosResponse = await fetch(`/api/photos/batch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ photoIds: cartData.photoIds }),
            credentials: 'include'
          });
          
          if (photosResponse.ok) {
            const photos = await photosResponse.json();
            setCart(photos);
          }
        }
      }
    } catch (error) {
      console.error('Failed to load cart:', error);
    } finally {
      setIsLoading(false);
    }
  }, [getSessionId]);

  React.useEffect(() => {
    loadCart();
  }, [loadCart]);

  const addToCart = React.useCallback(async (photo: Photo) => {
    try {
      setIsLoading(true);
      const sessionId = getSessionId();
      
      await fetch(`/api/cart/${sessionId}/add`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoId: photo.id }),
        credentials: 'include'
      });

      setCart(prev => {
        if (!prev.find(p => p.id === photo.id)) {
          return [...prev, photo];
        }
        return prev;
      });
    } catch (error) {
      console.error('Failed to add to cart:', error);
    } finally {
      setIsLoading(false);
    }
  }, [getSessionId]);

  const removeFromCart = React.useCallback(async (photoId: number) => {
    try {
      setIsLoading(true);
      const sessionId = getSessionId();
      
      await fetch(`/api/cart/${sessionId}/remove`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoId }),
        credentials: 'include'
      });

      setCart(prev => prev.filter(p => p.id !== photoId));
    } catch (error) {
      console.error('Failed to remove from cart:', error);
    } finally {
      setIsLoading(false);
    }
  }, [getSessionId]);

  const clearCart = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const sessionId = getSessionId();
      
      await fetch(`/api/cart/${sessionId}/clear`, {
        method: 'POST',
        credentials: 'include'
      });

      setCart([]);
    } catch (error) {
      console.error('Failed to clear cart:', error);
    } finally {
      setIsLoading(false);
    }
  }, [getSessionId]);

  const totalItems = cart.length;
  const totalPrice = cart.reduce((sum, photo) => sum + parseFloat(photo.price), 0);

  const value = React.useMemo<CartContextType>(() => ({
    cart,
    addToCart,
    removeFromCart,
    clearCart,
    totalItems,
    totalPrice,
    isLoading,
    sessionId: getSessionId(),
  }), [cart, addToCart, removeFromCart, clearCart, totalItems, totalPrice, isLoading, getSessionId]);

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};