import { useState, useEffect, useRef, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { WatermarkedImage } from "@/components/watermarked-image";
import { SocialShare } from "@/components/social-share";
import { useCurrency } from "@/hooks/use-currency";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { EnhancedMobileGestures, SwipeGestureEvent, PinchGestureEvent, TapGestureEvent } from "@/lib/enhanced-mobile-gestures";
import { 
  X, 
  ChevronLeft, 
  ChevronRight, 
  Info, 
  Heart, 
  Share2, 
  ShoppingCart, 
  Download,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import type { Photo } from "@shared/schema";

interface EnhancedMobilePhotoModalProps {
  photo: Photo;
  photos: Photo[];
  currentIndex: number;
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (index: number) => void;
  onAddToCart: (photo: Photo) => void;
  onRemoveFromCart: (photoId: number) => void;
  onBuyNow: (photo: Photo) => void;
  cart: Photo[];
  photographer?: {
    id: number;
    firstName?: string | null;
    lastName?: string | null;
    email: string;
  } | null;
}

export function EnhancedMobilePhotoModal({
  photo,
  photos,
  currentIndex,
  isOpen,
  onClose,
  onNavigate,
  onAddToCart,
  onRemoveFromCart,
  onBuyNow,
  cart,
  photographer
}: EnhancedMobilePhotoModalProps) {
  const { formatPrice } = useCurrency();
  const { toast } = useToast();
  const isMobile = useMobile();
  
  // UI State
  const [showUI, setShowUI] = useState(true);
  const [isLiked, setIsLiked] = useState(false);
  
  // Image Transform State
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isZoomed, setIsZoomed] = useState(false);
  
  // Swipe Animation State
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isSwipeTransition, setIsSwipeTransition] = useState(false);
  
  // Refs
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const gestureManagerRef = useRef<EnhancedMobileGestures | null>(null);
  
  // Auto-hide UI timer
  const uiTimerRef = useRef<NodeJS.Timeout | null>(null);
  
  const isInCart = cart.some(item => item.id === photo.id);
  
  // Reset states when modal opens/closes or photo changes
  useEffect(() => {
    if (isOpen) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
      setIsZoomed(false);
      setSwipeOffset(0);
      setIsSwipeTransition(false);
      setShowUI(true);
      startUITimer();
    }
  }, [isOpen, photo.id]);
  
  // Initialize gesture handling
  useEffect(() => {
    if (!containerRef.current || !isOpen) return;
    
    const container = containerRef.current;
    
    gestureManagerRef.current = new EnhancedMobileGestures(
      container,
      {
        onSwipe: handleSwipe,
        onPinch: handlePinch,
        onTap: handleTap,
        onLongPress: handleLongPress
      },
      {
        threshold: 30,
        swipeVelocityThreshold: 0.3,
        enableSwipe: true,
        enablePinch: true,
        enableLongPress: true
      }
    );
    
    return () => {
      gestureManagerRef.current?.destroy();
    };
  }, [isOpen, isZoomed]);
  
  const startUITimer = useCallback(() => {
    if (uiTimerRef.current) {
      clearTimeout(uiTimerRef.current);
    }
    
    uiTimerRef.current = setTimeout(() => {
      if (!isZoomed) {
        setShowUI(false);
      }
    }, 3000);
  }, [isZoomed]);
  
  const handleSwipe = useCallback((event: SwipeGestureEvent) => {
    // Don't swipe if zoomed or if it's a vertical swipe that's too small
    if (isZoomed) return;
    
    const { direction, distance, velocity } = event;
    
    if (direction === 'left' && photos.length > 1) {
      // Swipe left - next photo
      if (velocity > 0.5 || distance > 100) {
        navigateToPhoto('next');
      }
    } else if (direction === 'right' && photos.length > 1) {
      // Swipe right - previous photo
      if (velocity > 0.5 || distance > 100) {
        navigateToPhoto('prev');
      }
    } else if (direction === 'down') {
      // Swipe down - close modal
      if (distance > 80) {
        onClose();
      }
    }
  }, [isZoomed, photos.length, onClose]);
  
  const handlePinch = useCallback((event: PinchGestureEvent) => {
    const newScale = Math.min(Math.max(event.scale, 0.5), 4);
    setScale(newScale);
    setIsZoomed(newScale > 1);
    
    // Reset position when zooming out completely
    if (newScale <= 1) {
      setPosition({ x: 0, y: 0 });
    }
  }, []);
  
  const handleTap = useCallback((event: TapGestureEvent) => {
    if (event.tapCount === 1) {
      // Single tap - toggle UI
      setShowUI(prev => !prev);
      if (!showUI) {
        startUITimer();
      }
    } else if (event.tapCount === 2) {
      // Double tap - zoom toggle
      handleZoomToggle(event.x, event.y);
    }
  }, [showUI, startUITimer]);
  
  const handleLongPress = useCallback((event: TapGestureEvent) => {
    // Long press - show action menu or save image
    setIsLiked(prev => !prev);
    toast({
      title: isLiked ? "Removed from favorites" : "Added to favorites",
      description: isLiked ? "Photo removed from your favorites" : "Photo saved to your favorites",
      variant: "success"
    });
  }, [isLiked, toast]);
  
  const handleZoomToggle = (centerX?: number, centerY?: number) => {
    if (scale > 1) {
      // Zoom out
      setScale(1);
      setPosition({ x: 0, y: 0 });
      setIsZoomed(false);
    } else {
      // Zoom in
      const newScale = 2;
      setScale(newScale);
      setIsZoomed(true);
      
      // Calculate position to zoom into the tapped point
      if (centerX && centerY && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const x = (centerX - rect.left - rect.width / 2) * -0.5;
        const y = (centerY - rect.top - rect.height / 2) * -0.5;
        setPosition({ x, y });
      }
    }
  };
  
  const navigateToPhoto = useCallback((direction: 'next' | 'prev') => {
    if (!photos.length || !onNavigate) return;
    
    const newIndex = direction === 'next' 
      ? (currentIndex + 1) % photos.length
      : (currentIndex - 1 + photos.length) % photos.length;
    
    // Add swipe animation
    setIsSwipeTransition(true);
    setSwipeOffset(direction === 'next' ? -100 : 100);
    
    setTimeout(() => {
      onNavigate(newIndex);
      setSwipeOffset(0);
      setTimeout(() => {
        setIsSwipeTransition(false);
      }, 100);
    }, 150);
  }, [photos.length, currentIndex, onNavigate]);
  
  const handleCartAction = () => {
    if (isInCart) {
      onRemoveFromCart(photo.id);
      toast({
        title: "Removed from cart",
        description: "Photo removed from your cart",
        variant: "success"
      });
    } else {
      onAddToCart(photo);
      toast({
        title: "Added to cart",
        description: "Photo added to your cart",
        variant: "success"
      });
    }
  };
  
  const handleBuyNow = () => {
    onBuyNow(photo);
  };
  
  const getShareData = () => {
    const photographerName = photographer 
      ? `${photographer.firstName || ''} ${photographer.lastName || ''}`.trim() || photographer.email
      : 'photographer';
    
    return {
      title: photo.title || 'Event Photo',
      description: `Amazing photo by ${photographerName} - Available on Kieki`,
      url: window.location.href,
      imageUrl: photo.url,
      hashtags: ['Kieki', 'EventPhotography', 'Photos', ...(photo.tags || [])]
    };
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-full w-full h-full max-h-full overflow-hidden p-0 gap-0 bg-black">
        <DialogHeader className="sr-only">
          <DialogTitle>{photo.title || 'Photo Details'}</DialogTitle>
        </DialogHeader>
        
        <div className="flex flex-col h-full relative">
          {/* Photo Display Area */}
          <div 
            ref={containerRef}
            className="flex-1 flex items-center justify-center bg-black relative overflow-hidden touch-manipulation"
            style={{ 
              touchAction: isZoomed ? 'none' : 'manipulation'
            }}
          >
            {/* Image Container with Swipe Animation */}
            <div 
              ref={imageRef}
              className="w-full h-full flex items-center justify-center relative"
              style={{
                transform: `translateX(${swipeOffset}%) scale(${scale}) translate(${position.x}px, ${position.y}px)`,
                transition: isSwipeTransition ? 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)' : 
                           (scale !== 1 ? 'none' : 'transform 0.3s ease-out'),
                willChange: 'transform'
              }}
            >
              <WatermarkedImage
                src={photo.url}
                alt={photo.title || 'Event photo'}
                className="max-w-full max-h-full object-contain"
                thumbnailUrl={photo.thumbnailUrl}
                showWatermark={true}
                watermarkText="Kieki"
              />
            </div>
            
            {/* Navigation Arrows - Only show when UI is visible */}
            {photos.length > 1 && showUI && !isZoomed && (
              <>
                <Button
                  variant="ghost"
                  size="lg"
                  onClick={() => navigateToPhoto('prev')}
                  className="absolute left-4 top-1/2 transform -translate-y-1/2 text-white hover:bg-white/20 bg-black/50 backdrop-blur-sm z-20 w-12 h-12 rounded-full transition-all duration-200 touch-manipulation"
                  disabled={currentIndex === 0}
                >
                  <ChevronLeft className="w-6 h-6" />
                </Button>
                <Button
                  variant="ghost"
                  size="lg"
                  onClick={() => navigateToPhoto('next')}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 text-white hover:bg-white/20 bg-black/50 backdrop-blur-sm z-20 w-12 h-12 rounded-full transition-all duration-200 touch-manipulation"
                  disabled={currentIndex === photos.length - 1}
                >
                  <ChevronRight className="w-6 h-6" />
                </Button>
              </>
            )}
            
            {/* Top Bar with Controls */}
            <div className={`absolute top-0 left-0 right-0 z-30 transition-all duration-300 ${showUI ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-full'}`}>
              <div className="flex items-center justify-between p-4 bg-gradient-to-b from-black/60 to-transparent">
                {/* Photo Counter */}
                {photos.length > 1 && (
                  <div className="bg-black/50 backdrop-blur-sm text-white px-3 py-1 rounded-full text-sm font-medium">
                    {currentIndex + 1} / {photos.length}
                  </div>
                )}
                
                <div className="flex items-center gap-2 ml-auto">
                  {/* Zoom Controls */}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleZoomToggle()}
                    className="text-white hover:bg-white/20 bg-black/50 backdrop-blur-sm rounded-full w-10 h-10 touch-manipulation"
                  >
                    {isZoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
                  </Button>
                  
                  {/* Close Button */}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onClose}
                    className="text-white hover:bg-white/20 bg-black/50 backdrop-blur-sm rounded-full w-10 h-10 touch-manipulation"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
            
            {/* Bottom Action Bar */}
            <div className={`absolute bottom-0 left-0 right-0 z-30 transition-all duration-300 ${showUI ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-full'}`}>
              <div className="bg-gradient-to-t from-black/80 via-black/60 to-transparent p-4 pb-safe">
                {/* Photo Info */}
                <div className="text-center mb-4">
                  <h3 className="text-white font-semibold text-lg mb-1">
                    {photo.title || 'Event Photo'}
                  </h3>
                  <div className="text-white/80 text-sm mb-2">
                    {photographer && (
                      <span>By {photographer.firstName || photographer.lastName ? 
                        `${photographer.firstName || ''} ${photographer.lastName || ''}`.trim() : 
                        photographer.email}
                      </span>
                    )}
                  </div>
                  <Badge className="bg-[#F39C12] text-white text-lg px-4 py-1">
                    {formatPrice(parseFloat(photo.price))}
                  </Badge>
                </div>
                
                {/* Action Buttons */}
                <div className="flex items-center justify-center gap-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsLiked(!isLiked)}
                    className={`text-white hover:bg-white/20 bg-black/50 backdrop-blur-sm rounded-full w-12 h-12 touch-manipulation ${isLiked ? 'text-red-400' : ''}`}
                  >
                    <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
                  </Button>
                  
                  <Button
                    onClick={handleCartAction}
                    className={`${isInCart ? 'bg-green-600 hover:bg-green-700' : 'bg-[#F39C12] hover:bg-[#F39C12]/90'} text-white px-6 py-3 rounded-full touch-manipulation transition-all duration-200 hover:scale-105`}
                  >
                    <ShoppingCart className="w-4 h-4 mr-2" />
                    {isInCart ? 'Remove' : 'Add to Cart'}
                  </Button>
                  
                  <Button
                    onClick={handleBuyNow}
                    variant="outline"
                    className="border-white text-white hover:bg-white hover:text-black px-6 py-3 rounded-full touch-manipulation transition-all duration-200 hover:scale-105"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Buy Now
                  </Button>
                  
                  <SocialShare data={getShareData()}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-white hover:bg-white/20 bg-black/50 backdrop-blur-sm rounded-full w-12 h-12 touch-manipulation"
                    >
                      <Share2 className="w-5 h-5" />
                    </Button>
                  </SocialShare>
                </div>
              </div>
            </div>
            
            {/* Gesture Hint for First Time Users */}
            {!isZoomed && showUI && (
              <div className="absolute bottom-20 left-1/2 transform -translate-x-1/2 z-20">
                <div className="bg-black/50 backdrop-blur-sm text-white text-xs px-3 py-1 rounded-full opacity-70 animate-pulse">
                  Swipe to navigate • Pinch to zoom • Tap to hide controls
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}