import { useState } from "react";
import { PhotoModal } from "@/components/photo-modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ShoppingCart, Plus, Check, Trash2, Edit, Share2, Download } from "lucide-react";
import { EventSocialShare } from "@/components/event-social-share";
import { WatermarkedImage } from "@/components/watermarked-image";
import { useScreenshotProtection } from "@/hooks/use-screenshot-protection";
import { useCurrency } from "@/hooks/use-currency";
import { useAuth } from "@/hooks/use-auth-fixed";
import type { Photo } from "@shared/schema";

interface PhotoGalleryProps {
  photos: Photo[];
  onAddToCart: (photo: Photo) => void;
  onRemoveFromCart: (photoId: number) => void;
  onBuyNow: (photo: Photo) => void;
  onFreeDownload?: (photo: Photo) => void;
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

export function PhotoGallery({ photos, onAddToCart, onRemoveFromCart, onBuyNow, onFreeDownload, cart, isPhotographerView, onDeletePhoto, eventData }: PhotoGalleryProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const { formatPrice } = useCurrency();
  const { user } = useAuth();
  
  // Enable screenshot protection
  // Safe image-only protection enabled
  useScreenshotProtection(true);

  const getEventShareData = () => {
    if (!eventData) return null;
    return {
      title: `${eventData.name} - Event Photos`,
      description: eventData.description || `Discover amazing photos from ${eventData.name} event on Kieki`,
      url: window.location.href,
      imageUrl: eventData.coverImageUrl,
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

  const handleFreeDownload = (e: React.MouseEvent, photo: Photo) => {
    e.stopPropagation();
    if (onFreeDownload) {
      onFreeDownload(photo);
    }
  };

  const isFreePhoto = (photo: Photo) => {
    return parseFloat(photo.price) === 0;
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {photos.map((photo) => (
          <div
            key={photo.id}
            className="group cursor-pointer touch-manipulation"
            onClick={() => handlePhotoClick(photo)}
          >
            <div className="relative overflow-hidden rounded-lg bg-white shadow-md hover:shadow-lg transition-all duration-300 group-hover:-translate-y-1 aspect-[4/3]">
              <WatermarkedImage
                src={photo.thumbnailUrl || photo.url}
                alt={photo.title || 'Event photo'}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                showWatermark={true}
                watermarkText="Kieki"
              />
              
              {/* Price Badge - enhanced styling */}
              <div className="absolute bottom-3 left-3">
                <Badge className="bg-white/95 backdrop-blur-sm text-[#2C3E50] shadow-md text-sm font-semibold px-3 py-1.5 border border-white/20">
                  {formatPrice(parseFloat(photo.price))}
                </Badge>
              </div>

              {/* Action button - enhanced styling */}
              <div className="absolute bottom-3 right-3 z-10">
                {isFreePhoto(photo) ? (
                  <button
                    onClick={(e) => handleFreeDownload(e, photo)}
                    className="w-10 h-10 bg-green-600 hover:bg-green-700 text-white rounded-full flex items-center justify-center transition-colors touch-manipulation"
                    title="Free Download"
                  >
                    <Download className="w-5 h-5" />
                  </button>
                ) : !isPhotographerView && (
                  <>
                    {isInCart(photo.id) ? (
                      <div className="flex gap-2">
                      <button
                        onClick={(e) => handleRemoveFromCart(e, photo.id)}
                        className="w-10 h-10 bg-red-500/90 hover:bg-red-600 text-white rounded-full flex items-center justify-center transition-colors touch-manipulation"
                        title="Remove from cart"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                      <div className="w-10 h-10 bg-green-600 text-white rounded-full flex items-center justify-center">
                        <Check className="w-5 h-5" />
                      </div>
                      </div>
                    ) : (
                      <button
                        onClick={(e) => handleAddToCart(e, photo)}
                        className="w-10 h-10 bg-[#F39C12] hover:bg-[#F39C12]/90 text-white rounded-full flex items-center justify-center transition-colors touch-manipulation"
                        title="Add to cart"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    )}
                  </>
                )}
              </div>

              {/* Photo Management Controls - Show deletion for photo owners or admins */}
              {(isPhotographerView && onDeletePhoto && user && (
                // Show delete button if user is photo uploader, admin, super admin, or event organizer
                photo.uploaderId === user.id || 
                user.role === 'admin' || 
                user.role === 'super_admin'
              )) && (
                <div className="absolute top-3 right-3 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <button
                        className="w-10 h-10 bg-red-500/90 hover:bg-red-600 text-white rounded-full flex items-center justify-center transition-colors touch-manipulation"
                        onClick={(e) => e.stopPropagation()}
                        title={`Delete photo ${photo.uploaderId === user.id ? '(Your photo)' : '(Admin controls)'}`}
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete Photo</AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to delete this photo? This action cannot be undone.
                          {photo.uploaderId === user.id && (
                            <div className="mt-2 text-sm text-green-600 font-medium">
                              ✓ You uploaded this photo
                            </div>
                          )}
                          {(user.role === 'admin' || user.role === 'super_admin') && photo.uploaderId !== user.id && (
                            <div className="mt-2 text-sm text-orange-600 font-medium">
                              ⚠ Admin deletion: This photo was uploaded by another user
                            </div>
                          )}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={(e) => handleDeletePhoto(e, photo.id)}
                          className="bg-red-600 hover:bg-red-700"
                        >
                          Delete Photo
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              )}
            </div>

            {/* Photo Info */}
            {photo.title && (
              <div className="p-3">
                <p className="text-base font-medium text-[#2C3E50] truncate">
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
          <EventSocialShare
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
          onFreeDownload={onFreeDownload}
          isInCart={isInCart(selectedPhoto.id)}
          photos={photos}
          currentIndex={currentPhotoIndex}
          onNavigate={handleNavigatePhoto}
        />
      )}
    </>
  );
}
