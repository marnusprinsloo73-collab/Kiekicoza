import { useState } from "react";
import { PhotoModal } from "@/components/photo-modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ShoppingCart, Plus, Check, Trash2, Edit } from "lucide-react";
import { useCurrency } from "@/hooks/use-currency";
import type { Photo } from "@shared/schema";

interface PhotoGalleryProps {
  photos: Photo[];
  onAddToCart: (photo: Photo) => void;
  onRemoveFromCart: (photoId: number) => void;
  cart: Photo[];
  isPhotographerView?: boolean;
  onDeletePhoto?: (photoId: number) => void;
}

export function PhotoGallery({ photos, onAddToCart, onRemoveFromCart, cart, isPhotographerView, onDeletePhoto }: PhotoGalleryProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);
  const { formatPrice } = useCurrency();

  const isInCart = (photoId: number) => {
    return cart.some(item => item.id === photoId);
  };

  const handlePhotoClick = (photo: Photo) => {
    setSelectedPhoto(photo);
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
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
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
              />
              
              {/* Hover Overlay */}
              <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-all flex items-center justify-center">
                <div className="opacity-0 group-hover:opacity-100 transition-opacity text-center">
                  <Badge className="bg-[#F39C12] text-white px-3 py-1 rounded-full text-sm font-semibold mb-3">
                    {formatPrice(parseFloat(photo.price))}
                  </Badge>
                  <div>
                    {isInCart(photo.id) ? (
                      <Button
                        onClick={(e) => handleRemoveFromCart(e, photo.id)}
                        className="bg-green-600 hover:bg-green-700 text-white"
                      >
                        <Check className="w-4 h-4 mr-2" />
                        Added
                      </Button>
                    ) : (
                      <Button
                        onClick={(e) => handleAddToCart(e, photo)}
                        className="bg-white text-[#2C3E50] hover:bg-gray-100"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Add to Cart
                      </Button>
                    )}
                  </div>
                </div>
              </div>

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
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="flex gap-1">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-8 w-8 p-0"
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
                {photo.tags && photo.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {photo.tags.slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="text-xs bg-[#F8F9FA] text-[#6C757D] px-2 py-1 rounded"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Photo Modal */}
      {selectedPhoto && (
        <PhotoModal
          photo={selectedPhoto}
          isOpen={!!selectedPhoto}
          onClose={() => setSelectedPhoto(null)}
          onAddToCart={onAddToCart}
          onRemoveFromCart={onRemoveFromCart}
          isInCart={isInCart(selectedPhoto.id)}
        />
      )}
    </>
  );
}
