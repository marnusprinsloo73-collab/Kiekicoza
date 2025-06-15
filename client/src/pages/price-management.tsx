import { useState, useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, DollarSign, TrendingUp, Package, Image, Edit, Save, X } from "lucide-react";

interface Photo {
  id: number;
  title: string;
  price: string;
  thumbnailUrl?: string;
  eventId: number;
  folderId?: number;
  isAvailable: boolean;
  validationStatus: string;
}

interface Event {
  id: number;
  name: string;
  description: string;
  organizerId: number;
  photoCount: number;
}

interface Folder {
  id: number;
  name: string;
  eventId: number;
  type: string;
}

interface PricingSummary {
  minPrice: string;
  maxPrice: string;
  avgPrice: string;
  totalPhotos: number;
}

export default function PriceManagement() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [selectedFolderId, setSelectedFolderId] = useState<number | null>(null);
  const [selectedPhotos, setSelectedPhotos] = useState<Set<number>>(new Set());
  const [bulkPrice, setBulkPrice] = useState("");
  const [editingPhoto, setEditingPhoto] = useState<number | null>(null);
  const [photoPrice, setPhotoPrice] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [bulkUpdateType, setBulkUpdateType] = useState<"event" | "folder" | "selected">("event");

  // Fetch user events
  const { data: events, isLoading: eventsLoading, error: eventsError } = useQuery({
    queryKey: ["/api/users", user?.id, "events"],
    enabled: !!user?.id
  });

  // Debug logging
  console.log("Price Management Debug:", {
    user: user,
    userId: user?.id,
    events: events,
    eventsLoading: eventsLoading,
    eventsError: eventsError
  });

  // Fetch event folders
  const { data: folders } = useQuery({
    queryKey: ["/api/events", selectedEventId, "folders"],
    enabled: !!selectedEventId
  });

  // Fetch event photos
  const { data: eventPhotos, isLoading: photosLoading } = useQuery({
    queryKey: ["/api/events", selectedEventId, "photos"],
    enabled: !!selectedEventId
  });

  // Fetch folder photos
  const { data: folderPhotos } = useQuery({
    queryKey: ["/api/folders", selectedFolderId, "photos"],
    enabled: !!selectedFolderId
  });

  // Fetch event pricing summary
  const { data: eventPricingSummary } = useQuery({
    queryKey: ["/api/events", selectedEventId, "pricing-summary"],
    enabled: !!selectedEventId
  });

  // Fetch folder pricing summary
  const { data: folderPricingSummary } = useQuery({
    queryKey: ["/api/folders", selectedFolderId, "pricing-summary"],
    enabled: !!selectedFolderId
  });

  // Update individual photo price
  const updatePhotoPrice = useMutation({
    mutationFn: async ({ photoId, price }: { photoId: number; price: string }) => {
      const response = await fetch(`/api/photos/${photoId}/price`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ price })
      });
      if (!response.ok) throw new Error("Failed to update photo price");
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Photo price updated successfully",
        variant: "success"
      });
      queryClient.invalidateQueries({ queryKey: ["/api/events", selectedEventId, "photos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/events", selectedEventId, "pricing-summary"] });
      setEditingPhoto(null);
      setPhotoPrice("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update photo price",
        variant: "destructive"
      });
    }
  });

  // Bulk update event prices
  const bulkUpdateEventPrices = useMutation({
    mutationFn: async ({ eventId, price }: { eventId: number; price: string }) => {
      const response = await fetch(`/api/events/${eventId}/prices`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ price })
      });
      if (!response.ok) throw new Error("Failed to update event prices");
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Success",
        description: `Updated price for ${data.updatedCount} photos`,
        variant: "success"
      });
      queryClient.invalidateQueries({ queryKey: ["/api/events", selectedEventId, "photos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/events", selectedEventId, "pricing-summary"] });
      setIsDialogOpen(false);
      setBulkPrice("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update event prices",
        variant: "destructive"
      });
    }
  });

  // Bulk update folder prices
  const bulkUpdateFolderPrices = useMutation({
    mutationFn: async ({ folderId, price }: { folderId: number; price: string }) => {
      const response = await fetch(`/api/folders/${folderId}/prices`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ price })
      });
      if (!response.ok) throw new Error("Failed to update folder prices");
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Success",
        description: `Updated price for ${data.updatedCount} photos`,
        variant: "success"
      });
      queryClient.invalidateQueries({ queryKey: ["/api/events", selectedEventId, "photos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/folders", selectedFolderId, "photos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/events", selectedEventId, "pricing-summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/folders", selectedFolderId, "pricing-summary"] });
      setIsDialogOpen(false);
      setBulkPrice("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update folder prices",
        variant: "destructive"
      });
    }
  });

  // Bulk update selected photos prices
  const bulkUpdateSelectedPrices = useMutation({
    mutationFn: async ({ photoIds, price }: { photoIds: number[]; price: string }) => {
      const response = await fetch("/api/photos/bulk/prices", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ photoIds, price })
      });
      if (!response.ok) throw new Error("Failed to update photo prices");
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Success",
        description: `Updated price for ${data.updatedCount} photos`,
        variant: "success"
      });
      queryClient.invalidateQueries({ queryKey: ["/api/events", selectedEventId, "photos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/events", selectedEventId, "pricing-summary"] });
      setSelectedPhotos(new Set());
      setIsDialogOpen(false);
      setBulkPrice("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update photo prices",
        variant: "destructive"
      });
    }
  });

  const handleBulkUpdate = () => {
    if (!bulkPrice || isNaN(parseFloat(bulkPrice))) {
      toast({
        title: "Error",
        description: "Please enter a valid price",
        variant: "destructive"
      });
      return;
    }

    if (bulkUpdateType === "event" && selectedEventId) {
      bulkUpdateEventPrices.mutate({ eventId: selectedEventId, price: bulkPrice });
    } else if (bulkUpdateType === "folder" && selectedFolderId) {
      bulkUpdateFolderPrices.mutate({ folderId: selectedFolderId, price: bulkPrice });
    } else if (bulkUpdateType === "selected" && selectedPhotos.size > 0) {
      bulkUpdateSelectedPrices.mutate({ photoIds: Array.from(selectedPhotos), price: bulkPrice });
    }
  };

  const handlePhotoSelection = (photoId: number, checked: boolean) => {
    const newSelected = new Set(selectedPhotos);
    if (checked) {
      newSelected.add(photoId);
    } else {
      newSelected.delete(photoId);
    }
    setSelectedPhotos(newSelected);
  };

  const startEditingPhoto = (photo: Photo) => {
    setEditingPhoto(photo.id);
    setPhotoPrice(photo.price);
  };

  const savePhotoPrice = (photoId: number) => {
    if (!photoPrice || isNaN(parseFloat(photoPrice))) {
      toast({
        title: "Error",
        description: "Please enter a valid price",
        variant: "destructive"
      });
      return;
    }
    updatePhotoPrice.mutate({ photoId, price: photoPrice });
  };

  const displayPhotos = selectedFolderId ? folderPhotos : eventPhotos;

  // Handle authentication state
  useEffect(() => {
    if (user === null) {
      // User is explicitly not authenticated, redirect to auth
      setLocation("/auth");
      return;
    }
  }, [user, setLocation]);

  if (user === undefined) {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardContent className="p-6 text-center">
            <div className="space-y-4">
              <Loader2 className="h-8 w-8 animate-spin mx-auto" />
              <p>Loading user authentication...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!user) {
    return null; // Will redirect via useEffect
  }

  if (user.role !== "photographer") {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardContent className="p-6 text-center">
            <p>Access denied. Only photographers can manage pricing.</p>
            <Button onClick={() => setLocation("/auth")} className="mt-4">
              Sign In
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[#2C3E50]">Price Management</h1>
          <p className="text-muted-foreground">Manage pricing for your photos and events</p>
        </div>
        <Button onClick={() => setLocation("/dashboard")} variant="outline">
          Back to Dashboard
        </Button>
      </div>

      <div className="grid gap-6">
        {/* Debug Info Card - Remove in production */}
        <Card className="bg-blue-50 border-blue-200">
          <CardHeader>
            <CardTitle className="text-blue-800">Debug Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <p><strong>User:</strong> {user ? `${user.firstName} ${user.lastName} (${user.email})` : 'Not authenticated'}</p>
              <p><strong>Role:</strong> {user?.role || 'None'}</p>
              <p><strong>Events Loading:</strong> {eventsLoading ? 'Yes' : 'No'}</p>
              <p><strong>Events Count:</strong> {(events as Event[])?.length || 0}</p>
              <p><strong>Error:</strong> {eventsError ? String(eventsError) : 'None'}</p>
              {!user && (
                <Button onClick={() => setLocation("/auth")} className="mt-2">
                  Sign In to Access Price Management
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Event Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Select Event
            </CardTitle>
            <CardDescription>Choose an event to manage photo pricing</CardDescription>
          </CardHeader>
          <CardContent>
            <Select 
              value={selectedEventId?.toString() || ""} 
              onValueChange={(value) => {
                setSelectedEventId(parseInt(value));
                setSelectedFolderId(null);
                setSelectedPhotos(new Set());
              }}
              disabled={eventsLoading}
            >
              <SelectTrigger>
                <SelectValue placeholder={eventsLoading ? "Loading events..." : "Select an event"} />
              </SelectTrigger>
              <SelectContent>
                {eventsLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Loading events...
                  </div>
                ) : (events as Event[])?.length > 0 ? (
                  (events as Event[]).map((event: Event) => (
                    <SelectItem key={event.id} value={event.id.toString()}>
                      {event.name} ({event.photoCount} photos)
                    </SelectItem>
                  ))
                ) : (
                  <div className="text-center py-4 text-muted-foreground">
                    No events found. Create an event first.
                  </div>
                )}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {selectedEventId && (
          <>
            {/* Pricing Summary */}
            <div className="grid md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Event Pricing Summary
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {(eventPricingSummary as PricingSummary) && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm text-muted-foreground">Min Price</Label>
                        <p className="text-2xl font-bold">R{(eventPricingSummary as PricingSummary).minPrice}</p>
                      </div>
                      <div>
                        <Label className="text-sm text-muted-foreground">Max Price</Label>
                        <p className="text-2xl font-bold">R{(eventPricingSummary as PricingSummary).maxPrice}</p>
                      </div>
                      <div>
                        <Label className="text-sm text-muted-foreground">Average Price</Label>
                        <p className="text-2xl font-bold">R{(eventPricingSummary as PricingSummary).avgPrice}</p>
                      </div>
                      <div>
                        <Label className="text-sm text-muted-foreground">Total Photos</Label>
                        <p className="text-2xl font-bold">{(eventPricingSummary as PricingSummary).totalPhotos}</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Bulk Actions */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <DollarSign className="h-5 w-5" />
                    Bulk Price Updates
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <div className="space-y-2">
                      <DialogTrigger asChild>
                        <Button 
                          className="w-full" 
                          onClick={() => setBulkUpdateType("event")}
                        >
                          Update All Event Prices
                        </Button>
                      </DialogTrigger>
                      
                      {selectedFolderId && (
                        <DialogTrigger asChild>
                          <Button 
                            variant="outline" 
                            className="w-full"
                            onClick={() => setBulkUpdateType("folder")}
                          >
                            Update Folder Prices
                          </Button>
                        </DialogTrigger>
                      )}
                      
                      {selectedPhotos.size > 0 && (
                        <DialogTrigger asChild>
                          <Button 
                            variant="outline" 
                            className="w-full"
                            onClick={() => setBulkUpdateType("selected")}
                          >
                            Update Selected Photos ({selectedPhotos.size})
                          </Button>
                        </DialogTrigger>
                      )}
                    </div>

                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Bulk Price Update</DialogTitle>
                        <DialogDescription>
                          {bulkUpdateType === "event" && "Set the same price for all photos in this event"}
                          {bulkUpdateType === "folder" && "Set the same price for all photos in the selected folder"}
                          {bulkUpdateType === "selected" && `Set the same price for ${selectedPhotos.size} selected photos`}
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="bulk-price">New Price (ZAR)</Label>
                          <Input
                            id="bulk-price"
                            type="number"
                            step="0.01"
                            min="0"
                            value={bulkPrice}
                            onChange={(e) => setBulkPrice(e.target.value)}
                            placeholder="0.00"
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                          Cancel
                        </Button>
                        <Button 
                          onClick={handleBulkUpdate}
                          disabled={bulkUpdateEventPrices.isPending || bulkUpdateFolderPrices.isPending || bulkUpdateSelectedPrices.isPending}
                        >
                          {(bulkUpdateEventPrices.isPending || bulkUpdateFolderPrices.isPending || bulkUpdateSelectedPrices.isPending) && (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          )}
                          Update Prices
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </CardContent>
              </Card>
            </div>

            {/* Folder Selection */}
            {(folders as Folder[]) && (folders as Folder[]).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Filter by Folder (Optional)</CardTitle>
                </CardHeader>
                <CardContent>
                  <Select 
                    value={selectedFolderId?.toString() || ""} 
                    onValueChange={(value) => {
                      setSelectedFolderId(value ? parseInt(value) : null);
                      setSelectedPhotos(new Set());
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All photos (no folder filter)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">All photos</SelectItem>
                      {(folders as Folder[]).map((folder: Folder) => (
                        <SelectItem key={folder.id} value={folder.id.toString()}>
                          {folder.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
            )}

            {/* Photos Grid */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Image className="h-5 w-5" />
                  Photos
                </CardTitle>
                <CardDescription>
                  Click prices to edit individually, or select multiple photos for bulk updates
                </CardDescription>
              </CardHeader>
              <CardContent>
                {photosLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin" />
                  </div>
                ) : (displayPhotos as Photo[]) && (displayPhotos as Photo[]).length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {(displayPhotos as Photo[]).map((photo: Photo) => (
                      <div key={photo.id} className="border rounded-lg p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <Checkbox
                            checked={selectedPhotos.has(photo.id)}
                            onCheckedChange={(checked) => handlePhotoSelection(photo.id, checked as boolean)}
                          />
                          <div className="flex gap-1">
                            <Badge variant={photo.isAvailable ? "default" : "secondary"}>
                              {photo.isAvailable ? "Available" : "Unavailable"}
                            </Badge>
                            <Badge variant={photo.validationStatus === "approved" ? "default" : "secondary"}>
                              {photo.validationStatus}
                            </Badge>
                          </div>
                        </div>
                        
                        {photo.thumbnailUrl && (
                          <img 
                            src={photo.thumbnailUrl} 
                            alt={photo.title || "Photo"}
                            className="w-full h-32 object-cover rounded"
                          />
                        )}
                        
                        <div>
                          <p className="font-medium text-sm truncate">{photo.title || `Photo ${photo.id}`}</p>
                          
                          {editingPhoto === photo.id ? (
                            <div className="flex items-center gap-2 mt-2">
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                value={photoPrice}
                                onChange={(e) => setPhotoPrice(e.target.value)}
                                className="flex-1"
                                placeholder="0.00"
                              />
                              <Button 
                                size="sm" 
                                onClick={() => savePhotoPrice(photo.id)}
                                disabled={updatePhotoPrice.isPending}
                              >
                                {updatePhotoPrice.isPending ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Save className="h-4 w-4" />
                                )}
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => setEditingPhoto(null)}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <button
                              onClick={() => startEditingPhoto(photo)}
                              className="flex items-center gap-2 mt-2 text-lg font-bold text-[#2C3E50] hover:text-blue-600 transition-colors"
                            >
                              R{parseFloat(photo.price).toFixed(2)}
                              <Edit className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    No photos found for this {selectedFolderId ? "folder" : "event"}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}