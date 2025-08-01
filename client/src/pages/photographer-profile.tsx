import { useState } from "react";
import { useParams, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  MapPin, 
  Phone, 
  Globe, 
  Calendar,
  Camera,
  Star,
  Award,
  Users,
  Image as ImageIcon,
  MessageCircle,
  Share2,
  Instagram,
  Facebook,
  Twitter,
  ExternalLink,
  Mail,
  CheckCircle
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth-fixed";
import type { PhotographerProfile, Photo, Event, User } from "@shared/schema";

export default function PhotographerProfile() {
  const { photographerId } = useParams<{ photographerId: string }>();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("about");

  // Fetch photographer profile
  const { data: profile, isLoading, error } = useQuery<PhotographerProfile & { user: User }>({
    queryKey: [`/api/photographer-profiles/${photographerId}`],
    enabled: !!photographerId,
    retry: (failureCount, error: any) => {
      // Don't retry if it's a 403 (profile not completed) error
      if (error?.response?.status === 403) {
        return false;
      }
      return failureCount < 3;
    },
  });

  // Fetch photographer's photos
  const { data: photos = [] } = useQuery<Photo[]>({
    queryKey: [`/api/photographer-profiles/${photographerId}/photos`],
    enabled: !!photographerId,
  });

  // Fetch photographer's events
  const { data: events = [] } = useQuery<Event[]>({
    queryKey: [`/api/photographer-profiles/${photographerId}/events`],
    enabled: !!photographerId,
  });

  // Fetch photographer's reviews
  const { data: reviews = [] } = useQuery<any[]>({
    queryKey: [`/api/photographer-profiles/${photographerId}/reviews`],
    enabled: !!photographerId,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F39C12] mx-auto mb-4"></div>
          <p className="text-[#6C757D]">Loading photographer profile...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    // Check if it's a 403 error (profile not completed)
    if (error && (error as any).response?.status === 403) {
      return (
        <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
          <div className="text-center max-w-md mx-auto px-4">
            <div className="w-16 h-16 bg-[#F39C12] rounded-full flex items-center justify-center mx-auto mb-4">
              <Camera className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-[#2C3E50] mb-2">Profile Not Ready</h1>
            <p className="text-[#6C757D] mb-4">
              This photographer is still completing their profile setup. Please check back later!
            </p>
            <Button asChild className="bg-[#F39C12] hover:bg-[#F39C12]/90">
              <Link href="/">Browse Other Photographers</Link>
            </Button>
          </div>
        </div>
      );
    }
    
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-[#2C3E50] mb-2">Profile Not Found</h1>
          <p className="text-[#6C757D] mb-4">The photographer profile you're looking for doesn't exist.</p>
          <Button asChild className="bg-[#F39C12] hover:bg-[#F39C12]/90">
            <Link href="/">Back to Home</Link>
          </Button>
        </div>
      </div>
    );
  }

  const whatsappUrl = profile.whatsappNumber 
    ? `https://wa.me/${profile.whatsappNumber.replace(/[^0-9]/g, '')}?text=Hi ${profile.displayName}, I found your profile on Kieki and would like to discuss photography services.`
    : null;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${profile.displayName} - Photographer`,
          text: `Check out ${profile.displayName}'s photography portfolio on Kieki`,
          url: window.location.href,
        });
      } catch (error) {
        console.log('Error sharing:', error);
      }
    } else {
      // Fallback: copy to clipboard
      navigator.clipboard.writeText(window.location.href);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      {/* Cover Image */}
      <div className="relative h-64 md:h-80 bg-gradient-to-r from-[#F39C12] to-[#E67E22] overflow-hidden">
        {profile.coverImageUrl && (
          <img
            src={profile.coverImageUrl}
            alt="Cover"
            className="w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-black bg-opacity-30"></div>
        
        {/* Profile Header */}
        <div className="absolute bottom-0 left-0 right-0 p-6">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row items-start md:items-end gap-4">
              <Avatar className="w-24 h-24 border-4 border-white">
                <AvatarImage src={profile.profileImageUrl} alt={profile.displayName} />
                <AvatarFallback className="bg-[#F39C12] text-white text-2xl">
                  {profile.displayName?.charAt(0) || profile.user.firstName?.charAt(0) || '?'}
                </AvatarFallback>
              </Avatar>
              
              <div className="flex-1 text-white">
                <div className="flex items-center gap-2 mb-2">
                  <h1 className="text-3xl font-bold">{profile.displayName}</h1>
                  {profile.isVerified && (
                    <CheckCircle className="w-6 h-6 text-blue-400" />
                  )}
                </div>
                <p className="text-lg opacity-90 mb-2">{profile.bio}</p>
                <div className="flex items-center gap-4 text-sm opacity-80">
                  {profile.location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-4 h-4" />
                      {profile.location}
                    </span>
                  )}
                  {profile.yearsExperience && (
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      {profile.yearsExperience} years experience
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    {profile.avgRating} ({profile.totalReviews} reviews)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Profile Info */}
          <div className="lg:col-span-1">
            <Card className="sticky top-8">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Camera className="w-5 h-5" />
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {whatsappUrl && (
                  <Button asChild className="w-full bg-green-600 hover:bg-green-700">
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="w-4 h-4 mr-2" />
                      WhatsApp Chat
                    </a>
                  </Button>
                )}
                
                {profile.phoneNumber && (
                  <Button asChild variant="outline" className="w-full">
                    <a href={`tel:${profile.phoneNumber}`}>
                      <Phone className="w-4 h-4 mr-2" />
                      Call Now
                    </a>
                  </Button>
                )}
                
                {profile.user?.email && (
                  <Button asChild variant="outline" className="w-full">
                    <a href={`mailto:${profile.user.email}?subject=Photography Inquiry from Kieki`}>
                      <Mail className="w-4 h-4 mr-2" />
                      Send Email
                    </a>
                  </Button>
                )}
                
                <Button variant="outline" className="w-full" onClick={handleShare}>
                  <Share2 className="w-4 h-4 mr-2" />
                  Share Profile
                </Button>
              </CardContent>
            </Card>

            {/* Statistics */}
            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Statistics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-[#F39C12]">{profile.totalPhotos}</div>
                    <div className="text-sm text-[#6C757D]">Photos</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-[#F39C12]">{events.length}</div>
                    <div className="text-sm text-[#6C757D]">Events</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-[#F39C12]">{profile.profileViews}</div>
                    <div className="text-sm text-[#6C757D]">Profile Views</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-[#F39C12]">{profile.totalReviews}</div>
                    <div className="text-sm text-[#6C757D]">Reviews</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Contact Info */}
            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Contact Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {profile.businessName && (
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#6C757D]" />
                    <span className="text-sm">{profile.businessName}</span>
                  </div>
                )}
                
                {profile.phoneNumber && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#6C757D]" />
                    <span className="text-sm">{profile.phoneNumber}</span>
                  </div>
                )}
                
                {profile.website && (
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[#6C757D]" />
                    <a 
                      href={profile.website} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-sm text-[#F39C12] hover:underline"
                    >
                      Visit Website
                    </a>
                  </div>
                )}
                
                {/* Social Media */}
                <div className="flex gap-2 pt-2">
                  {profile.socialInstagram && (
                    <Button size="sm" variant="outline" asChild>
                      <a href={profile.socialInstagram} target="_blank" rel="noopener noreferrer">
                        <Instagram className="w-4 h-4" />
                      </a>
                    </Button>
                  )}
                  {profile.socialFacebook && (
                    <Button size="sm" variant="outline" asChild>
                      <a href={profile.socialFacebook} target="_blank" rel="noopener noreferrer">
                        <Facebook className="w-4 h-4" />
                      </a>
                    </Button>
                  )}
                  {profile.socialTwitter && (
                    <Button size="sm" variant="outline" asChild>
                      <a href={profile.socialTwitter} target="_blank" rel="noopener noreferrer">
                        <Twitter className="w-4 h-4" />
                      </a>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Main Content */}
          <div className="lg:col-span-2">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="about">About</TabsTrigger>
                <TabsTrigger value="portfolio">Portfolio</TabsTrigger>
                <TabsTrigger value="events">Events</TabsTrigger>
                <TabsTrigger value="reviews">Reviews</TabsTrigger>
              </TabsList>
              
              <TabsContent value="about" className="space-y-6">
                <AboutTab profile={profile} />
              </TabsContent>
              
              <TabsContent value="portfolio" className="space-y-6">
                <PortfolioTab photos={photos} />
              </TabsContent>
              
              <TabsContent value="events" className="space-y-6">
                <EventsTab events={events} />
              </TabsContent>
              
              <TabsContent value="reviews" className="space-y-6">
                <ReviewsTab reviews={reviews} />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}

function AboutTab({ profile }: { profile: PhotographerProfile }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>About {profile.displayName}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-[#6C757D] leading-relaxed">{profile.bio}</p>
        </CardContent>
      </Card>
      
      {profile.specialties && profile.specialties.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Photography Specialties</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {profile.specialties.map((specialty, index) => (
                <Badge key={index} variant="secondary">
                  {specialty}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      {profile.servicesOffered && profile.servicesOffered.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Services Offered</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {profile.servicesOffered.map((service, index) => (
                <li key={index} className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  <span>{service}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      
      {profile.equipmentList && profile.equipmentList.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Equipment</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {profile.equipmentList.map((equipment, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#6C757D]" />
                  <span className="text-sm">{equipment}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      {profile.awards && profile.awards.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Awards & Recognition</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {profile.awards.map((award, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-yellow-600" />
                  <span>{award}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function PortfolioTab({ photos }: { photos: Photo[] }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5" />
            Portfolio ({photos.length} photos)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {photos.length === 0 ? (
            <div className="text-center py-8">
              <ImageIcon className="w-12 h-12 mx-auto text-[#6C757D] mb-4" />
              <p className="text-[#6C757D]">No photos available yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {photos.map((photo) => (
                <div key={photo.id} className="relative group">
                  <img
                    src={photo.thumbnailUrl || photo.url}
                    alt={photo.title}
                    className="w-full h-48 object-cover rounded-lg"
                  />
                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all duration-300 rounded-lg flex items-center justify-center">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                      asChild
                    >
                      <Link href={`/photos/${photo.id}`}>
                        View Photo
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function EventsTab({ events }: { events: Event[] }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Recent Events ({events.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <div className="text-center py-8">
              <Calendar className="w-12 h-12 mx-auto text-[#6C757D] mb-4" />
              <p className="text-[#6C757D]">No events available yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              {events.map((event) => (
                <div key={event.id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-[#2C3E50]">{event.name}</h3>
                      {event.description && (
                        <p className="text-sm text-[#6C757D] mt-1">{event.description}</p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-sm text-[#6C757D]">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {new Date(event.startDate).toLocaleDateString()}
                        </span>
                        {event.location && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-4 h-4" />
                            {event.location}
                          </span>
                        )}
                      </div>
                    </div>
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/events/${event.id}`}>
                        View Event
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ReviewsTab({ reviews }: { reviews: any[] }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Client Reviews ({reviews.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {reviews.length === 0 ? (
            <div className="text-center py-8">
              <Star className="w-12 h-12 mx-auto text-[#6C757D] mb-4" />
              <p className="text-[#6C757D]">No reviews available yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((review, index) => (
                <div key={index} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{review.clientName}</span>
                        <div className="flex items-center">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              className={`w-4 h-4 ${
                                i < review.rating 
                                  ? 'fill-yellow-400 text-yellow-400' 
                                  : 'text-gray-300'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-[#6C757D]">
                        {new Date(review.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <p className="text-[#6C757D]">{review.comment}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}