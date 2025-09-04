import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Users, Globe, Phone, Mail } from "lucide-react";
import { EventCard } from "@/components/event-card";

// Hero Image Carousel Component
function HeroImageCarousel({ heroImages, schoolName }: { heroImages: any[], schoolName: string }) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    if (heroImages.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % heroImages.length);
    }, 5000); // Change image every 5 seconds

    return () => clearInterval(interval);
  }, [heroImages.length]);

  if (!heroImages || heroImages.length === 0) return null;

  return (
    <div className="absolute inset-0 overflow-hidden">
      {heroImages.map((image: any, index: number) => (
        <div
          key={`${image.key}-${index}`}
          className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
            index === currentImageIndex ? 'opacity-30' : 'opacity-0'
          }`}
        >
          <img
            src={image.url}
            alt={image.caption || schoolName}
            className="w-full h-full object-cover"
            loading={index === 0 ? 'eager' : 'lazy'}
          />
        </div>
      ))}
      
      {/* Image indicators */}
      {heroImages.length > 1 && (
        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-2 z-10">
          {heroImages.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentImageIndex(index)}
              className={`w-2 h-2 rounded-full transition-all duration-300 ${
                index === currentImageIndex ? 'bg-white w-8' : 'bg-white/50'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface SchoolData {
  school: {
    id: number;
    schoolName: string;
    schoolCode: string;
    email: string;
    phoneNumber?: string;
    address?: string;
    website?: string;
    establishedYear?: number;
    studentCount?: number;
    description?: string;
    logoUrl?: string;
    isVerified: boolean;
    isPublic?: boolean;
  };
  page?: {
    heroTitle?: string;
    heroSubtitle?: string;
    heroImages?: Array<{url: string; caption?: string}>;
    aboutTitle?: string;
    aboutContent?: string;
    aboutImages?: Array<{url: string; caption?: string}>;
    showUpcomingEvents: boolean;
  };
  events: Array<{
    id: number;
    name: string;
    slug: string | null;
    description: string | null;
    location: string | null;
    startDate: Date;
    endDate: Date;
    isPublic: boolean | null;
    status: string;
    category: string | null;
    schoolAffiliation: string | null;
    tags: string[] | null;
    coverImageUrl: string | null;
    coverStorageProvider: string | null;
    coverStorageKey: string | null;
    organizerId: number;
    collaboratorIds: number[] | null;
    defaultPhotoPrice: string | null;
    schoolPassword: string | null;
    createdAt: Date | null;
    passwordProtected?: boolean | null;
    coverImage?: string | null; // Legacy field for compatibility
  }>;
  isPreviewMode?: boolean;
  isPublic?: boolean;
}

export default function SchoolPage() {
  const [match, params] = useRoute("/schools/:schoolCode");
  const [schoolData, setSchoolData] = useState<SchoolData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.schoolCode) return;

    const fetchSchoolData = async () => {
      try {
        setLoading(true);
        
        // Check if preview mode is requested in URL
        const urlParams = new URLSearchParams(window.location.search);
        const isPreview = urlParams.get('preview') === 'true';
        
        const url = `/api/schools/${params.schoolCode}${isPreview ? '?preview=true' : ''}`;
        const response = await fetch(url, { credentials: 'include' });
        
        if (!response.ok) {
          const errorData = await response.json();
          
          if (response.status === 403 && errorData.isPrivate) {
            throw new Error("This school page is currently private and not visible to the public.");
          } else if (response.status === 404) {
            throw new Error("School not found");
          } else {
            throw new Error(errorData.message || "Failed to load school data");
          }
        }

        const data = await response.json();
        setSchoolData(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    };

    fetchSchoolData();
  }, [params?.schoolCode]);

  if (!match) return null;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F39C12] mx-auto mb-4"></div>
          <p className="text-gray-600">Loading school information...</p>
        </div>
      </div>
    );
  }

  if (error || !schoolData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="max-w-md mx-auto">
          <CardContent className="text-center p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">School Not Found</h2>
            <p className="text-gray-600 mb-6">{error || "The requested school page could not be found."}</p>
            <Button asChild>
              <a href="/">Return Home</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { school, page, events } = schoolData;
  const upcomingEvents = events?.filter(event => event.status === "upcoming" || event.status === "In Progress") || [];

  // Debug hero images data
  console.log('🏫 [SCHOOL-PAGE] Hero images debug:', {
    hasPage: !!page,
    heroImages: page?.heroImages,
    heroImagesLength: page?.heroImages?.length,
    firstImageUrl: page?.heroImages?.[0]?.url,
    timestamp: new Date().toISOString()
  });

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Preview Mode Banner */}
      {schoolData.isPreviewMode && (
        <div className="bg-orange-600 text-white py-3 px-4 text-center">
          <div className="max-w-6xl mx-auto flex items-center justify-center space-x-2">
            <Badge variant="secondary" className="bg-white text-orange-600 border-0">
              PREVIEW MODE
            </Badge>
            <span className="text-sm">
              You're viewing this page in preview mode. 
              {!schoolData.isPublic && (
                <span className="font-medium ml-1">This page is currently private and not visible to the public.</span>
              )}
            </span>
          </div>
        </div>
      )}
      
      {/* Hero Section */}
      <div className="relative bg-gradient-to-r from-[#1e3a8a] to-[#3b82f6] text-white">
        <HeroImageCarousel heroImages={page?.heroImages || []} schoolName={school.schoolName} />
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          <div className="text-center">
            {school.logoUrl && (
              <img
                src={school.logoUrl}
                alt={`${school.schoolName} Logo`}
                className="h-20 w-auto mx-auto mb-6"
              />
            )}
            
            <h1 className="text-4xl md:text-6xl font-bold mb-4">
              {page?.heroTitle || school.schoolName}
            </h1>
            
            {page?.heroSubtitle && (
              <p className="text-xl md:text-2xl text-gray-100 mb-6 max-w-3xl mx-auto">
                {page.heroSubtitle}
              </p>
            )}
            
            <div className="flex flex-wrap justify-center gap-4 text-sm">
              {school.establishedYear && (
                <Badge variant="secondary" className="bg-white/20 text-white border-white/30">
                  <Calendar className="w-4 h-4 mr-1" />
                  Est. {school.establishedYear}
                </Badge>
              )}
              
              {school.studentCount && (
                <Badge variant="secondary" className="bg-white/20 text-white border-white/30">
                  <Users className="w-4 h-4 mr-1" />
                  {school.studentCount.toLocaleString()} Students
                </Badge>
              )}
              
              {school.isVerified && (
                <Badge variant="secondary" className="bg-green-500/80 text-white border-green-400">
                  ✓ Verified School
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* About Section */}
            {page?.aboutContent && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-2xl text-[#1e3a8a]">
                    {page.aboutTitle || "About Our School"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="prose prose-gray max-w-none">
                    <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                      {page.aboutContent}
                    </p>
                  </div>
                  
                  {page.aboutImages && page.aboutImages.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                      {page.aboutImages.map((image, index) => (
                        <img
                          key={index}
                          src={image.url}
                          alt={image.caption || `School image ${index + 1}`}
                          className="rounded-lg shadow-md w-full h-48 object-cover"
                        />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Event Categories */}
            {page?.showUpcomingEvents !== false && events.length > 0 && (() => {
              // Group events by category
              const classEvents = events.filter(event => event.category === 'class');
              const individualEvents = events.filter(event => event.category === 'individual');
              const sportsEvents = events.filter(event => event.category === 'sports');
              
              return (
                <div className="space-y-8">
                  <div className="text-center">
                    <h2 className="text-3xl font-bold text-[#1e3a8a] mb-2">Our Photo Events</h2>
                    <p className="text-gray-600">Browse our events by category</p>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {/* Class Events */}
                    <Card className="h-fit">
                      <CardHeader className="text-center">
                        <CardTitle className="text-xl text-[#1e3a8a] flex items-center justify-center gap-2">
                          <Users className="w-5 h-5" />
                          Class Events
                        </CardTitle>
                        <CardDescription>
                          Group photos and class activities
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {classEvents.length > 0 ? (
                          classEvents.map((event) => (
                            <EventCard key={event.id} event={event} />
                          ))
                        ) : (
                          <p className="text-gray-500 text-center py-4">No class events yet</p>
                        )}
                      </CardContent>
                    </Card>

                    {/* Individual Events */}
                    <Card className="h-fit">
                      <CardHeader className="text-center">
                        <CardTitle className="text-xl text-[#1e3a8a] flex items-center justify-center gap-2">
                          <Users className="w-5 h-5" />
                          Individual Events
                        </CardTitle>
                        <CardDescription>
                          Portraits and personal photos
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {individualEvents.length > 0 ? (
                          individualEvents.map((event) => (
                            <EventCard key={event.id} event={event} />
                          ))
                        ) : (
                          <p className="text-gray-500 text-center py-4">No individual events yet</p>
                        )}
                      </CardContent>
                    </Card>

                    {/* Sports Events */}
                    <Card className="h-fit">
                      <CardHeader className="text-center">
                        <CardTitle className="text-xl text-[#1e3a8a] flex items-center justify-center gap-2">
                          <Users className="w-5 h-5" />
                          Sports Events
                        </CardTitle>
                        <CardDescription>
                          Sports matches and competitions
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {sportsEvents.length > 0 ? (
                          sportsEvents.map((event) => (
                            <EventCard key={event.id} event={event} />
                          ))
                        ) : (
                          <p className="text-gray-500 text-center py-4">No sports events yet</p>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Contact Information */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg text-[#1e3a8a]">Contact Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {school.email && (
                  <div className="flex items-center text-gray-600">
                    <Mail className="w-5 h-5 mr-3 text-[#F39C12]" />
                    <a href={`mailto:${school.email}`} className="hover:text-[#F39C12] transition-colors">
                      {school.email}
                    </a>
                  </div>
                )}
                
                {school.phoneNumber && (
                  <div className="flex items-center text-gray-600">
                    <Phone className="w-5 h-5 mr-3 text-[#F39C12]" />
                    <a href={`tel:${school.phoneNumber}`} className="hover:text-[#F39C12] transition-colors">
                      {school.phoneNumber}
                    </a>
                  </div>
                )}
                
                {school.address && (
                  <div className="flex items-start text-gray-600">
                    <MapPin className="w-5 h-5 mr-3 text-[#F39C12] mt-0.5" />
                    <span>{school.address}</span>
                  </div>
                )}
                
                {school.website && (
                  <div className="flex items-center text-gray-600">
                    <Globe className="w-5 h-5 mr-3 text-[#F39C12]" />
                    <a 
                      href={school.website.startsWith('http') ? school.website : `https://${school.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#F39C12] transition-colors"
                    >
                      {school.website.replace(/^https?:\/\//, '')}
                    </a>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg text-[#1e3a8a]">Quick Facts</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {school.establishedYear && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Established</span>
                    <span className="font-medium">{school.establishedYear}</span>
                  </div>
                )}
                
                {school.studentCount && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Students</span>
                    <span className="font-medium">{school.studentCount.toLocaleString()}</span>
                  </div>
                )}
                
                <div className="flex justify-between">
                  <span className="text-gray-600">Photo Events</span>
                  <span className="font-medium">{events.length}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}