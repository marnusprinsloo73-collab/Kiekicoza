import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { EventCard } from "@/components/event-card";
import { Button } from "@/components/ui/button";
import { Camera, Users, Star, TrendingUp } from "lucide-react";
import type { Event } from "@shared/schema";

export default function Home() {
  const { data: events = [], isLoading } = useQuery<Event[]>({
    queryKey: ["/api/events?isPublic=true"],
  });

  const featuredEvents = events.slice(0, 3);
  // Get events with cover images, or use all events if we need fallback
  const eventsWithCovers = events.filter(event => event.coverImageUrl);
  const heroEvents = eventsWithCovers.length >= 4 ? eventsWithCovers.slice(0, 4) : events.slice(0, 4);

  return (
    <div className="space-y-16">
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-[#2C3E50] to-[#2C3E50]/80 text-white py-12 sm:py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
            <div className="text-center lg:text-left">
              <h1 className="text-3xl sm:text-4xl lg:text-6xl font-bold mb-4 sm:mb-6">
                Capture. Share. <span className="text-[#F39C12]">Sell.</span>
              </h1>
              <p className="text-lg sm:text-xl mb-6 sm:mb-8 text-gray-200">
                The ultimate platform for event photographers to showcase and sell their work. 
                Browse thousands of event photos or create your own marketplace.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 max-w-sm sm:max-w-none mx-auto lg:mx-0">
                <Button asChild size="lg" className="bg-[#F39C12] hover:bg-[#F39C12]/90 w-full sm:w-auto touch-manipulation">
                  <Link href="/events">Browse Events</Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="border-2 border-white text-white bg-transparent hover:bg-white hover:text-[#2C3E50] transition-colors w-full sm:w-auto touch-manipulation">
                  <Link href="/dashboard">Start Selling</Link>
                </Button>
              </div>
            </div>
            <div className="relative">
              <div className="grid grid-cols-2 gap-4">
                {heroEvents.length > 0 ? (
                  // Fill grid with available events, mixing real events with fallback images if needed
                  Array.from({ length: 4 }, (_, index) => {
                    const event = heroEvents[index];
                    const fallbackImages = [
                      "https://images.unsplash.com/photo-1606216794074-735e91aa2c92?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=300",
                      "https://images.unsplash.com/photo-1551698618-1dfe5d97d256?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=400",
                      "https://images.unsplash.com/photo-1540575467063-178a50c2df87?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=400",
                      "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=300"
                    ];
                    
                    return event ? (
                      <Link 
                        key={event.id} 
                        href={`/events/${event.id}`}
                        className={`relative group rounded-lg shadow-lg overflow-hidden transition-transform hover:scale-105 ${
                          index === 1 ? 'mt-8' : index === 2 ? '-mt-8' : ''
                        }`}
                      >
                        <img
                          src={event.coverImageUrl || fallbackImages[index]}
                          alt={event.name}
                          className="w-full h-48 object-cover"
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                          <p className="text-white font-semibold text-center px-4">
                            {event.name}
                          </p>
                        </div>
                      </Link>
                    ) : (
                      <div
                        key={`fallback-${index}`}
                        className={`relative rounded-lg shadow-lg overflow-hidden ${
                          index === 1 ? 'mt-8' : index === 2 ? '-mt-8' : ''
                        }`}
                      >
                        <img
                          src={fallbackImages[index]}
                          alt="Event photography showcase"
                          className="w-full h-48 object-cover"
                        />
                      </div>
                    );
                  })
                ) : (
                  // Complete fallback if no events exist
                  <>
                    <img
                      src="https://images.unsplash.com/photo-1606216794074-735e91aa2c92?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=300"
                      alt="Professional photographer capturing wedding moments"
                      className="rounded-lg shadow-lg"
                    />
                    <img
                      src="https://images.unsplash.com/photo-1551698618-1dfe5d97d256?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=400"
                      alt="Sports photographer at stadium event"
                      className="rounded-lg shadow-lg mt-8"
                    />
                    <img
                      src="https://images.unsplash.com/photo-1540575467063-178a50c2df87?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=400"
                      alt="Corporate event photography setup"
                      className="rounded-lg shadow-lg -mt-8"
                    />
                    <img
                      src="https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=300"
                      alt="Concert photographer capturing live performance"
                      className="rounded-lg shadow-lg"
                    />
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl lg:text-4xl font-bold text-[#2C3E50] mb-4">
              Why Choose Kieki?
            </h2>
            <p className="text-xl text-[#6C757D]">
              Everything you need to succeed as an event photographer
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="text-center">
              <div className="bg-[#F39C12]/10 w-16 h-16 rounded-lg flex items-center justify-center mx-auto mb-4">
                <Camera className="w-8 h-8 text-[#F39C12]" />
              </div>
              <h3 className="text-xl font-semibold text-[#2C3E50] mb-2">Easy Upload</h3>
              <p className="text-[#6C757D]">
                Drag and drop your photos with automatic organization and watermarking
              </p>
            </div>

            <div className="text-center">
              <div className="bg-[#F39C12]/10 w-16 h-16 rounded-lg flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-[#F39C12]" />
              </div>
              <h3 className="text-xl font-semibold text-[#2C3E50] mb-2">Team Collaboration</h3>
              <p className="text-[#6C757D]">
                Invite multiple photographers and organize photos by teams and events
              </p>
            </div>

            <div className="text-center">
              <div className="bg-[#F39C12]/10 w-16 h-16 rounded-lg flex items-center justify-center mx-auto mb-4">
                <Star className="w-8 h-8 text-[#F39C12]" />
              </div>
              <h3 className="text-xl font-semibold text-[#2C3E50] mb-2">Professional Quality</h3>
              <p className="text-[#6C757D]">
                High-resolution downloads with customizable pricing and licensing
              </p>
            </div>

            <div className="text-center">
              <div className="bg-[#F39C12]/10 w-16 h-16 rounded-lg flex items-center justify-center mx-auto mb-4">
                <TrendingUp className="w-8 h-8 text-[#F39C12]" />
              </div>
              <h3 className="text-xl font-semibold text-[#2C3E50] mb-2">Maximize Revenue</h3>
              <p className="text-[#6C757D]">
                Instant payments and analytics to track your sales and optimize pricing
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Events Section */}
      <section className="py-16 bg-[#F8F9FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl lg:text-4xl font-bold text-[#2C3E50] mb-4">
              Featured Events
            </h2>
            <p className="text-xl text-[#6C757D]">
              Discover amazing photos from recent events
            </p>
          </div>

          {isLoading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-white rounded-xl shadow-lg overflow-hidden animate-pulse">
                  <div className="w-full h-48 bg-gray-200"></div>
                  <div className="p-6 space-y-4">
                    <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                    <div className="h-4 bg-gray-200 rounded w-full"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {featuredEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          )}

          <div className="text-center mt-10">
            <Button asChild size="lg" className="bg-[#2C3E50] hover:bg-[#2C3E50]/90">
              <Link href="/events">View All Events</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
