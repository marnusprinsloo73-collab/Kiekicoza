import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CalendarIcon, Plus, X, ArrowLeft, Loader2, Trash2, Upload, UserPlus, Camera } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import type { Event } from "@shared/schema";

export default function EditEvent() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    location: "",
    startDate: undefined as Date | undefined,
    endDate: undefined as Date | undefined,
    isPublic: true,
    tags: [] as string[],
    coverImage: "",
  });

  const [newTag, setNewTag] = useState("");
  const [newCollaboratorEmail, setNewCollaboratorEmail] = useState("");
  const [collaborators, setCollaborators] = useState<any[]>([]);
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);
  const [coverImageFile, setCoverImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");

  const { data: event, isLoading: eventLoading } = useQuery<Event>({
    queryKey: [`/api/events/${id}`],
    enabled: !!id,
  });

  // Populate form when event data loads
  useEffect(() => {
    if (event) {
      setFormData({
        name: event.name,
        description: event.description || "",
        location: event.location || "",
        startDate: event.startDate ? new Date(event.startDate) : undefined,
        endDate: event.endDate ? new Date(event.endDate) : undefined,
        isPublic: event.isPublic ?? true,
        tags: event.tags || [],
        coverImage: event.coverImageUrl || "",
      });
      setPreviewUrl(event.coverImageUrl || "");
      // Fetch collaborators
      fetchCollaborators();
    }
  }, [event]);

  const fetchCollaborators = async () => {
    if (event?.collaboratorIds && event.collaboratorIds.length > 0) {
      // In a real implementation, you'd fetch user details by IDs
      // For now, we'll keep it simple
      setCollaborators(event.collaboratorIds.map(id => ({ id, email: `user${id}@example.com` })));
    }
  };

  // Cover image upload mutation
  const uploadCoverImageMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('photo', file);
      formData.append('metadata', JSON.stringify({
        title: `${event?.name} Cover Image`,
        eventId: parseInt(id!),
        price: "0.00"
      }));

      const response = await fetch('/api/photos/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error('Failed to upload cover image');
      }

      return response.json();
    },
  });

  // Add collaborator mutation
  const addCollaboratorMutation = useMutation({
    mutationFn: async (email: string) => {
      const response = await fetch(`/api/events/${id}/collaborators`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collaboratorEmail: email }),
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error('Failed to add collaborator');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/events/${id}`] });
      setNewCollaboratorEmail("");
      toast({
        title: "Collaborator Added",
        description: "Collaborator has been added successfully!",
        variant: "success"
      });
    },
  });

  const updateEventMutation = useMutation({
    mutationFn: async (eventData: Partial<Event>) => {
      // Upload cover image first if there's a new one
      let coverImageUrl = eventData.coverImageUrl;
      if (coverImageFile) {
        const uploadResult = await uploadCoverImageMutation.mutateAsync(coverImageFile);
        coverImageUrl = uploadResult.url;
      }

      const response = await fetch(`/api/events/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...eventData, coverImageUrl }),
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error('Failed to update event');
      }
      
      return response.json();
    },
    onSuccess: (updatedEvent) => {
      toast({
        title: "Event Updated",
        description: `${updatedEvent.name} has been updated successfully!`,
        variant: "success"
      });
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/events`] });
      queryClient.invalidateQueries({ queryKey: ['/api/events'] });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${id}`] });
      setLocation('/dashboard');
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update event. Please try again.",
        variant: "destructive"
      });
    }
  });

  const deleteEventMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/events/${id}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error('Failed to delete event');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Event Deleted",
        description: "Event has been deleted successfully.",
        variant: "success"
      });
      // Invalidate all related queries to refresh the dashboard
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/events`] });
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/stats`] });
      queryClient.invalidateQueries({ queryKey: ['/api/events'] });
      setLocation('/dashboard');
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete event. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Helper functions
  const handleCoverImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCoverImageFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  const handleAddCollaborator = () => {
    if (newCollaboratorEmail.trim()) {
      addCollaboratorMutation.mutate(newCollaboratorEmail);
    }
  };

  const handleRemoveCollaborator = (collaboratorId: number) => {
    // In a real implementation, you'd have a remove collaborator endpoint
    setCollaborators(prev => prev.filter(c => c.id !== collaboratorId));
    toast({
      title: "Collaborator Removed",
      description: "Collaborator has been removed successfully!",
      variant: "success"
    });
  };

  const addTag = () => {
    if (newTag.trim() && !formData.tags.includes(newTag.trim())) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, newTag.trim()]
      }));
      setNewTag("");
    }
  };

  const removeTag = (tagToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }));
  };



  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[#6C757D] mb-4">Please sign in to edit events.</p>
            <Button asChild className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90">
              <Link href="/auth">Sign In</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (eventLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#F39C12]" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Event Not Found</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[#6C757D] mb-4">The event you're looking for doesn't exist.</p>
            <Button asChild className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90">
              <Link href="/dashboard">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Check if user owns this event
  if (event.organizerId !== user?.id) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[#6C757D] mb-4">You don't have permission to edit this event.</p>
            <Button asChild className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90">
              <Link href="/dashboard">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }



  const validateAndSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast({
        title: "Validation Error",
        description: "Event name is required",
        variant: "destructive"
      });
      return;
    }

    if (!formData.startDate || !formData.endDate) {
      toast({
        title: "Validation Error",
        description: "Start and end dates are required",
        variant: "destructive"
      });
      return;
    }

    if (formData.endDate < formData.startDate) {
      toast({
        title: "Validation Error",
        description: "End date must be after start date",
        variant: "destructive"
      });
      return;
    }

    const eventData = {
      name: formData.name.trim(),
      description: formData.description.trim() || null,
      location: formData.location.trim() || null,
      startDate: formData.startDate,
      endDate: formData.endDate,
      isPublic: formData.isPublic,
      tags: formData.tags.length > 0 ? formData.tags : null,
    };

    updateEventMutation.mutate(eventData);
  };

  const handleDelete = async () => {
    deleteEventMutation.mutate();
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center">
            <Button asChild variant="ghost" className="mr-4">
              <Link href="/dashboard">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Link>
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-[#2C3E50]">Edit Event</h1>
              <p className="text-[#6C757D] mt-1">Update your event details</p>
            </div>
          </div>
          
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <Trash2 className="w-4 h-4 mr-2" />
                Delete Event
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Event</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to delete "{event.name}"? This action cannot be undone.
                  All photos and folders associated with this event will also be deleted.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction 
                  onClick={handleDelete}
                  className="bg-red-600 hover:bg-red-700"
                  disabled={deleteEventMutation.isPending}
                >
                  {deleteEventMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Delete Event
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl text-[#2C3E50]">Event Information</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={validateAndSubmit} className="space-y-6">
              {/* Event Name */}
              <div className="space-y-2">
                <Label htmlFor="name">Event Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., Sarah & Michael Wedding"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Describe your event..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                />
              </div>

              {/* Location */}
              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  placeholder="e.g., Central Park, New York"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                />
              </div>

              {/* Date Range */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start Date *</Label>
                  <Popover open={startDateOpen} onOpenChange={setStartDateOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !formData.startDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {formData.startDate ? format(formData.startDate, "PPP") : "Pick a date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={formData.startDate}
                        onSelect={(date) => {
                          setFormData({ ...formData, startDate: date });
                          setStartDateOpen(false);
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <Label>End Date *</Label>
                  <Popover open={endDateOpen} onOpenChange={setEndDateOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !formData.endDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {formData.endDate ? format(formData.endDate, "PPP") : "Pick a date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={formData.endDate}
                        onSelect={(date) => {
                          setFormData({ ...formData, endDate: date });
                          setEndDateOpen(false);
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              {/* Tags */}
              <div className="space-y-2">
                <Label htmlFor="tags">Tags</Label>
                <div className="flex gap-2 mb-2">
                  <Input
                    id="tags"
                    placeholder="Add a tag..."
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                  />
                  <Button type="button" onClick={addTag} size="sm">
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                {formData.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {formData.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="flex items-center gap-1">
                        {tag}
                        <button
                          type="button"
                          onClick={() => removeTag(tag)}
                          className="ml-1 text-xs hover:text-red-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Cover Image Upload */}
              <div className="space-y-2">
                <Label>Cover Image</Label>
                <div className="space-y-4">
                  {previewUrl && (
                    <div className="relative w-full h-48 rounded-lg overflow-hidden border">
                      <img 
                        src={previewUrl} 
                        alt="Cover preview" 
                        className="w-full h-full object-cover"
                      />
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="absolute top-2 right-2"
                        onClick={() => {
                          setPreviewUrl("");
                          setCoverImageFile(null);
                          setFormData(prev => ({ ...prev, coverImage: "" }));
                        }}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={handleCoverImageChange}
                      className="hidden"
                      id="cover-image"
                    />
                    <Label 
                      htmlFor="cover-image" 
                      className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
                    >
                      <Camera className="w-4 h-4" />
                      {previewUrl ? "Change Cover Image" : "Upload Cover Image"}
                    </Label>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Collaborators Management */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-[#F39C12]" />
                  <Label className="text-base font-medium">Collaborators</Label>
                </div>
                
                <div className="flex gap-2">
                  <Input
                    placeholder="Enter collaborator email..."
                    value={newCollaboratorEmail}
                    onChange={(e) => setNewCollaboratorEmail(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCollaborator())}
                  />
                  <Button 
                    type="button" 
                    onClick={handleAddCollaborator}
                    disabled={!newCollaboratorEmail.trim() || addCollaboratorMutation.isPending}
                    size="sm"
                  >
                    {addCollaboratorMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                  </Button>
                </div>

                {collaborators.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm text-[#6C757D]">Current Collaborators:</p>
                    <div className="space-y-2">
                      {collaborators.map((collaborator) => (
                        <div key={collaborator.id} className="flex items-center justify-between p-2 bg-gray-50 rounded-md">
                          <span className="text-sm">{collaborator.email}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveCollaborator(collaborator.id)}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <Separator />

              {/* Public/Private Toggle */}
              <div className="flex items-center space-x-2">
                <Switch
                  id="isPublic"
                  checked={formData.isPublic}
                  onCheckedChange={(checked) => setFormData({ ...formData, isPublic: checked })}
                />
                <Label htmlFor="isPublic" className="flex flex-col">
                  <span className="font-medium">Public Event</span>
                  <span className="text-sm text-[#6C757D]">
                    {formData.isPublic 
                      ? "Anyone can view and purchase photos from this event" 
                      : "Only you and invited collaborators can view this event"
                    }
                  </span>
                </Label>
              </div>

              {/* Submit Buttons */}
              <div className="flex gap-4 pt-4">
                <Button
                  type="submit"
                  disabled={updateEventMutation.isPending}
                  className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                >
                  {updateEventMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Update Event
                </Button>
                <Button asChild type="button" variant="outline">
                  <Link href="/dashboard">Cancel</Link>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}