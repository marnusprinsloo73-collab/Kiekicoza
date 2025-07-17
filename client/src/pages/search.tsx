import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Search as SearchIcon, Calendar, MapPin, Image } from "lucide-react";
import { EventCard } from "@/components/event-card";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";

export default function SearchPage() {
  // Get query from URL parameters
  const urlParams = new URLSearchParams(window.location.search);
  const initialQuery = urlParams.get('q') || "";
  
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);

  // Debounce search query
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setTimeout(() => {
      setDebouncedQuery(value);
    }, 300);
  };

  const { data: events, isLoading } = useQuery({
    queryKey: ["/api/events"],
    enabled: true,
  });

  const filteredEvents = events?.filter((event: any) => {
    if (!debouncedQuery) return true;
    const query = debouncedQuery.toLowerCase();
    return (
      event.name.toLowerCase().includes(query) ||
      event.description?.toLowerCase().includes(query) ||
      event.location?.toLowerCase().includes(query)
    );
  }) || [];

  return (
    <div className="min-h-screen bg-[#F8F9FA] pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#2C3E50] mb-6">Search Events</h1>
          
          {/* Search Bar */}
          <div className="relative max-w-2xl">
            <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#6C757D] w-5 h-5" />
            <Input
              type="text"
              placeholder="Search events, photos, or teams..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-12 h-12 text-lg"
            />
          </div>
        </div>

        {/* Search Results */}
        {isLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F39C12] mx-auto mb-4"></div>
            <p className="text-[#6C757D]">Loading events...</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-[#2C3E50]">
                {debouncedQuery ? `Search results for "${debouncedQuery}"` : "All Events"}
              </h2>
              <Badge variant="outline" className="text-sm">
                {filteredEvents.length} {filteredEvents.length === 1 ? 'event' : 'events'}
              </Badge>
            </div>

            {filteredEvents.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center">
                  <SearchIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-[#2C3E50] mb-2">
                    {debouncedQuery ? "No events found" : "No events available"}
                  </h3>
                  <p className="text-[#6C757D] mb-4">
                    {debouncedQuery
                      ? "Try adjusting your search terms or browse all events"
                      : "Check back later for new events"}
                  </p>
                  {debouncedQuery && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSearchQuery("");
                        setDebouncedQuery("");
                      }}
                    >
                      Clear Search
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredEvents.map((event: any) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}