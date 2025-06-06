import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { CalendarIcon, Plus, X, ArrowLeft, Loader2, Trash2, Upload, Image } from "lucide-react";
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
    category: "general",
    schoolAffiliation: "none",
    tags: [] as string[],
    coverImage: null as File | null,
    collaborators: [] as string[],
    status: "upcoming" as string,
  });

  const [newTag, setNewTag] = useState("");
  const [newCollaborator, setNewCollaborator] = useState("");
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);
  const [coverImagePreview, setCoverImagePreview] = useState<string | null>(null);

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
        category: event.category || "general",
        schoolAffiliation: event.schoolAffiliation || "none",
        tags: event.tags || [],
        coverImage: null,
        collaborators: [], // Will be populated with email addresses
        status: event.status || "upcoming",
      });
      
      // Set cover image preview if exists
      if (event.coverImageUrl) {
        setCoverImagePreview(event.coverImageUrl);
      }
    }
  }, [event]);

  const updateEventMutation = useMutation({
    mutationFn: async (eventData: FormData) => {
      const response = await fetch(`/api/events/${id}`, {
        method: 'PATCH',
        body: eventData,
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

  const addTag = () => {
    if (newTag.trim() && !formData.tags.includes(newTag.trim())) {
      setFormData({
        ...formData,
        tags: [...formData.tags, newTag.trim()]
      });
      setNewTag("");
    }
  };

  const removeTag = (tagToRemove: string) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter(tag => tag !== tagToRemove)
    });
  };

  const addCollaborator = () => {
    if (newCollaborator.trim() && !formData.collaborators.includes(newCollaborator.trim())) {
      setFormData({
        ...formData,
        collaborators: [...formData.collaborators, newCollaborator.trim()]
      });
      setNewCollaborator("");
    }
  };

  const removeCollaborator = (collaboratorToRemove: string) => {
    setFormData({
      ...formData,
      collaborators: formData.collaborators.filter(collab => collab !== collaboratorToRemove)
    });
  };

  const handleCoverImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFormData({
        ...formData,
        coverImage: file
      });
      
      // Create preview URL
      const reader = new FileReader();
      reader.onload = () => {
        setCoverImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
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

    const formDataToSend = new FormData();
    formDataToSend.append('name', formData.name.trim());
    formDataToSend.append('description', formData.description.trim() || '');
    formDataToSend.append('location', formData.location.trim() || '');
    formDataToSend.append('startDate', formData.startDate?.toISOString() || '');
    formDataToSend.append('endDate', formData.endDate?.toISOString() || '');
    formDataToSend.append('isPublic', formData.isPublic.toString());
    formDataToSend.append('category', formData.category);
    if (formData.schoolAffiliation && formData.schoolAffiliation !== 'none') {
      formDataToSend.append('schoolAffiliation', formData.schoolAffiliation);
    }
    formDataToSend.append('tags', JSON.stringify(formData.tags));
    formDataToSend.append('status', formData.status);
    formDataToSend.append('collaborators', JSON.stringify(formData.collaborators));
    
    if (formData.coverImage) {
      formDataToSend.append('coverImage', formData.coverImage);
    }

    await updateEventMutation.mutateAsync(formDataToSend);
  };

  const handleDelete = async () => {
    await deleteEventMutation.mutateAsync();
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
            <form onSubmit={handleSubmit} className="space-y-6">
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

              {/* Category and School Affiliation */}
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="category">Event Category</Label>
                  <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">General</SelectItem>
                      <SelectItem value="sports">Sports</SelectItem>
                      <SelectItem value="culture">Culture</SelectItem>
                      <SelectItem value="nature">Nature</SelectItem>
                      <SelectItem value="academic">Academic</SelectItem>
                      <SelectItem value="social">Social</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="schoolAffiliation">School Affiliation</Label>
                  <Select value={formData.schoolAffiliation} onValueChange={(value) => setFormData({ ...formData, schoolAffiliation: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select school (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No affiliation</SelectItem>
                      <SelectItem value="oranje_meisieskool">Oranje Meisieskool</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Cover Image Upload */}
              <div className="space-y-2">
                <Label htmlFor="coverImage">Cover Image</Label>
                <div className="space-y-4">
                  {coverImagePreview && (
                    <div className="relative">
                      <img
                        src={coverImagePreview}
                        alt="Cover preview"
                        className="w-full h-48 object-cover rounded-lg border"
                      />
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="absolute top-2 right-2"
                        onClick={() => {
                          setCoverImagePreview(null);
                          setFormData({ ...formData, coverImage: null });
                        }}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                  <Input
                    id="coverImage"
                    type="file"
                    accept="image/*"
                    onChange={handleCoverImageChange}
                    className="file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[#F39C12] file:text-white hover:file:bg-[#F39C12]/90"
                  />
                </div>
              </div>

              {/* Event Status */}
              <div className="space-y-2">
                <Label htmlFor="status">Event Status</Label>
                <select
                  id="status"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#F39C12] focus:border-transparent"
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="ongoing">Ongoing</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              {/* Collaborators */}
              <div className="space-y-2">
                <Label htmlFor="collaborators">Collaborators</Label>
                <div className="flex gap-2 mb-2">
                  <Input
                    id="collaborators"
                    placeholder="Add collaborator email..."
                    value={newCollaborator}
                    onChange={(e) => setNewCollaborator(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addCollaborator())}
                  />
                  <Button type="button" onClick={addCollaborator} size="sm">
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                {formData.collaborators.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {formData.collaborators.map((collaborator) => (
                      <Badge key={collaborator} variant="outline" className="flex items-center gap-1">
                        {collaborator}
                        <button
                          type="button"
                          onClick={() => removeCollaborator(collaborator)}
                          className="ml-1 text-xs hover:text-red-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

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