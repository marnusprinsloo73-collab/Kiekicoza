import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, ShoppingCart, Check, Heart, Download, Trash2 } from "lucide-react";
import { useCurrency } from "@/hooks/use-currency";
import { useToast } from "@/hooks/use-toast";
import { SocialShare } from "@/components/social-share";
import { useState, useEffect } from "react";
import type { Photo, User } from "@shared/schema";

interface PhotoModalProps {
  photo: Photo;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (photo: Photo) => void;
  onRemoveFromCart: (photoId: number) => void;
  onBuyNow: (photo: Photo) => void;
  isInCart: boolean;
}

export function PhotoModal({
  photo,
  isOpen,
  onClose,
  onAddToCart,
  onRemoveFromCart,
  onBuyNow,
  isInCart,
}: PhotoModalProps) {
  let metadata: any = {};
  try {
    metadata = photo.metadata ? JSON.parse(photo.metadata) : {};
  } catch (error) {
    console.error('Failed to parse photo metadata:', error);
    metadata = {};
  }
  const { formatPrice } = useCurrency();
  const { toast } = useToast();
  const [photographer, setPhotographer] = useState<User | null>(null);
  const [isLiked, setIsLiked] = useState(false);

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

  const handleCartAction = () => {
    if (isInCart) {
      onRemoveFromCart(photo.id);
    } else {
      onAddToCart(photo);
    }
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
      <DialogContent className="max-w-6xl w-full max-h-[90vh] overflow-hidden p-0 gap-0">
        <DialogHeader className="sr-only">
          <DialogTitle>{photo.title || 'Photo Details'}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col lg:flex-row h-full">
          {/* Photo Display */}
          <div className="lg:flex-1 flex items-center justify-center bg-black relative p-6">
            <img
              src={photo.url}
              alt={photo.title || 'Event photo'}
              className="max-w-full max-h-full object-contain rounded-lg shadow-lg"
            />
            
            {/* Watermark Overlay */}
            <div className="absolute inset-6 flex items-center justify-center pointer-events-none">
              <span className="text-white text-2xl font-bold bg-black/30 px-6 py-3 rounded-lg">
                KIEKI PREVIEW
              </span>
            </div>

            {/* Close Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="absolute top-4 right-4 text-white hover:bg-white/20"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          {/* Photo Details */}
          <div className="lg:w-96 p-6 flex flex-col bg-white">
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

              {photo.tags && photo.tags.length > 0 && (
                <div>
                  <span className="text-[#6C757D] block mb-2">Tags:</span>
                  <div className="flex flex-wrap gap-1">
                    {photo.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Purchase Options */}
            <div className="space-y-4">
              {isInCart ? (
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
                <Button
                  onClick={handleCartAction}
                  className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90"
                >
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  Add to Cart - {formatPrice(parseFloat(photo.price))}
                </Button>
              )}

              <Button
                variant="outline"
                className="w-full border-[#F39C12] text-[#F39C12] hover:bg-[#F39C12]/5"
                onClick={() => onBuyNow(photo)}
              >
                <Download className="w-4 h-4 mr-2" />
                Buy Now - {formatPrice(parseFloat(photo.price))}
              </Button>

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
                  {...getShareData()}
                  trigger={
                    <Button variant="outline" className="flex-1">
                      Share
                    </Button>
                  }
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
