import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Users, UserPlus, Search, Star, MapPin, Calendar, TrendingUp } from "lucide-react";

interface Partnership {
  id: number;
  photographer1Id: number;
  photographer2Id: number;
  status: string;
  partnershipType: string;
  collaborationCount: number;
  totalEarnings: number;
  avgRating: number;
  createdAt: string;
  lastCollaboration?: string;
}

interface PhotographerSearchResult {
  id: number;
  firstName: string;
  lastName: string;
  displayName?: string;
  bio?: string;
  location?: string;
  specialties: string[];
  profileImageUrl?: string;
  avgRating: number;
  totalPhotos: number;
  isVerified: boolean;
  completionPercentage: number;
}

export default function PartnershipsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSpecialty, setSelectedSpecialty] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("");
  const [isRequestDialogOpen, setIsRequestDialogOpen] = useState(false);
  const [selectedPhotographer, setSelectedPhotographer] = useState<PhotographerSearchResult | null>(null);
  const [requestMessage, setRequestMessage] = useState("");
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch user's partnerships
  const { data: partnerships = [], isLoading: partnershipsLoading } = useQuery({
    queryKey: ["/api/partnerships"],
  });

  // Fetch recommended partners
  const { data: recommendedPartners = [] } = useQuery({
    queryKey: ["/api/partnerships/recommended"],
  });

  // Search photographers
  const { data: searchResults = [], isLoading: searchLoading } = useQuery({
    queryKey: ["/api/partnerships/search", { query: searchQuery, specialty: selectedSpecialty, location: selectedLocation }],
    enabled: searchQuery.length > 2 || selectedSpecialty.length > 0 || selectedLocation.length > 0,
  });

  // Send partnership request mutation
  const sendPartnershipRequest = useMutation({
    mutationFn: async (data: { partnerEmail: string; message?: string }) => {
      return apiRequest("/api/partnerships/request", {
        method: "POST",
        body: data,
      });
    },
    onSuccess: () => {
      toast({
        title: "Partnership Request Sent",
        description: "Your partnership request has been sent successfully!",
      });
      setIsRequestDialogOpen(false);
      setRequestMessage("");
      setSelectedPhotographer(null);
      queryClient.invalidateQueries({ queryKey: ["/api/partnerships"] });
    },
    onError: (error) => {
      toast({
        title: "Failed to Send Request",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSendRequest = () => {
    if (!selectedPhotographer) return;
    
    const email = `${selectedPhotographer.firstName}.${selectedPhotographer.lastName}@example.com`; // This would come from the API
    sendPartnershipRequest.mutate({
      partnerEmail: email,
      message: requestMessage.trim() || undefined,
    });
  };

  const openRequestDialog = (photographer: PhotographerSearchResult) => {
    setSelectedPhotographer(photographer);
    setIsRequestDialogOpen(true);
  };

  return (
    <div className="container mx-auto py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Photographer Partnerships</h1>
          <p className="text-muted-foreground">
            Connect with other photographers for collaborations and joint projects
          </p>
        </div>
        <Dialog open={isRequestDialogOpen} onOpenChange={setIsRequestDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <UserPlus className="w-4 h-4 mr-2" />
              Find Partners
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Send Partnership Request</DialogTitle>
            </DialogHeader>
            
            {selectedPhotographer ? (
              <div className="space-y-6">
                {/* Selected photographer info */}
                <div className="flex items-center space-x-4 p-4 bg-muted rounded-lg">
                  <Avatar className="w-16 h-16">
                    <AvatarImage src={selectedPhotographer.profileImageUrl} />
                    <AvatarFallback>
                      {selectedPhotographer.firstName[0]}{selectedPhotographer.lastName[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <h3 className="font-semibold">
                      {selectedPhotographer.displayName || 
                       `${selectedPhotographer.firstName} ${selectedPhotographer.lastName}`}
                    </h3>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      {selectedPhotographer.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {selectedPhotographer.location}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Star className="w-3 h-3" />
                        {selectedPhotographer.avgRating.toFixed(1)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {selectedPhotographer.specialties.slice(0, 3).map((specialty) => (
                        <Badge key={specialty} variant="secondary" className="text-xs">
                          {specialty}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Message input */}
                <div className="space-y-2">
                  <Label htmlFor="message">Personal Message (Optional)</Label>
                  <Textarea
                    id="message"
                    placeholder="Introduce yourself and explain why you'd like to partner..."
                    value={requestMessage}
                    onChange={(e) => setRequestMessage(e.target.value)}
                    rows={4}
                  />
                </div>

                <div className="flex justify-end space-x-3">
                  <Button 
                    variant="outline" 
                    onClick={() => setIsRequestDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleSendRequest}
                    disabled={sendPartnershipRequest.isPending}
                  >
                    {sendPartnershipRequest.isPending ? "Sending..." : "Send Request"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Search interface */}
                <div className="space-y-4">
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <Input
                        placeholder="Search photographers by name..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                    <Input
                      placeholder="Specialty"
                      value={selectedSpecialty}
                      onChange={(e) => setSelectedSpecialty(e.target.value)}
                      className="w-40"
                    />
                    <Input
                      placeholder="Location"
                      value={selectedLocation}
                      onChange={(e) => setSelectedLocation(e.target.value)}
                      className="w-40"
                    />
                  </div>
                </div>

                {/* Search results */}
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {searchLoading && (
                    <div className="text-center py-8 text-muted-foreground">
                      Searching photographers...
                    </div>
                  )}
                  
                  {searchResults.length === 0 && !searchLoading && (
                    <div className="text-center py-8 text-muted-foreground">
                      {searchQuery || selectedSpecialty || selectedLocation 
                        ? "No photographers found matching your criteria"
                        : "Start typing to search for photographers"
                      }
                    </div>
                  )}

                  {searchResults.map((photographer: PhotographerSearchResult) => (
                    <div
                      key={photographer.id}
                      className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => openRequestDialog(photographer)}
                    >
                      <div className="flex items-center space-x-3">
                        <Avatar>
                          <AvatarImage src={photographer.profileImageUrl} />
                          <AvatarFallback>
                            {photographer.firstName[0]}{photographer.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">
                              {photographer.displayName || 
                               `${photographer.firstName} ${photographer.lastName}`}
                            </span>
                            {photographer.isVerified && (
                              <Badge variant="secondary" className="text-xs">Verified</Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-sm text-muted-foreground">
                            {photographer.location && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {photographer.location}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <Star className="w-3 h-3" />
                              {photographer.avgRating.toFixed(1)}
                            </span>
                            <span>{photographer.totalPhotos} photos</span>
                          </div>
                        </div>
                      </div>
                      <Button size="sm" variant="outline">
                        Select
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>

      {/* Current Partnerships */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Your Partnerships ({partnerships.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {partnershipsLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading partnerships...
            </div>
          ) : partnerships.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No partnerships yet</p>
              <p className="text-sm">Start connecting with other photographers to build your network</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {partnerships.map((partnership: Partnership) => (
                <div key={partnership.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-4">
                    <Avatar>
                      <AvatarFallback>PP</AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="font-medium">Partnership #{partnership.id}</h3>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground">
                        <Badge variant={partnership.status === 'active' ? 'default' : 'secondary'}>
                          {partnership.status}
                        </Badge>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {partnership.collaborationCount} collaborations
                        </span>
                        <span className="flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" />
                          R{partnership.totalEarnings.toFixed(2)} earned
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button variant="outline" size="sm">
                    View Details
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recommended Partners */}
      {recommendedPartners.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="w-5 h-5" />
              Recommended Partners
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              {recommendedPartners.slice(0, 4).map((photographer: PhotographerSearchResult) => (
                <div key={photographer.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    <Avatar>
                      <AvatarImage src={photographer.profileImageUrl} />
                      <AvatarFallback>
                        {photographer.firstName[0]}{photographer.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">
                          {photographer.displayName || 
                           `${photographer.firstName} ${photographer.lastName}`}
                        </span>
                        {photographer.isVerified && (
                          <Badge variant="secondary" className="text-xs">Verified</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        {photographer.location && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {photographer.location}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Star className="w-3 h-3" />
                          {photographer.avgRating.toFixed(1)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button 
                    size="sm" 
                    onClick={() => openRequestDialog(photographer)}
                  >
                    Connect
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}