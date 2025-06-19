import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PhotoGallery } from "@/components/photo-gallery";
import { EventCard } from "@/components/event-card";
import { Search, Filter, Calendar, MapPin, DollarSign } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { formatCurrency } from "@/lib/utils";
import type { Photo, Event } from "@shared/schema";

export default function SearchPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchType, setSearchType] = useState<"photos" | "events">("photos");
  const [filters, setFilters] = useState({
    eventId: "",
    minPrice: [0],
    maxPrice: [1000],
    tags: "",
    dateRange: ""
  });
  const [showFilters, setShowFilters] = useState(false);
  
  const { cart, addToCart, removeFromCart } = useCart();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  // Search photos
  const { data: searchResults = [], isLoading: photosLoading, refetch: refetchPhotos } = useQuery<Photo[]>({
    queryKey: ['/api/photos/search', searchQuery, filters],
    enabled: searchType === "photos" && (searchQuery.length > 0 || Object.values(filters).some(v => v && v.toString())),
  });

  // Search events
  const { data: events = [], isLoading: eventsLoading, refetch: refetchEvents } = useQuery<Event[]>({
    queryKey: ['/api/events/search', searchQuery],
    enabled: searchType === "events" && searchQuery.length > 0,
  });

  // All events for filter dropdown
  const { data: allEvents = [] } = useQuery<Event[]>({
    queryKey: ['/api/events'],
  });

  const handleSearch = () => {
    if (searchType === "photos") {
      refetchPhotos();
    } else {
      refetchEvents();
    }
  };

  const handleAddToCart = async (photo: Photo) => {
    try {
      await addToCart(photo);
      toast({
        title: "Added to cart",
        description: `${photo.title || 'Photo'} added to your cart`,
        variant: "success"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add photo to cart",
        variant: "destructive"
      });
    }
  };

  const handleRemoveFromCart = async (photoId: number) => {
    try {
      await removeFromCart(photoId);
      toast({
        title: "Removed from cart",
        description: "Photo removed from your cart",
        variant: "success"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to remove photo from cart",
        variant: "destructive"
      });
    }
  };

  const handleBuyNow = async (photo: Photo) => {
    try {
      // Add photo to cart
      await addToCart(photo);
      toast({
        title: "Added to cart",
        description: `${photo.title || 'Photo'} added to your cart`,
        variant: "success"
      });
      
      // Redirect to checkout
      setLocation('/checkout');
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add photo to cart",
        variant: "destructive"
      });
    }
  };

  const buildSearchUrl = () => {
    const params = new URLSearchParams();
    if (searchQuery) params.append('q', searchQuery);
    if (filters.eventId && filters.eventId !== 'all') params.append('eventId', filters.eventId);
    if (filters.minPrice[0] > 0) params.append('minPrice', filters.minPrice[0].toString());
    if (filters.maxPrice[0] < 100) params.append('maxPrice', filters.maxPrice[0].toString());
    if (filters.tags) params.append('tags', filters.tags);
    
    return `/api/photos/search?${params.toString()}`;
  };

  useEffect(() => {
    if (searchType === "photos" && (searchQuery || Object.values(filters).some(v => v && v.toString()))) {
      const timeoutId = setTimeout(() => {
        refetchPhotos();
      }, 300);
      return () => clearTimeout(timeoutId);
    }
  }, [searchQuery, filters, searchType, refetchPhotos]);

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#2C3E50] mb-2">Search</h1>
          <p className="text-[#6C757D]">Find photos and events across all photographers</p>
        </div>

        {/* Search Controls */}
        <Card className="mb-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Search</CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowFilters(!showFilters)}
              >
                <Filter className="w-4 h-4 mr-2" />
                Filters
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Search Type Tabs */}
              <Tabs value={searchType} onValueChange={(value) => setSearchType(value as "photos" | "events")}>
                <TabsList>
                  <TabsTrigger value="photos">Photos</TabsTrigger>
                  <TabsTrigger value="events">Events</TabsTrigger>
                </TabsList>
              </Tabs>

              {/* Search Input */}
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    placeholder={searchType === "photos" ? "Search photos by name, tag, or description..." : "Search events by name or location..."}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Button onClick={handleSearch} className="bg-[#F39C12] hover:bg-[#F39C12]/90">
                  Search
                </Button>
              </div>

              {/* Filters */}
              {showFilters && searchType === "photos" && (
                <div className="border-t pt-4 mt-4 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Event Filter */}
                    <div className="space-y-2">
                      <Label>Event</Label>
                      <Select value={filters.eventId} onValueChange={(value) => setFilters({...filters, eventId: value})}>
                        <SelectTrigger>
                          <SelectValue placeholder="All events" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All events</SelectItem>
                          {allEvents.map((event) => (
                            <SelectItem key={event.id} value={event.id.toString()}>
                              {event.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Price Range */}
                    <div className="space-y-2">
                      <Label>Min Price: {formatCurrency(filters.minPrice[0])}</Label>
                      <Slider
                        value={filters.minPrice}
                        onValueChange={(value) => setFilters({...filters, minPrice: value})}
                        max={1000}
                        step={50}
                        className="w-full"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Max Price: {formatCurrency(filters.maxPrice[0])}</Label>
                      <Slider
                        value={filters.maxPrice}
                        onValueChange={(value) => setFilters({...filters, maxPrice: value})}
                        max={1000}
                        step={50}
                        className="w-full"
                      />
                    </div>

                    {/* Tags */}
                    <div className="space-y-2">
                      <Label>Tags</Label>
                      <Input
                        placeholder="wedding, portrait, sports..."
                        value={filters.tags}
                        onChange={(e) => setFilters({...filters, tags: e.target.value})}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Search Results */}
        <div className="space-y-6">
          {searchType === "photos" ? (
            <>
              {/* Results Header */}
              {searchResults.length > 0 && (
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-semibold text-[#2C3E50]">
                    {searchResults.length} photo{searchResults.length !== 1 ? 's' : ''} found
                  </h2>
                  {cart.length > 0 && (
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">
                        Cart: {cart.length} items
                      </Badge>
                      <span className="text-sm text-[#6C757D]">
                        Total: {formatCurrency(cart.reduce((sum, photo) => sum + parseFloat(photo.price), 0))}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Photo Results */}
              {photosLoading ? (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                    <div key={i} className="aspect-square bg-gray-200 animate-pulse rounded-lg"></div>
                  ))}
                </div>
              ) : searchResults.length > 0 ? (
                <PhotoGallery
                  photos={searchResults}
                  onAddToCart={handleAddToCart}
                  onRemoveFromCart={handleRemoveFromCart}
                  onBuyNow={handleBuyNow}
                  cart={cart}
                />
              ) : (searchQuery || Object.values(filters).some(v => v && v.toString())) ? (
                <Card>
                  <CardContent className="py-8 text-center">
                    <Search className="w-12 h-12 text-[#6C757D] mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-[#2C3E50] mb-2">No photos found</h3>
                    <p className="text-[#6C757D]">Try adjusting your search terms or filters</p>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="py-8 text-center">
                    <Search className="w-12 h-12 text-[#6C757D] mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-[#2C3E50] mb-2">Start searching</h3>
                    <p className="text-[#6C757D]">Enter a search term to find photos across all events</p>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <>
              {/* Event Results */}
              {eventsLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((i) => (
                    <Card key={i} className="animate-pulse">
                      <CardContent className="p-6">
                        <div className="h-4 bg-gray-200 rounded mb-2"></div>
                        <div className="h-3 bg-gray-200 rounded mb-4 w-3/4"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : events.length > 0 ? (
                <>
                  <h2 className="text-xl font-semibold text-[#2C3E50]">
                    {events.length} event{events.length !== 1 ? 's' : ''} found
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {events.map((event) => (
                      <EventCard key={event.id} event={event} />
                    ))}
                  </div>
                </>
              ) : searchQuery ? (
                <Card>
                  <CardContent className="py-8 text-center">
                    <Calendar className="w-12 h-12 text-[#6C757D] mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-[#2C3E50] mb-2">No events found</h3>
                    <p className="text-[#6C757D]">Try a different search term</p>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="py-8 text-center">
                    <Calendar className="w-12 h-12 text-[#6C757D] mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-[#2C3E50] mb-2">Search events</h3>
                    <p className="text-[#6C757D]">Find events by name, location, or description</p>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}