import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, ShoppingCart, Check, Heart, Download, Trash2, ChevronLeft, ChevronRight, Info } from "lucide-react";
import { useCurrency } from "@/hooks/use-currency";
import { useToast } from "@/hooks/use-toast";
import { SocialShare } from "@/components/social-share";
import { WatermarkedImage } from "@/components/watermarked-image";
import { CreateAccountModal } from "@/components/create-account-modal";
import { useScreenshotProtection } from "@/hooks/use-screenshot-protection";
import { useState, useEffect, useRef, useCallback } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import type { Photo, User } from "@shared/schema";

interface PhotoModalProps {
  photo: Photo;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (photo: Photo) => void;
  onRemoveFromCart: (photoId: number) => void;
  onBuyNow: (photo: Photo) => void;
  onFreeDownload?: (photo: Photo) => void;
  isInCart: boolean;
  photos?: Photo[];
  currentIndex?: number;
  onNavigate?: (index: number) => void;
}

export function PhotoModal({
  photo,
  isOpen,
  onClose,
  onAddToCart,
  onRemoveFromCart,
  onBuyNow,
  onFreeDownload,
  isInCart,
  photos = [],
  currentIndex = 0,
  onNavigate,
}: PhotoModalProps) {
  // Enable screenshot protection
  // Safe image-only protection enabled
  useScreenshotProtection(true);
  let metadata: any = {};
  try {
    metadata = photo.metadata ? JSON.parse(photo.metadata) : {};
  } catch (error) {
    console.error('Failed to parse photo metadata:', error);
    metadata = {};
  }
  const { formatPrice } = useCurrency();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [photographer, setPhotographer] = useState<User | null>(null);
  const [isLiked, setIsLiked] = useState(false);
  
  // Mobile gesture states
  const [showUI, setShowUI] = useState(true);
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isZoomed, setIsZoomed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showCreateAccountModal, setShowCreateAccountModal] = useState(false);
  
  // Gesture refs
  const imageRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTouchRef = useRef<{ x: number; y: number; scale: number } | null>(null);
  const gestureRef = useRef<{ 
    startDistance: number; 
    startScale: number; 
    startX: number; 
    startY: number; 
    lastX: number; 
    lastY: number; 
  } | null>(null);

  // Navigation functions - declared first to avoid initialization errors
  const navigateToPhoto = useCallback((direction: 'next' | 'prev') => {
    if (!photos.length || !onNavigate) return;
    
    const newIndex = direction === 'next' 
      ? (currentIndex + 1) % photos.length
      : (currentIndex - 1 + photos.length) % photos.length;
    
    onNavigate(newIndex);
  }, [photos.length, currentIndex, onNavigate]);

  // Reset states when modal opens/closes or photo changes
  useEffect(() => {
    if (isOpen) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
      setIsZoomed(false);
      setShowUI(true);
      setIsDragging(false);
    }
  }, [isOpen, photo.id]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateToPhoto('prev');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateToPhoto('next');
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, navigateToPhoto, onClose]);

  // Fetch photographer details when modal opens
  useEffect(() => {
    if (isOpen && photo.uploaderId) {
      const fetchPhotographer = async () => {
        try {
          const response = await fetch(`/api/users/${photo.uploaderId}`, {
            credentials: 'include'
          });
          if (response.ok) {
            const user = await response.json();
            setPhotographer(user);
          }
        } catch (error) {
          console.error('Failed to fetch photographer details:', error);
        }
      };
      
      fetchPhotographer();
    }
  }, [isOpen, photo.uploaderId]);

  // Gesture utility functions
  const getTouchDistance = (touch1: React.Touch, touch2: React.Touch) => {
    const dx = touch1.clientX - touch2.clientX;
    const dy = touch1.clientY - touch2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  };

  const getTouchCenter = (touch1: React.Touch, touch2: React.Touch) => {
    return {
      x: (touch1.clientX + touch2.clientX) / 2,
      y: (touch1.clientY + touch2.clientY) / 2
    };
  };

  const resetZoom = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
    setIsZoomed(false);
  };

  const handleDoubleClick = () => {
    if (isZoomed) {
      resetZoom();
    } else {
      setScale(2);
      setIsZoomed(true);
    }
  };

  // Touch event handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, time: Date.now() };
    
    if (e.touches.length === 2) {
      // Two-finger pinch start
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      const distance = getTouchDistance(touch1, touch2);
      const center = getTouchCenter(touch1, touch2);
      
      gestureRef.current = {
        startDistance: distance,
        startScale: scale,
        startX: center.x,
        startY: center.y,
        lastX: center.x,
        lastY: center.y
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    e.preventDefault();
    
    if (e.touches.length === 2 && gestureRef.current) {
      // Two-finger pinch/zoom
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      const distance = getTouchDistance(touch1, touch2);
      const center = getTouchCenter(touch1, touch2);
      
      const newScale = Math.min(Math.max(gestureRef.current.startScale * (distance / gestureRef.current.startDistance), 0.5), 4);
      
      setScale(newScale);
      setIsZoomed(newScale > 1);
      
      // Pan while pinching
      if (newScale > 1) {
        const deltaX = center.x - gestureRef.current.lastX;
        const deltaY = center.y - gestureRef.current.lastY;
        
        setPosition(prev => ({
          x: prev.x + deltaX,
          y: prev.y + deltaY
        }));
        
        gestureRef.current.lastX = center.x;
        gestureRef.current.lastY = center.y;
      }
    } else if (e.touches.length === 1 && isZoomed) {
      // Single finger pan when zoomed
      const touch = e.touches[0];
      if (lastTouchRef.current) {
        const deltaX = touch.clientX - lastTouchRef.current.x;
        const deltaY = touch.clientY - lastTouchRef.current.y;
        
        setPosition(prev => ({
          x: prev.x + deltaX,
          y: prev.y + deltaY
        }));
        
        setIsDragging(true);
      }
      lastTouchRef.current = { x: touch.clientX, y: touch.clientY, scale };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length === 0) {
      // All fingers lifted
      const touchEnd = touchStartRef.current;
      if (touchEnd && !isDragging) {
        const timeDiff = Date.now() - touchEnd.time;
        const touch = e.changedTouches[0];
        const deltaX = Math.abs(touch.clientX - touchEnd.x);
        const deltaY = Math.abs(touch.clientY - touchEnd.y);
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        
        // Only consider as tap if movement is minimal
        if (timeDiff < 300 && distance < 10) {
          // Quick tap with minimal movement - toggle UI
          setShowUI(!showUI);
          
          // Double tap check for zoom (only when not already handling swipe)
          if (timeDiff < 200 && !isZoomed && distance < 5) {
            handleDoubleClick();
          }
        }
      }
      
      // Reset refs
      touchStartRef.current = null;
      lastTouchRef.current = null;
      gestureRef.current = null;
      setIsDragging(false);
    }
  };

  // Enhanced swipe navigation for mobile
  const handleSwipeNavigation = (e: React.TouchEvent) => {
    if (isZoomed || isDragging || e.touches.length > 1) return;
    
    const touch = e.changedTouches[0];
    const touchStart = touchStartRef.current;
    
    if (touchStart && !isDragging) {
      const deltaX = touch.clientX - touchStart.x;
      const deltaY = touch.clientY - touchStart.y;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
      const timeDiff = Date.now() - touchStart.time;
      
      // Enhanced swipe detection with better thresholds
      if (distance > 30 && timeDiff < 500) { // Reduced distance threshold and added time limit
        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 30) {
          // Horizontal swipe for navigation
          e.preventDefault();
          e.stopPropagation();
          
          if (deltaX > 0 && photos.length > 1) {
            // Swipe right - go to previous photo
            navigateToPhoto('prev');
          } else if (deltaX < 0 && photos.length > 1) {
            // Swipe left - go to next photo
            navigateToPhoto('next');
          }
        } else if (deltaY > 50 && Math.abs(deltaY) > Math.abs(deltaX)) {
          // Swipe down to close
          e.preventDefault();
          onClose();
        }
      }
    }
  };

  const handleCartAction = () => {
    if (isInCart) {
      onRemoveFromCart(photo.id);
    } else {
      onAddToCart(photo);
    }
  };

  const handleFreeDownload = () => {
    if (onFreeDownload) {
      onFreeDownload(photo);
    }
  };

  const isFreePhoto = () => {
    return parseFloat(photo.price) === 0;
  };

  const handleLike = () => {
    setIsLiked(!isLiked);
    toast({
      title: isLiked ? "Removed from favorites" : "Added to favorites",
      description: isLiked ? "Photo removed from your favorites" : "Photo saved to your favorites",
      variant: "success"
    });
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
      <DialogContent className={`${isMobile ? 'max-w-full w-full h-full max-h-full' : 'max-w-4xl w-[95vw] max-h-[85vh]'} overflow-hidden p-0 gap-0`}>
        <DialogHeader className="sr-only">
          <DialogTitle>{photo.title || 'Photo Details'}</DialogTitle>
        </DialogHeader>
        <div className={`flex ${isMobile ? 'flex-col h-full' : 'flex-col lg:flex-row h-full'}`}>
          {/* Photo Display */}
          <div 
            ref={containerRef}
            className={`${isMobile ? 'flex-1 min-h-0' : 'lg:flex-1 lg:min-h-0'} flex items-center justify-center bg-black relative overflow-hidden ${isMobile ? 'p-0' : 'p-4'}`}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchEndCapture={handleSwipeNavigation}
          >
            <div 
              ref={imageRef}
              className={`${isMobile ? 'w-full h-full' : 'w-full h-full flex items-center justify-center'} watermarked-image`}
              style={{
                transform: `scale(${scale}) translate(${position.x}px, ${position.y}px)`,
                transition: isDragging || gestureRef.current ? 'none' : 'transform 0.3s ease-out',
                cursor: isZoomed ? 'grab' : 'default'
              }}
              onDoubleClick={handleDoubleClick}
            >
              <WatermarkedImage
                src={photo.url}
                alt={photo.title || 'Event photo'}
                className={`${isMobile ? 'w-full h-full object-contain' : 'max-w-full max-h-full object-contain rounded-lg shadow-lg'}`}
                thumbnailUrl={photo.thumbnailUrl || undefined}
                showWatermark={true}
                watermarkText="Kieki Photo Marketplace"
              />
            </div>

            {/* Navigation Arrows - Positioned above image with high z-index */}
            {photos.length > 1 && showUI && (
              <>
                <div
                  className="absolute left-2 sm:left-4 top-1/2 transform -translate-y-1/2 z-50"
                  style={{ pointerEvents: 'auto' }}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.nativeEvent.stopImmediatePropagation();
                    navigateToPhoto('prev');
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                >
                  <Button
                    variant="ghost"
                    size="lg"
                    className="text-white hover:bg-white/20 bg-black/30 backdrop-blur-sm w-12 h-12 rounded-full transition-all duration-200 hover:scale-110 hover:bg-white/30 pointer-events-none"
                    disabled={currentIndex === 0}
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </Button>
                </div>
                <div
                  className="absolute right-2 sm:right-4 top-1/2 transform -translate-y-1/2 z-50"
                  style={{ pointerEvents: 'auto' }}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.nativeEvent.stopImmediatePropagation();
                    navigateToPhoto('next');
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                >
                  <Button
                    variant="ghost"
                    size="lg"
                    className="text-white hover:bg-white/20 bg-black/30 backdrop-blur-sm w-12 h-12 rounded-full transition-all duration-200 hover:scale-110 hover:bg-white/30 pointer-events-none"
                    disabled={currentIndex === photos.length - 1}
                  >
                    <ChevronRight className="w-6 h-6" />
                  </Button>
                </div>
              </>
            )}

            {/* Photo Counter - Enhanced for all devices */}
            {photos.length > 1 && showUI && (
              <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-black/60 backdrop-blur-sm text-white px-4 py-2 rounded-full text-sm font-medium z-20 border border-white/20">
                {currentIndex + 1} / {photos.length}
              </div>
            )}

            {/* Close Button - Enhanced visibility */}
            <Button
              variant="ghost"
              size="lg"
              onClick={onClose}
              className={`absolute top-4 right-4 text-white hover:bg-white/20 bg-black/30 backdrop-blur-sm z-20 w-10 h-10 rounded-full transition-all duration-200 hover:scale-110 hover:bg-white/30 ${showUI ? 'opacity-100' : 'opacity-0'}`}
            >
              <X className="w-5 h-5" />
            </Button>

            {/* Info Toggle Button (Mobile) */}
            {isMobile && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowUI(!showUI)}
                className={`absolute bottom-4 left-1/2 transform -translate-x-1/2 text-white hover:bg-white/20 z-10 ${showUI ? 'opacity-100' : 'opacity-30'} transition-opacity`}
              >
                <Info className="w-4 h-4" />
              </Button>
            )}
          </div>

          {/* Photo Details */}
          <div className={`${isMobile ? 'w-full' : 'lg:w-80 lg:flex-shrink-0'} ${isMobile && !showUI ? 'hidden' : ''} p-6 flex flex-col bg-white ${isMobile ? 'border-t' : ''}`}>
            <DialogHeader className="pb-4">
              <h2 className="text-xl font-bold text-[#2C3E50]">
                {photo.title || 'Event Photo'}
              </h2>
            </DialogHeader>

            {/* Photo Info */}
            <div className="space-y-4 mb-6 flex-1">
              <div className="flex justify-between items-center">
                <span className="text-[#6C757D] font-medium">Price:</span>
                <span className="text-2xl font-bold text-[#2C3E50]">
                  R{photo.price}
                </span>
              </div>

              {metadata.resolution && (
                <div className="flex justify-between">
                  <span className="text-[#6C757D]">Resolution:</span>
                  <span className="text-[#2C3E50]">{metadata.resolution}</span>
                </div>
              )}

              {metadata.fileSize && (
                <div className="flex justify-between">
                  <span className="text-[#6C757D]">File Size:</span>
                  <span className="text-[#2C3E50]">{metadata.fileSize}</span>
                </div>
              )}


            </div>

            {/* Purchase Options */}
            <div className="space-y-4">
              {isFreePhoto() ? (
                <Button
                  onClick={handleFreeDownload}
                  className="w-full bg-green-600 hover:bg-green-700 text-white"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Free Download
                </Button>
              ) : isInCart ? (
                <div className="space-y-2">
                  <Button
                    variant="outline"
                    onClick={handleCartAction}
                    className="w-full border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Remove from Cart
                  </Button>
                  <div className="flex items-center justify-center text-sm text-green-600 bg-green-50 py-2 rounded">
                    <Check className="w-4 h-4 mr-2" />
                    Added to Cart
                  </div>
                </div>
              ) : (
                <>
                  <Button
                    onClick={handleCartAction}
                    className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90"
                  >
                    <ShoppingCart className="w-4 h-4 mr-2" />
                    Add to Cart - {formatPrice(parseFloat(photo.price))}
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full border-[#F39C12] text-[#F39C12] hover:bg-[#F39C12]/5"
                    onClick={() => onBuyNow(photo)}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Buy Now - {formatPrice(parseFloat(photo.price))}
                  </Button>
                </>
              )}

              <div className="flex space-x-3">
                <Button
                  variant="outline"
                  className={`flex-1 ${isLiked ? 'bg-red-50 border-red-200 text-red-600' : ''}`}
                  onClick={handleLike}
                >
                  <Heart className={`w-4 h-4 mr-2 ${isLiked ? 'fill-current' : ''}`} />
                  {isLiked ? 'Saved' : 'Save'}
                </Button>
                <SocialShare
                  photoId={photo.id}
                  eventId={photo.eventId || 0}
                  photoUrl={photo.url}
                  photoTitle={photo.title || undefined}
                  eventName={undefined}
                  className="flex-1"
                />
              </div>
            </div>

            {/* Photographer Info */}
            <div className="border-t pt-4 mt-6">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-[#2C3E50] rounded-full flex items-center justify-center">
                  <span className="text-white font-semibold text-sm">
                    {photographer 
                      ? `${photographer.firstName?.[0] || ''}${photographer.lastName?.[0] || ''}`.toUpperCase() || photographer.email[0].toUpperCase()
                      : '?'
                    }
                  </span>
                </div>
                <div>
                  <p className="font-medium text-[#2C3E50]">
                    {photographer 
                      ? `${photographer.firstName || ''} ${photographer.lastName || ''}`.trim() || photographer.email
                      : 'Loading...'
                    }
                  </p>
                  <p className="text-sm text-[#6C757D]">
                    {photographer?.role === 'photographer' ? 'Professional Event Photographer' : 'Photographer'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
