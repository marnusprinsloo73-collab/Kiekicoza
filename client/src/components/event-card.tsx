import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, MapPin, Image } from "lucide-react";
import type { Event } from "@shared/schema";

interface EventCardProps {
  event: Event;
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

  // Use first image from event's description or fallback to stock photo
  const getEventImage = () => {
    // For demo purposes, use event name to determine image
    if (event.name.toLowerCase().includes('wedding')) {
      return 'https://images.unsplash.com/photo-1519741497674-611481863552?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&h=300';
    } else if (event.name.toLowerCase().includes('soccer') || event.name.toLowerCase().includes('championship')) {
      return 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&h=300';
    } else if (event.name.toLowerCase().includes('tech') || event.name.toLowerCase().includes('summit')) {
      return 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&h=300';
    }
    // Default fallback
    return 'https://images.unsplash.com/photo-1519741497674-611481863552?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&h=300';
  };

  return (
    <div className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow">
      <img
        src={getEventImage()}
        alt={event.name}
        className="w-full h-48 object-cover"
      />
      <div className="p-6">
        <div className="flex items-center justify-between mb-2">
          <Badge className={getStatusColor(event.status)}>
            {event.status}
          </Badge>
          <span className="text-[#6C757D] text-sm">
            {/* TODO: Get actual photo count */}
            152 photos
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
        
        <Button asChild className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90">
          <Link href={`/events/${event.id}`}>
            View Photos
          </Link>
        </Button>
      </div>
    </div>
  );
}
