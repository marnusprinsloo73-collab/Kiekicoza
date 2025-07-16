import { useState } from "react";
import { PhotoModal } from "@/components/photo-modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ShoppingCart, Plus, Check, Trash2, Edit, Share2 } from "lucide-react";
import { SocialShare } from "@/components/social-share";
import { useCurrency } from "@/hooks/use-currency";
import type { Photo } from "@shared/schema";

interface PhotoGalleryProps {
  photos: Photo[];
  onAddToCart: (photo: Photo) => void;
  onRemoveFromCart: (photoId: number) => void;
  onBuyNow: (photo: Photo) => void;
  cart: Photo[];
  isPhotographerView?: boolean;
  onDeletePhoto?: (photoId: number) => void;
  eventData?: {
    id: number;
    name: string;
    description?: string | null;
    coverImageUrl?: string | null;
    tags?: string[] | null;
  };
}

export function PhotoGallery({ photos, onAddToCart, onRemoveFromCart, onBuyNow, cart, isPhotographerView, onDeletePhoto, eventData }: PhotoGalleryProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const { formatPrice } = useCurrency();

  const getEventShareData = () => {
    if (!eventData) return null;
    return {
      title: `${eventData.name} - Event Photos`,
      description: eventData.description || `Discover amazing photos from ${eventData.name} event on Kieki`,
      url: window.location.href,
      imageUrl: eventData.coverImageUrl || (photos[0]?.url),
      hashtags: ['Kieki', 'EventPhotography', 'Photos', ...(eventData.tags || [])]
    };
  };

  const isInCart = (photoId: number) => {
    return cart.some(item => item.id === photoId);
  };

  const handlePhotoClick = (photo: Photo) => {
    const index = photos.findIndex(p => p.id === photo.id);
    setCurrentPhotoIndex(index);
    setSelectedPhoto(photo);
  };

  const handleNavigatePhoto = (index: number) => {
    if (index >= 0 && index < photos.length) {
      setCurrentPhotoIndex(index);
      setSelectedPhoto(photos[index]);
    }
  };

  const handleAddToCart = (e: React.MouseEvent, photo: Photo) => {
    e.stopPropagation();
    onAddToCart(photo);
  };

  const handleRemoveFromCart = (e: React.MouseEvent, photoId: number) => {
    e.stopPropagation();
    onRemoveFromCart(photoId);
  };

  const handleDeletePhoto = (e: React.MouseEvent, photoId: number) => {
    e.stopPropagation();
    if (onDeletePhoto) {
      onDeletePhoto(photoId);
    }
  };

  if (photos.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="max-w-md mx-auto">
          <div className="w-16 h-16 bg-[#F8F9FA] rounded-full flex items-center justify-center mx-auto mb-4">
            <ShoppingCart className="w-8 h-8 text-[#6C757D]" />
          </div>
          <h3 className="text-xl font-semibold text-[#2C3E50] mb-2">
            No photos available
          </h3>
          <p className="text-[#6C757D]">
            Photos will appear here once they are uploaded by the photographer.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-3 sm:gap-4">
        {photos.map((photo) => (
          <div
            key={photo.id}
            className="group cursor-pointer touch-manipulation"
            onClick={() => handlePhotoClick(photo)}
          >
            <div className="relative overflow-hidden rounded-lg bg-white shadow-sm hover:shadow-md transition-shadow aspect-square">
              <img
                src={photo.thumbnailUrl || photo.url}
                alt={photo.title || 'Event photo'}
                className="w-full h-full object-cover transition-transform group-hover:scale-105"
                loading="lazy"
              />
              
              {/* Mobile-friendly action button */}
              {!isPhotographerView && (
                <div className="absolute bottom-2 left-2 z-10">
                  {isInCart(photo.id) ? (
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => handleRemoveFromCart(e, photo.id)}
                        className="bg-white/90 hover:bg-red-50 text-red-600 hover:text-red-700 border-red-200 h-8 px-2 touch-manipulation"
                        title="Remove from cart"
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                      <Badge className="bg-green-600 text-white text-xs px-2 py-1 h-8 flex items-center">
                        <Check className="w-3 h-3 mr-1" />
                        In Cart
                      </Badge>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      onClick={(e) => handleAddToCart(e, photo)}
                      className="bg-[#F39C12] hover:bg-[#F39C12]/90 text-white h-8 px-3 touch-manipulation"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      <span className="hidden sm:inline">Cart</span>
                    </Button>
                  )}
                </div>
              )}

              {/* Watermark */}
              <div className="absolute bottom-2 right-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
                KIEKI PREVIEW
              </div>

              {/* Price Badge */}
              <div className="absolute top-2 left-2">
                <Badge className="bg-white text-[#2C3E50] shadow-sm">
                  {formatPrice(parseFloat(photo.price))}
                </Badge>
              </div>

              {/* Cart indicator */}
              {isInCart(photo.id) && !isPhotographerView && (
                <div className="absolute top-2 right-2">
                  <div className="bg-green-600 text-white rounded-full w-6 h-6 flex items-center justify-center">
                    <Check className="w-3 h-3" />
                  </div>
                </div>
              )}

              {/* Photographer Controls */}
              {isPhotographerView && (
                <div className="absolute top-2 right-2 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <div className="flex gap-1">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-8 w-8 p-0 touch-manipulation"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Photo</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete this photo? This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={(e) => handleDeletePhoto(e, photo.id)}
                            className="bg-red-600 hover:bg-red-700"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              )}
            </div>

            {/* Photo Info */}
            {photo.title && (
              <div className="p-2">
                <p className="text-sm font-medium text-[#2C3E50] truncate">
                  {photo.title}
                </p>

              </div>
            )}
          </div>
        ))}
      </div>

      {/* Floating Share Button for Event */}
      {eventData && getEventShareData() && (
        <div className="fixed bottom-6 right-6 z-50">
          <SocialShare
            {...getEventShareData()!}
            trigger={
              <Button 
                size="lg"
                className="rounded-full bg-[#F39C12] hover:bg-[#F39C12]/90 shadow-lg hover:shadow-xl transition-all duration-300"
              >
                <Share2 className="w-5 h-5 mr-2" />
                Share Event
              </Button>
            }
          />
        </div>
      )}

      {/* Photo Modal */}
      {selectedPhoto && (
        <PhotoModal
          photo={selectedPhoto}
          isOpen={!!selectedPhoto}
          onClose={() => setSelectedPhoto(null)}
          onAddToCart={onAddToCart}
          onRemoveFromCart={onRemoveFromCart}
          onBuyNow={onBuyNow}
          isInCart={isInCart(selectedPhoto.id)}
          photos={photos}
          currentIndex={currentPhotoIndex}
          onNavigate={handleNavigatePhoto}
        />
      )}
    </>
  );
}
