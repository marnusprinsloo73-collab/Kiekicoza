import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useAuth } from '@/hooks/use-auth';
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

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Photo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useAuth();

  // Generate session ID for anonymous users
  const getSessionId = () => {
    let sessionId = localStorage.getItem('cart_session_id');
    if (!sessionId) {
      sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem('cart_session_id', sessionId);
    }
    return sessionId;
  };

  const loadCart = async () => {
    try {
      setIsLoading(true);
      const sessionId = getSessionId();
      const response = await fetch(`/api/cart/${sessionId}`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const cartData: Cart = await response.json();
          // Parse the photo IDs from cart and fetch photo details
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
            } else {
              setCart([]);
            }
          } else {
            setCart([]); // Empty cart
          }
        } else {
          setCart([]);
        }
      } else if (response.status === 404) {
        // Cart doesn't exist yet, that's fine
        setCart([]);
      } else {
        setCart([]);
      }
    } catch (error) {
      // Silently handle cart loading errors - this is normal for new sessions
      setCart([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCart();
  }, []);

  const addToCart = async (photo: Photo) => {
    try {
      setIsLoading(true);
      const sessionId = getSessionId();
      
      await fetch(`/api/cart/${sessionId}/add`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoId: photo.id }),
        credentials: 'include'
      });

      setCart(prev => [...prev, photo]);
    } catch (error) {
      console.error('Failed to add to cart:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const removeFromCart = async (photoId: number) => {
    try {
      setIsLoading(true);
      const sessionId = getSessionId();
      
      await fetch(`/api/cart/${sessionId}/remove`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoId }),
        credentials: 'include'
      });

      setCart(prev => prev.filter(photo => photo.id !== photoId));
    } catch (error) {
      console.error('Failed to remove from cart:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const clearCart = async () => {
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
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const totalItems = cart.length;
  const totalPrice = cart.reduce((sum, photo) => sum + parseFloat(photo.price), 0);

  const value = {
    cart,
    addToCart,
    removeFromCart,
    clearCart,
    totalItems,
    totalPrice,
    isLoading,
    sessionId: getSessionId(),
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}