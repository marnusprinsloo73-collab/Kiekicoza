import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, MapPin, Image, Share2 } from "lucide-react";
import { SocialShare } from "@/components/social-share";
import type { Event } from "@shared/schema";

interface EventCardProps {
  event: Event & { photoCount?: number };
}

export function EventCard({ event }: EventCardProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'upcoming':
        return 'bg-blue-100 text-blue-800';
      case 'archived':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getShareData = () => ({
    title: event.name,
    description: event.description || `Check out photos from ${event.name} event`,
    url: `${window.location.origin}/events/${event.id}`,
    imageUrl: event.coverImageUrl || undefined,
    hashtags: ['Kieki', 'EventPhotography', 'Photos', ...(event.tags || [])]
  });

  // Use cover image if available
  const getEventImage = () => {
    if (event.coverImageUrl) {
      return event.coverImageUrl;
    }
    // Return undefined to show placeholder
    return undefined;
  };

  const eventImage = getEventImage();

  return (
    <div className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow">
      {eventImage ? (
        <img
          src={eventImage}
          alt={event.name}
          className="w-full h-48 object-cover"
        />
      ) : (
        <div className="w-full h-48 bg-gradient-to-br from-[#F39C12] to-[#E67E22] flex items-center justify-center">
          <Image className="w-16 h-16 text-white/80" />
        </div>
      )}
      <div className="p-6">
        <div className="flex items-center justify-between mb-2">
          <Badge className={getStatusColor(event.status)}>
            {event.status}
          </Badge>
          <span className="text-[#6C757D] text-sm">
            {event.photoCount || 0} photos
          </span>
        </div>
        
        <h3 className="text-xl font-semibold text-[#2C3E50] mb-2">
          {event.name}
        </h3>
        
        {event.description && (
          <p className="text-[#6C757D] mb-4 line-clamp-2">
            {event.description}
          </p>
        )}
        
        <div className="flex items-center justify-between mb-4">
          <div className="text-sm text-[#6C757D]">
            <div className="flex items-center gap-1 mb-1">
              <Calendar className="w-4 h-4" />
              <span>{new Date(event.startDate).toLocaleDateString()}</span>
            </div>
            {event.location && (
              <div className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                <span>{event.location}</span>
              </div>
            )}
          </div>
        </div>

        {event.tags && event.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-4">
            {event.tags.slice(0, 3).map((tag) => (
              <Badge key={tag} variant="secondary" className="text-xs">
                {tag}
              </Badge>
            ))}
            {event.tags.length > 3 && (
              <Badge variant="secondary" className="text-xs">
                +{event.tags.length - 3} more
              </Badge>
            )}
          </div>
        )}
        
        <div className="flex gap-2">
          <Button asChild className="flex-1 bg-[#F39C12] hover:bg-[#F39C12]/90">
            <Link href={`/events/${event.id}`}>
              View Photos
            </Link>
          </Button>
          <SocialShare
            {...getShareData()}
            trigger={
              <Button variant="outline" size="icon" className="border-[#F39C12] text-[#F39C12] hover:bg-[#F39C12]/5">
                <Share2 className="w-4 h-4" />
              </Button>
            }
          />
        </div>
      </div>
    </div>
  );
}
