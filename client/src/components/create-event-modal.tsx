import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, X, Plus, Upload, Eye, EyeOff } from "lucide-react";
import { format } from "date-fns";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useQueryClient } from "@tanstack/react-query";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";

interface CreateEventModalProps {
  children: React.ReactNode;
  event?: {
    id: number;
    name: string;
    description: string;
    location: string;
    startDate: string;
    endDate: string;
    isPublic: boolean;
    category: string;
    schoolAffiliation: string;
    tags?: string[];
    collaborators?: string[];
    coverImageUrl?: string;
    defaultPhotoPrice?: string;
    schoolPassword?: string;
  };
  isEditing?: boolean;
}

export function CreateEventModal({ children, event, isEditing = false }: CreateEventModalProps) {
  const [open, setOpen] = useState(false);
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Initialize form data - this will update when event prop changes
  const getInitialFormData = () => ({
    name: event?.name || "",
    description: event?.description || "",
    location: event?.location || "",
    startDate: event?.startDate ? new Date(event.startDate) : undefined as Date | undefined,
    endDate: event?.endDate ? new Date(event.endDate) : undefined as Date | undefined,
    isPublic: event?.isPublic ?? true,
    category: event?.category || (user?.role === 'school' || user?.role === 'school_admin' ? "class" : "general"),
    schoolAffiliation: event?.schoolAffiliation || "none",
    tags: event?.tags || [] as string[],
    coverImage: null as File | null,
    collaborators: event?.collaborators || [] as string[],
    defaultPhotoPrice: event?.defaultPhotoPrice || "25.00",
    schoolPassword: event?.schoolPassword || "",
  });

  const [formData, setFormData] = useState(getInitialFormData());
  const [newTag, setNewTag] = useState("");
  const [newCollaborator, setNewCollaborator] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isPasswordProtected, setIsPasswordProtected] = useState(false);

  // Reset form when modal opens with event data
  useEffect(() => {
    if (open) {
      const initialData = getInitialFormData();
      setFormData(initialData);
      setIsPasswordProtected(!!initialData.schoolPassword);
      setNewTag("");
      setNewCollaborator("");
    }
  }, [open, event]);

  const createEventMutation = useMutation({
    mutationFn: async (eventData: any) => {
      console.log('🎯 Mutation function called with:', eventData);
      const formDataToSend = new FormData();
      
      // Append all form fields
      Object.entries(eventData).forEach(([key, value]) => {
        if (key === 'tags' || key === 'collaborators') {
          formDataToSend.append(key, JSON.stringify(value));
        } else if (key === 'coverImage' && value instanceof File) {
          formDataToSend.append(key, value);
        } else if (key === 'startDate' || key === 'endDate') {
          if (value instanceof Date) {
            formDataToSend.append(key, value.toISOString());
          }
        } else {
          formDataToSend.append(key, String(value));
        }
      });

      const url = isEditing ? `/api/events/${event?.id}` : "/api/events";
      const method = isEditing ? "PUT" : "POST";

      // For FormData, we need to use fetch directly since apiRequest expects JSON
      console.log('🎯 Making fetch request to:', url, 'with method:', method);
      
      const response = await fetch(url, {
        method,
        body: formDataToSend,
        credentials: 'include'
      });

      console.log('🎯 Response received:', response.status, response.statusText);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.log('🎯 Error response data:', errorData);
        throw new Error(errorData.error || 'Failed to save event');
      }

      const result = await response.json();
      console.log('🎯 Success response:', result);
      return result;
    },
    onSuccess: (data) => {
      toast({
        title: isEditing ? "Event Updated" : "Event Created",
        description: isEditing ? "Your event has been updated successfully!" : "Your event has been created successfully!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", user?.id, "events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", user?.id, "collaboration-events"] });
      setOpen(false);
      if (!isEditing) {
        setLocation(`/events/${data.id}`);
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || (isEditing ? "Failed to update event" : "Failed to create event"),
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    console.log('🎯 Form submission started:', { formData, isAuthenticated, user });
    
    try {
      if (!formData.name || !formData.location) {
        toast({
          title: "Error",
          description: "Event name and location are required",
          variant: "destructive",
        });
        return;
      }

      // For editing, we should allow keeping existing dates
      if (!isEditing && (!formData.startDate || !formData.endDate)) {
        toast({
          title: "Error", 
          description: "Please select both start and end dates",
          variant: "destructive",
        });
        return;
      }

      if (formData.startDate && formData.endDate && formData.startDate >= formData.endDate) {
        toast({
          title: "Error",
          description: "End date must be after start date",
          variant: "destructive",
        });
        return;
      }

      console.log('🎯 About to call mutation with:', formData);
      createEventMutation.mutate(formData);
    } catch (error) {
      console.error('🚨 Form submission error:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    }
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

  const addCollaborator = () => {
    if (newCollaborator.trim() && !formData.collaborators.includes(newCollaborator.trim())) {
      setFormData(prev => ({
        ...prev,
        collaborators: [...prev.collaborators, newCollaborator.trim()]
      }));
      setNewCollaborator("");
    }
  };

  const removeCollaborator = (collaboratorToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      collaborators: prev.collaborators.filter(collab => collab !== collaboratorToRemove)
    }));
  };

  if (!isAuthenticated) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? `Edit Event - ${event?.name}` : "Create New Event"}</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="name">Event Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Enter event name"
                required
              />
            </div>
            
            <div>
              <Label htmlFor="location">Location *</Label>
              <Input
                id="location"
                value={formData.location}
                onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
                placeholder="Enter event location"
                required
              />
            </div>
          </div>

          <div>
            <Label htmlFor="description">Description *</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Describe your event..."
              rows={3}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Start Date *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left font-normal"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.startDate ? format(formData.startDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.startDate}
                    onSelect={(date) => setFormData(prev => ({ ...prev, startDate: date }))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div>
              <Label>End Date *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left font-normal"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.endDate ? format(formData.endDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.endDate}
                    onSelect={(date) => setFormData(prev => ({ ...prev, endDate: date }))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Category</Label>
              <Select value={formData.category} onValueChange={(value) => setFormData(prev => ({ ...prev, category: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {user?.role === 'school' || user?.role === 'school_admin' ? (
                    // School-specific categories
                    <>
                      <SelectItem value="class">Class</SelectItem>
                      <SelectItem value="individual">Individual</SelectItem>
                      <SelectItem value="sports">Sports</SelectItem>
                    </>
                  ) : (
                    // General categories for other users
                    <>
                      <SelectItem value="general">General</SelectItem>
                      <SelectItem value="sports">Sports</SelectItem>
                      <SelectItem value="cultural">Cultural</SelectItem>
                      <SelectItem value="academic">Academic</SelectItem>
                      <SelectItem value="social">Social</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>School Affiliation</Label>
              <Select value={formData.schoolAffiliation} onValueChange={(value) => setFormData(prev => ({ ...prev, schoolAffiliation: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select affiliation" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No School Affiliation</SelectItem>
                  <SelectItem value="oranje_meisie">Oranje Meisie Skool</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Event Password Protection Field */}
          <div>
            <div className="flex items-center space-x-2 mb-3">
              <Switch
                id="passwordProtected"
                checked={isPasswordProtected}
                onCheckedChange={(checked) => {
                  setIsPasswordProtected(checked);
                  setFormData(prev => ({ 
                    ...prev, 
                    schoolPassword: checked ? "" : ""
                  }));
                }}
              />
              <Label htmlFor="passwordProtected">Password protect this event</Label>
            </div>
            
            {isPasswordProtected && (
              <div>
                <Label htmlFor="schoolPassword">Event Access Password</Label>
                <div className="relative">
                  <Input
                    id="schoolPassword"
                    type={showPassword ? "text" : "password"}
                    value={formData.schoolPassword}
                    onChange={(e) => setFormData(prev => ({ ...prev, schoolPassword: e.target.value }))}
                    placeholder="Enter password to protect event photos"
                    className="pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <p className="text-sm text-[#6C757D] mt-1">
                  Users will need this password to view photos in this event. The event details will remain publicly visible.
                </p>
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="defaultPhotoPrice">Default Photo Price (R)</Label>
            <Input
              id="defaultPhotoPrice"
              type="number"
              step="0.01"
              min="0"
              value={formData.defaultPhotoPrice}
              onChange={(e) => setFormData(prev => ({ ...prev, defaultPhotoPrice: e.target.value }))}
              placeholder="25.00"
            />
            <p className="text-sm text-[#6C757D] mt-1">
              This will be the default price for all photos uploaded to this event. Individual photo prices can be adjusted during upload.
            </p>
          </div>

          <div>
            <Label htmlFor="coverImage">Cover Image</Label>
            <Input
              id="coverImage"
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setFormData(prev => ({ ...prev, coverImage: file }));
                }
              }}
            />
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              id="isPublic"
              checked={formData.isPublic}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, isPublic: checked }))}
            />
            <Label htmlFor="isPublic">Make event public</Label>
          </div>

          <div className="flex justify-end space-x-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={createEventMutation.isPending}
              onClick={() => console.log('🎯 BUTTON CLICKED!')}
            >
              {createEventMutation.isPending ? (isEditing ? "Updating..." : "Creating...") : (isEditing ? "Update Event" : "Create Event")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}