import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SocialShare } from "@/components/social-share";
import { Calendar, MapPin, Image, Users, Camera } from "lucide-react";
import { Link } from "wouter";
import type { Event } from "@shared/schema";

export function ShareEventPage() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();

  const { data: event, isLoading, error } = useQuery<Event>({
    queryKey: ['/api/events', id],
    enabled: !!id
  });

  const { data: photoCount } = useQuery<{ count: number }>({
    queryKey: ['/api/events', id, 'photos', 'count'],
    enabled: !!id
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F39C12]"></div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">Event Not Found</h1>
          <p className="text-gray-600 mb-6">The event you're looking for doesn't exist or has been removed.</p>
          <Button asChild>
            <Link href="/">Back to Events</Link>
          </Button>
        </div>
      </div>
    );
  }

  const getShareData = () => ({
    title: `${event.name} - Event Photos on Kieki`,
    description: event.description || `Discover amazing photos from ${event.name}. Professional event photography available for purchase and download.`,
    url: `${window.location.origin}/events/${event.id}`,
    imageUrl: event.coverImageUrl,
    hashtags: ['Kieki', 'EventPhotography', 'Photos', ...(event.tags || [])]
  });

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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <div className="relative">
        {event.coverImageUrl ? (
          <div className="h-96 bg-cover bg-center relative" style={{ backgroundImage: `url(${event.coverImageUrl})` }}>
            <div className="absolute inset-0 bg-black bg-opacity-50" />
          </div>
        ) : (
          <div className="h-96 bg-gradient-to-br from-[#F39C12] to-[#E67E22] relative">
            <div className="absolute inset-0 flex items-center justify-center">
              <Camera className="w-32 h-32 text-white/30" />
            </div>
          </div>
        )}
        
        <div className="absolute inset-0 flex items-center justify-center text-center text-white p-6">
          <div>
            <h1 className="text-4xl md:text-6xl font-bold mb-4">{event.name}</h1>
            {event.description && (
              <p className="text-xl md:text-2xl text-white/90 max-w-2xl mx-auto">
                {event.description}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Event Details */}
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-white rounded-xl shadow-lg p-8 mb-8">
          <div className="flex flex-wrap items-center gap-4 mb-6">
            <Badge className={getStatusColor(event.status)}>
              {event.status}
            </Badge>
            {photoCount && (
              <div className="flex items-center text-gray-600">
                <Image className="w-4 h-4 mr-2" />
                <span>{photoCount.count} photos available</span>
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-8 mb-8">
            <div>
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Event Details</h3>
              <div className="space-y-3">
                <div className="flex items-center text-gray-600">
                  <Calendar className="w-5 h-5 mr-3" />
                  <span>{new Date(event.startDate).toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}</span>
                </div>
                {event.location && (
                  <div className="flex items-center text-gray-600">
                    <MapPin className="w-5 h-5 mr-3" />
                    <span>{event.location}</span>
                  </div>
                )}
                <div className="flex items-center text-gray-600">
                  <Users className="w-5 h-5 mr-3" />
                  <span>Professional event photography</span>
                </div>
              </div>
            </div>

            {event.tags && event.tags.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Tags</h3>
                <div className="flex flex-wrap gap-2">
                  {event.tags.map((tag) => (
                    <Badge key={tag} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Call to Action */}
          <div className="text-center">
            <h3 className="text-2xl font-bold text-gray-800 mb-4">
              Share this amazing event with your friends!
            </h3>
            <p className="text-gray-600 mb-6">
              Help spread the word about this incredible event and its professional photography.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Button asChild size="lg" className="bg-[#F39C12] hover:bg-[#F39C12]/90">
                <Link href={`/events/${event.id}`}>
                  <Image className="w-5 h-5 mr-2" />
                  View All Photos
                </Link>
              </Button>
              
              <SocialShare
                {...getShareData()}
                trigger={
                  <Button variant="outline" size="lg" className="border-[#F39C12] text-[#F39C12] hover:bg-[#F39C12]/5">
                    Share Event
                  </Button>
                }
              />
            </div>
          </div>
        </div>

        {/* About Kieki */}
        <div className="bg-white rounded-xl shadow-lg p-8">
          <div className="text-center">
            <div className="text-3xl font-bold mb-4 relative inline-block">
              k<span className="relative">i<span className="absolute -top-1 -right-1 w-2 h-2 bg-[#F39C12] rounded-full"></span></span>eki
            </div>
            <h3 className="text-xl font-semibold text-gray-800 mb-4">
              Professional Event Photography Platform
            </h3>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Kieki connects event attendees with professional photographers, 
              making it easy to purchase and download high-quality event photos. 
              Discover memories that last a lifetime.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}