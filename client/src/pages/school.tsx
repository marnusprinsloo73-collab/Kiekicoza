import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Users, Globe, Mail, Phone, Eye, Bell, ArrowLeft } from "lucide-react";
import { EventCard } from "@/components/event-card";

export default function SchoolPage() {
  const { code } = useParams();
  const [, setLocation] = useLocation();

  const { data: school, isLoading: schoolLoading } = useQuery({
    queryKey: [`/api/schools/${code}`],
    queryFn: async () => {
      const response = await fetch(`/api/schools/${code}`);
      if (!response.ok) {
        throw new Error('School not found');
      }
      return response.json();
    },
    enabled: !!code
  });

  const { data: events, isLoading: eventsLoading } = useQuery({
    queryKey: [`/api/events?organizerId=${school?.userId}`],
    queryFn: async () => {
      const response = await fetch(`/api/events?organizerId=${school?.userId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch events');
      }
      return response.json();
    },
    enabled: !!school?.userId
  });

  if (schoolLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F39C12]"></div>
      </div>
    );
  }

  if (!school) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-[#2C3E50] mb-4">School Not Found</h1>
          <p className="text-[#6C757D] mb-6">The school you're looking for doesn't exist or isn't available.</p>
          <Button onClick={() => setLocation('/')} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
        </div>
      </div>
    );
  }

  const currentDate = new Date();
  
  const upcomingEvents = events?.filter((event: any) => 
    new Date(event.startDate) > currentDate
  ) || [];

  const activeEvents = events?.filter((event: any) => 
    new Date(event.startDate) <= currentDate && new Date(event.endDate) >= currentDate
  ) || [];

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-[#1e3a8a] to-[#f97316] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-4">
              {school.schoolName}
            </h1>
            <p className="text-xl md:text-2xl mb-8">
              Capturing memories, creating lasting moments
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Button 
                size="lg" 
                className="bg-white text-[#1e3a8a] hover:bg-gray-100"
                onClick={() => {
                  const firstEvent = upcomingEvents[0] || activeEvents[0];
                  if (firstEvent) {
                    setLocation(`/events/${firstEvent.id}`);
                  }
                }}
                disabled={upcomingEvents.length === 0 && activeEvents.length === 0}
              >
                <Eye className="h-5 w-5 mr-2" />
                View Events
              </Button>
              
              <Button 
                size="lg" 
                variant="outline" 
                className="border-white text-white hover:bg-white hover:text-[#1e3a8a]"
                onClick={() => {
                  // TODO: Implement subscription functionality
                  console.log('Subscribe to updates');
                }}
              >
                <Bell className="h-5 w-5 mr-2" />
                Subscribe to Updates
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* School Information */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* About Section */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-2xl text-[#2C3E50]">
                  About {school.schoolName}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-[#6C757D] text-lg leading-relaxed mb-6">
                  {school.description || `${school.schoolName} is committed to providing exceptional educational experiences and memorable moments for our students.`}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {school.establishedYear && (
                    <div className="flex items-center text-[#6C757D]">
                      <Calendar className="h-5 w-5 mr-2 text-[#F39C12]" />
                      <span>Established {school.establishedYear}</span>
                    </div>
                  )}
                  
                  {school.studentCount && (
                    <div className="flex items-center text-[#6C757D]">
                      <Users className="h-5 w-5 mr-2 text-[#F39C12]" />
                      <span>{school.studentCount} Students</span>
                    </div>
                  )}
                  
                  {school.address && (
                    <div className="flex items-center text-[#6C757D]">
                      <MapPin className="h-5 w-5 mr-2 text-[#F39C12]" />
                      <span>{school.address}</span>
                    </div>
                  )}
                  
                  {school.website && (
                    <div className="flex items-center text-[#6C757D]">
                      <Globe className="h-5 w-5 mr-2 text-[#F39C12]" />
                      <a 
                        href={school.website} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="hover:text-[#F39C12] transition-colors"
                      >
                        Visit Website
                      </a>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Contact Information */}
          <div>
            <Card>
              <CardHeader>
                <CardTitle className="text-xl text-[#2C3E50]">Contact Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center text-[#6C757D]">
                  <Mail className="h-5 w-5 mr-3 text-[#F39C12]" />
                  <a 
                    href={`mailto:${school.email}`}
                    className="hover:text-[#F39C12] transition-colors"
                  >
                    {school.email}
                  </a>
                </div>
                
                {school.phoneNumber && (
                  <div className="flex items-center text-[#6C757D]">
                    <Phone className="h-5 w-5 mr-3 text-[#F39C12]" />
                    <a 
                      href={`tel:${school.phoneNumber}`}
                      className="hover:text-[#F39C12] transition-colors"
                    >
                      {school.phoneNumber}
                    </a>
                  </div>
                )}

                {school.isVerified && (
                  <Badge className="bg-green-100 text-green-800 border-green-200">
                    Verified School
                  </Badge>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Events Section */}
        <div className="mt-12">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-bold text-[#2C3E50]">School Events</h2>
            <Badge variant="outline" className="text-[#F39C12] border-[#F39C12]">
              {(upcomingEvents.length + activeEvents.length)} Events
            </Badge>
          </div>

          {eventsLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F39C12] mx-auto mb-4"></div>
              <p className="text-[#6C757D]">Loading events...</p>
            </div>
          ) : (upcomingEvents.length === 0 && activeEvents.length === 0) ? (
            <div className="text-center py-12">
              <Calendar className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-[#6C757D] mb-2">No Events Available</h3>
              <p className="text-[#6C757D]">
                {school.schoolName} hasn't published any events yet. Check back soon!
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {upcomingEvents.length > 0 && (
                <div>
                  <h3 className="text-xl font-semibold text-[#2C3E50] mb-4">Upcoming Events</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {upcomingEvents.map((event: any) => (
                      <EventCard key={event.id} event={event} />
                    ))}
                  </div>
                </div>
              )}

              {activeEvents.length > 0 && (
                <div>
                  <h3 className="text-xl font-semibold text-[#2C3E50] mb-4">Active Events</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {activeEvents.map((event: any) => (
                      <EventCard key={event.id} event={event} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}