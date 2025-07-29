import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { PhotoModal } from "@/components/photo-modal";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { Photo, Event } from "@shared/schema";

export default function PhotoDetail() {
  const { photoId, eventSlug } = useParams();
  const [, setLocation] = useLocation();
  const [showModal, setShowModal] = useState(true);

  const { data: photoData, isLoading } = useQuery({
    queryKey: [`/api/photos/${photoId}`],
    enabled: !!photoId,
  });

  const photo = photoData as Photo & { event: Event };

  // Redirect to event page when modal closes
  const handleModalClose = () => {
    setShowModal(false);
    if (photo?.event) {
      const eventUrl = photo.event.slug 
        ? `/events/${photo.event.slug}` 
        : `/events/${photo.event.id}`;
      setLocation(eventUrl);
    } else {
      setLocation('/');
    }
  };

  // Redirect to event page directly if accessed without modal intent
  useEffect(() => {
    if (!showModal && photo?.event) {
      const eventUrl = photo.event.slug 
        ? `/events/${photo.event.slug}` 
        : `/events/${photo.event.id}`;
      setLocation(eventUrl);
    }
  }, [showModal, photo, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-white text-lg">Loading photo...</div>
      </div>
    );
  }

  if (!photo) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white">
        <h1 className="text-2xl font-bold mb-4">Photo Not Found</h1>
        <p className="text-gray-400 mb-6">The photo you're looking for doesn't exist or has been removed.</p>
        <Button 
          onClick={() => setLocation('/')}
          variant="outline"
          className="text-white border-white hover:bg-white hover:text-black"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Go Home
        </Button>
      </div>
    );
  }

  return (
    <>
      {/* Background overlay */}
      <div className="fixed inset-0 bg-black z-40" />
      
      {/* Header with event link */}
      <div className="fixed top-0 left-0 right-0 z-50 p-4 bg-black/80 backdrop-blur">
        <div className="flex items-center justify-between">
          <Button
            onClick={handleModalClose}
            variant="ghost"
            size="sm"
            className="text-white hover:bg-white/20"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Event
          </Button>
          
          {photo.event && (
            <Button
              onClick={() => {
                const eventUrl = photo.event.slug 
                  ? `/events/${photo.event.slug}` 
                  : `/events/${photo.event.id}`;
                setLocation(eventUrl);
              }}
              variant="outline"
              size="sm"
              className="text-white border-white hover:bg-white hover:text-black"
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              View Event
            </Button>
          )}
        </div>
      </div>

      {/* Photo Modal */}
      {showModal && (
        <PhotoModal
          photo={photo}
          isOpen={true}
          onClose={handleModalClose}
          onAddToCart={() => {}}
          onRemoveFromCart={() => {}}
          onBuyNow={() => {}}
          isInCart={false}
          photos={[photo]}
          currentIndex={0}
          onNavigate={() => {}}
        />
      )}
    </>
  );
}