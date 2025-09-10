import { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PhotoGallery } from "@/components/photo-gallery";
import { EventSocialShare } from "@/components/event-social-share";
import { FolderGalleryTree } from "@/components/folder-gallery-tree";
import { FolderTiles } from "@/components/folder-tiles";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, MapPin, Image, ArrowLeft, Upload, FolderTree, Users, Lock, ChevronDown, ChevronUp, Camera } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { MobileOptimizationManager } from "@/lib/mobile-optimizations";
import { CollaborationInviteModal } from "@/components/collaboration-invite-modal";
import { EventCollaborators } from "@/components/event-collaborators";
import { PhotographerFolderModal } from "@/components/photographer-folder-modal";
import { PhotographerSalesDashboard } from "@/components/photographer-sales-dashboard";
import { FolderUploadModal } from "@/components/folder-upload-modal";
import { EventSubscribeButton } from "@/components/event-subscribe-button";
import { ExitIntentPopup } from "@/components/exit-intent-popup";
import { EmptyGalleryDialog } from "@/components/empty-gallery-dialog";
import { SchoolPasswordModal } from "@/components/school-password-modal";
import { EventManagementButtons } from "@/components/event-management-buttons";
import { CreateAccountModal } from "@/components/create-account-modal";
import { useExitIntent } from "@/hooks/use-exit-intent";
import { cn } from "@/lib/utils";
import type { Event, Photo, Folder } from "@shared/schema";

export default function EventDetail() {
  const { id } = useParams();
  const [selectedFolderId, setSelectedFolderId] = useState<number | null>(null);
  const photoGalleryRef = useRef<HTMLDivElement>(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedUploadFolder, setSelectedUploadFolder] = useState<{id: number, name: string} | null>(null);
  const [subscriptionModalOpen, setSubscriptionModalOpen] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [emptyGalleryModalOpen, setEmptyGalleryModalOpen] = useState(false);
  const [selectedEmptyFolder, setSelectedEmptyFolder] = useState<Folder | null>(null);
  const [schoolPasswordModalOpen, setSchoolPasswordModalOpen] = useState(false);
  const [isSchoolEventVerified, setIsSchoolEventVerified] = useState(false);
  const [showCreateAccountModal, setShowCreateAccountModal] = useState(false);
  const [pendingDownload, setPendingDownload] = useState<{url: string, filename: string} | null>(null);
  const [showMobileFolders, setShowMobileFolders] = useState(false);
  const [minimizeTilesOnSelection, setMinimizeTilesOnSelection] = useState(false);
  const tilesContainerRef = useRef<HTMLDivElement>(null);
  const { user, isAuthenticated, isPhotographer } = useAuth();
  const { cart, addToCart, removeFromCart } = useCart();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  
  // Exit intent detection
  const { showExitIntent, dismissExitIntent } = useExitIntent({
    threshold: 10,
    delay: 100,
    cooldown: 86400000 // 24 hours
  });

  const { data: event, isLoading: eventLoading } = useQuery<Event>({
    queryKey: [`/api/events/${id}`],
    enabled: !!id,
  });

  // Only load photos when a folder/gallery is selected or "All Photos" is requested
  const [loadAllPhotos, setLoadAllPhotos] = useState(false);
  
  const { data: photos = [], isLoading: photosLoading } = useQuery<Photo[]>({
    queryKey: [`/api/events/${id}/photos`, selectedFolderId, loadAllPhotos],
    queryFn: async () => {
      const url = selectedFolderId 
        ? `/api/events/${id}/photos?folderId=${selectedFolderId}`
        : `/api/events/${id}/photos`;
      
      const response = await fetch(url, {
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch photos');
      }
      
      return response.json();
    },
    enabled: !!id && (selectedFolderId !== null || loadAllPhotos),
  });

  const { data: folders = [] } = useQuery<Folder[]>({
    queryKey: [`/api/events/${id}/folders`],
    enabled: !!id,
  });

  // Get selected folder data for empty gallery dialog
  const selectedFolder = folders.find(folder => folder.id === selectedFolderId);

  // Get child galleries for the selected folder
  const childGalleries = selectedFolderId 
    ? folders.filter(folder => 
        folder.parentFolderId === selectedFolderId && 
        folder.type === 'gallery'
      )
    : [];

  // Check subscription status
  const { data: subscriptionStatus } = useQuery({
    queryKey: [`/api/events/${id}/subscription-status`],
    queryFn: async () => {
      const email = localStorage.getItem('userEmail') || '';
      if (!email) return { subscribed: false };
      
      const response = await fetch(`/api/events/${id}/subscription-status?email=${encodeURIComponent(email)}`, {
        credentials: 'include'
      });
      
      if (!response.ok) {
        return { subscribed: false };
      }
      
      const data = await response.json();
      setIsSubscribed(data.subscribed);
      return data;
    },
    enabled: !!id,
  });

  // Fetch event collaborators
  const { data: collaboratorsData, error: collaboratorsError } = useQuery<any>({
    queryKey: [`/api/events/${id}/collaborators`],
    enabled: !!id,
    retry: 1,
    retryOnMount: false
  });

  // Extract collaborators array from the response
  const collaborators = collaboratorsData?.collaborators || [];

  // Check if event requires password verification (any event can have a password)
  useEffect(() => {
    if (event && event.schoolPassword) {
      // Check session storage for verification status
      const isVerified = sessionStorage.getItem(`event_${event.id}_verified`) === 'true';
      
      if (isVerified) {
        setIsSchoolEventVerified(true);
      } else {
        // Event has password protection but user hasn't verified yet
        setIsSchoolEventVerified(false);
      }
    } else {
      // Events without passwords are always accessible
      setIsSchoolEventVerified(true);
    }
  }, [event]);

  // Auto-scroll to photo gallery when a folder is selected or all photos are loaded
  useEffect(() => {
    if (selectedFolderId !== null || loadAllPhotos) {
      // Minimize tiles section on mobile for better UX
      setMinimizeTilesOnSelection(true);
      
      // Scroll to photo gallery
      setTimeout(() => {
        if (photoGalleryRef.current) {
          photoGalleryRef.current.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
            inline: 'nearest'
          });
        } else {
          // Fallback: scroll to a reasonable position
          window.scrollTo({
            top: window.innerHeight * 0.6,
            behavior: 'smooth'
          });
        }
      }, 200);
    }
  }, [selectedFolderId, loadAllPhotos]);

  // Photo deletion mutation
  const deletePhotoMutation = useMutation({
    mutationFn: async (photoId: number) => {
      await apiRequest('DELETE', `/api/photos/${photoId}`);
    },
    onSuccess: () => {
      // Invalidate both the general photos query and the folder-specific query
      queryClient.invalidateQueries({ queryKey: [`/api/events/${id}/photos`] });
      if (selectedFolderId) {
        queryClient.invalidateQueries({ queryKey: [`/api/events/${id}/photos`, selectedFolderId] });
      }
      toast({
        title: "Success",
        description: "Photo deleted successfully",
        variant: "success"
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete photo",
        variant: "destructive"
      });
    }
  });

  // Check if user is event organizer or collaborator
  const isEventOrganizer = Boolean(user && event && event.organizerId === user.id);
  const isEventCollaborator = Boolean(user && Array.isArray(collaborators) && collaborators.some(collab => collab.userId === user.id));

  // Enhanced photo management permissions - check individual photo ownership
  const canManagePhotos = Boolean(user && event && (
    // Event organizer can manage all photos
    isEventOrganizer || 
    // Photographers can manage their own photos or if they're collaborators
    (isPhotographer && (isEventCollaborator || photos.some(photo => photo.uploaderId === user.id))) ||
    // School users can manage photos in their events
    (user.role === 'school' && (isEventOrganizer || isEventCollaborator)) ||
    // Super admins and admins can manage any photos
    (user.role === 'admin' || user.role === 'super_admin')
  ));

  if (eventLoading) {
    return (
      <div className="min-h-screen bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
            <div className="h-32 bg-gray-200 rounded mb-8"></div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-40 bg-gray-200 rounded"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-[#2C3E50] mb-2">Event not found</h2>
          <p className="text-[#6C757D] mb-4">The event you're looking for doesn't exist.</p>
          <Button asChild className="bg-[#F39C12] hover:bg-[#F39C12]/90">
            <Link href="/events">Back to Events</Link>
          </Button>
        </div>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'upcoming':
        return 'bg-blue-100 text-blue-800';
      case 'archived':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleDeletePhoto = async (photoId: number) => {
    deletePhotoMutation.mutate(photoId);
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

  const handleFreeDownload = async (photo: Photo) => {
    try {
      // Call new analytics-enabled free download endpoint
      const response = await fetch(`/api/photos/${photo.id}/free-download`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          userEmail: user?.email || null,
          sessionId: document.cookie.split(';').find(row => row.trim().startsWith('connect.sid='))?.split('=')[1] || null
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Download failed');
      }

      const data = await response.json();
      
      if (data.success && data.downloadUrl) {
        // For unauthenticated users, encourage account creation (optional)
        if (!isAuthenticated) {
          // Store pending download info for potential post-signup processing
          const pendingDownloadInfo = {
            url: data.downloadUrl,
            filename: data.filename,
            photoId: photo.id,
            photoTitle: photo.title,
            eventUrl: window.location.href
          };
          localStorage.setItem('kieki_pending_download', JSON.stringify(pendingDownloadInfo));
          
          toast({
            title: "Free Download Started",
            description: `${photo.title || 'Photo'} is downloading. Create an account to track your downloads!`,
            variant: "success"
          });
        } else {
          toast({
            title: "Free Download Started", 
            description: `${photo.title || 'Photo'} is downloading`,
            variant: "success"
          });
        }
        
        // Proceed with download
        await downloadFile(data.downloadUrl, data.filename);
        
        console.log(`📊 Free download tracked for photo ${photo.id}: ${photo.title}`);
      } else {
        throw new Error('Invalid download response');
      }
    } catch (error: any) {
      console.error('Free download error:', error);
      toast({
        title: "Download Failed",
        description: error.message || "Failed to download the photo",
        variant: "destructive"
      });
    }
  };

  const downloadFile = async (url: string, filename: string) => {
    try {
      // Fetch the image as a blob to ensure proper download
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Cache-Control': 'no-cache'
        }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.status}`);
      }
      
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      
      // Create download link
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      link.style.display = 'none';
      
      // Trigger download
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up blob URL
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Download error:', error);
      // Fallback to direct link if blob download fails
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };



  const cartTotal = cart.reduce((sum, photo) => sum + parseFloat(photo.price), 0);

  const handleUploadToFolder = (folderId: number, folderName: string) => {
    setSelectedUploadFolder({ id: folderId, name: folderName });
    setUploadModalOpen(true);
  };

  const handleExitIntentSubscribe = () => {
    // Trigger the subscription modal from EventSubscribeButton
    setSubscriptionModalOpen(true);
    dismissExitIntent();
  };

  const handleEmptyGalleryAction = () => {
    if (selectedFolder) {
      setSelectedEmptyFolder(selectedFolder);
      setEmptyGalleryModalOpen(true);
    }
  };

  const handleEmptyGallerySubscribe = () => {
    setEmptyGalleryModalOpen(false);
    setSubscriptionModalOpen(true);
  };

  const handlePasswordVerified = () => {
    setIsSchoolEventVerified(true);
    setSchoolPasswordModalOpen(false);
  };

  const handlePasswordCancel = () => {
    setSchoolPasswordModalOpen(false);
    // Redirect back to events page
    setLocation('/events');
  };

  // Function to check if user can view photos (password protected events)
  const canViewPhotos = () => {
    if (!event) return false;
    
    // If event has no password, photos are publicly viewable
    if (!event.schoolPassword) return true;
    
    // If event has password, check if user has verified
    return isSchoolEventVerified;
  };

  // Function to handle photo access attempt
  const handlePhotoAccess = () => {
    if (event && event.schoolPassword && !isSchoolEventVerified) {
      setSchoolPasswordModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-20">
        {/* Back Button */}
        <Button asChild variant="ghost" className="mb-6">
          <Link href="/events">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Events
          </Link>
        </Button>

        {/* Event Header */}
        <div className="bg-white rounded-xl shadow-sm border p-6 mb-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
            <div className="mb-4 lg:mb-0">
              <div className="flex items-center gap-3 mb-3">
                <h1 className="text-2xl md:text-3xl font-bold text-[#2C3E50]">
                  {event.name}
                </h1>
                <Badge className={getStatusColor(event.status)}>
                  {event.status}
                </Badge>
              </div>
              
              <div className="flex flex-wrap items-center gap-4 text-sm text-[#6C757D] mb-4">
                <div className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  <span>
                    {new Date(event.startDate).toLocaleDateString()}
                  </span>
                </div>
                {event.location && (
                  <div className="flex items-center gap-1">
                    <MapPin className="w-4 h-4" />
                    <span>{event.location}</span>
                  </div>
                )}
                <div className="flex items-center gap-1">
                  <Image className="w-4 h-4" />
                  <span>{photos.length} photos</span>
                </div>
              </div>

              {event.description && (
                <p className="text-[#6C757D] mb-4 max-w-2xl">
                  {event.description}
                </p>
              )}


            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {isAuthenticated && user && (user.id === event.organizerId || isEventCollaborator) && (
                <>
                  <Button asChild className="bg-[#F39C12] hover:bg-[#F39C12]/90">
                    <Link href={`/events/${id}/upload`}>
                      <Upload className="w-4 h-4 mr-2" />
                      Upload Photos
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={`/events/${id}/folders`}>
                      <FolderTree className="w-4 h-4 mr-2" />
                      Manage Folders
                    </Link>
                  </Button>
                  {/* Collaboration Invite Button - only for event owners */}
                  {user.id === event.organizerId && (
                    <CollaborationInviteModal 
                      eventId={parseInt(id!)} 
                      eventName={event.name}
                      trigger={
                        <Button variant="outline" className="border-[#F39C12] text-[#F39C12] hover:bg-[#F39C12]/10">
                          <Users className="w-4 h-4 mr-2" />
                          Invite Collaborator
                        </Button>
                      }
                    />
                  )}
                </>
              )}
              <EventSubscribeButton 
                event={event} 
                className="mb-2 sm:mb-0" 
                externalOpen={subscriptionModalOpen}
                onExternalOpenChange={setSubscriptionModalOpen}
              />
              
              {/* Event Management Buttons for Event Owners/Admins */}
              <EventManagementButtons
                event={{
                  id: event.id,
                  name: event.name,
                  organizerId: event.organizerId
                }}
                isOwner={Boolean(user && user.id === event.organizerId)}
                onEdit={() => setLocation(`/edit-event/${event.id}`)}
                onCollaborators={() => setLocation(`/events/${event.id}/collaborators`)}
              />
              <EventSocialShare
                title={`${event.name} - Event Photos`}
                description={event.description || `Discover amazing photos from ${event.name} event on Kieki`}
                url={window.location.href}
                imageUrl={event.coverImageUrl}
                hashtags={['Kieki', 'EventPhotography', 'Photos', ...(event.tags || [])]}
                className="mb-2 sm:mb-0"
              />
              {cart.length > 0 && (
                <Button className="bg-[#F39C12] hover:bg-[#F39C12]/90 hidden sm:flex">
                  Cart ({cart.length}) - R{cartTotal.toFixed(2)}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Event Collaborators Section - only visible to event organizer */}
        {isAuthenticated && user && user.id === event.organizerId && (
          <div className="mb-8">
            <EventCollaborators 
              eventId={parseInt(id!)} 
              eventName={event.name}
              isOwner={user.id === event.organizerId}
            />
          </div>
        )}

        {/* Photographer Tools Section */}
        {isAuthenticated && user && isPhotographer && (user.id === event.organizerId || isEventCollaborator) && (
          <div className="mb-8">
            <Tabs defaultValue="folders" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="folders">My Folders</TabsTrigger>
                <TabsTrigger value="earnings">Earnings</TabsTrigger>
              </TabsList>
              
              <TabsContent value="folders" className="space-y-4">
                <div className="bg-white rounded-xl shadow-sm border p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-[#2C3E50]">My Folders</h3>
                  </div>
                  <p className="text-sm text-[#6C757D] mb-4">
                    Use the "Add" button in Event Structure below to create folders and organize your photos.
                  </p>
                </div>
              </TabsContent>
              
              <TabsContent value="earnings" className="space-y-4">
                <div className="bg-white rounded-xl shadow-sm border p-6">
                  <h3 className="text-lg font-semibold text-[#2C3E50] mb-4">Sales & Earnings</h3>
                  <PhotographerSalesDashboard
                    eventId={parseInt(id!)}
                    photographerId={user.id}
                  />
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}

        {/* Event Structure and Photo Gallery - Single Column Layout for Mobile */}
        <div className="space-y-6">
          {/* Folder Tiles - Collapsible when selection is made */}
          <div 
            ref={tilesContainerRef}
            className={cn(
              "bg-white rounded-xl shadow-sm border transition-all duration-300 overflow-hidden",
              minimizeTilesOnSelection ? "max-h-20" : "max-h-none"
            )}
          >
            {/* Header when minimized */}
            {minimizeTilesOnSelection && (selectedFolderId !== null || loadAllPhotos) && (
              <div className="p-4 border-b bg-gray-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Camera className="w-5 h-5 text-[#F39C12]" />
                    <span className="font-medium text-gray-900">
                      {selectedFolderId ? folders.find(f => f.id === selectedFolderId)?.name || 'Selected Gallery' : 'All Photos'}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setMinimizeTilesOnSelection(false)}
                    className="text-[#F39C12] hover:text-[#F39C12]/80"
                  >
                    <ChevronDown className="w-4 h-4" />
                    Show Galleries
                  </Button>
                </div>
              </div>
            )}
            
            {/* Tiles content - hidden when minimized */}
            <div className={cn(
              "transition-all duration-300",
              minimizeTilesOnSelection ? "opacity-0 max-h-0 overflow-hidden" : "opacity-100 p-6"
            )}>
              <FolderTiles
                eventId={parseInt(id!)}
                onSelectFolder={(folderId: number | null) => {
                  setSelectedFolderId(folderId);
                  // Reset loadAllPhotos when a specific folder is selected
                  if (folderId !== null) {
                    setLoadAllPhotos(false);
                  } else {
                    // When selecting "All Photos", load all photos
                    setLoadAllPhotos(true);
                  }
                }}
                selectedFolderId={selectedFolderId}
                isPhotographerView={Boolean(isAuthenticated && user && (isEventOrganizer || (isPhotographer && isEventCollaborator)))}
                onUploadToFolder={handleUploadToFolder}
              />
            </div>
          </div>

          {/* Right Side - Photo Gallery */}
          <div className="flex-1">
            <div className="bg-white rounded-xl shadow-sm border p-6">
              {selectedFolderId && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                  <div className="flex items-center gap-2">
                    <FolderTree className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-medium text-blue-800">
                      Viewing gallery photos
                    </span>
                  </div>
                </div>
              )}

              {/* "View All Photos" button when no folder is selected and photos haven't been loaded */}
              {!selectedFolderId && !loadAllPhotos && (
                <div className="text-center py-12">
                  <Image className="w-16 h-16 text-[#6C757D] mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-[#2C3E50] mb-2">
                    Ready to view photos
                  </h3>
                  <p className="text-[#6C757D] mb-6">
                    Select a gallery from the left, or view all photos in this event
                  </p>
                  <Button 
                    onClick={() => setLoadAllPhotos(true)}
                    className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                  >
                    <Image className="w-4 h-4 mr-2" />
                    View All Photos
                  </Button>
                </div>
              )}

              {/* Photo Gallery with Password Protection */}
              {(selectedFolderId !== null || loadAllPhotos) && !canViewPhotos() ? (
                /* Password Protection Overlay */
                <div className="text-center py-16">
                  <div className="max-w-md mx-auto">
                    <div className="bg-gradient-to-br from-[#F39C12]/10 to-[#F39C12]/20 rounded-xl p-8 border border-[#F39C12]/20">
                      <Lock className="w-16 h-16 text-[#F39C12] mx-auto mb-4" />
                      <h3 className="text-xl font-semibold text-[#2C3E50] mb-2">
                        Protected Event Content
                      </h3>
                      <p className="text-[#6C757D] mb-6">
                        This event requires a password to view photos. Contact the event organizer for access.
                      </p>
                      <Button 
                        onClick={handlePhotoAccess}
                        className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                      >
                        <Lock className="w-4 h-4 mr-2" />
                        Enter Password
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (selectedFolderId !== null || loadAllPhotos) && photosLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: 12 }, (_, i) => (
                    <div key={i} className="bg-gray-200 rounded-lg animate-pulse aspect-[4/3]"></div>
                  ))}
                </div>
              ) : (selectedFolderId !== null || loadAllPhotos) && photos.length === 0 ? (
                <>
                  {/* Show child galleries if they exist, otherwise show empty message */}
                  {selectedFolderId && childGalleries.length > 0 ? (
                    <div className="space-y-4">
                      <div className="text-center py-6">
                        <h3 className="text-xl font-semibold text-[#2C3E50] mb-2">
                          Galleries in this folder
                        </h3>
                        <p className="text-[#6C757D] mb-6">
                          Select a gallery to view photos
                        </p>
                      </div>
                      
                      {/* Gallery tiles */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                        {childGalleries.map((gallery) => (
                          <button
                            key={gallery.id}
                            onClick={() => setSelectedFolderId(gallery.id)}
                            className="bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg p-4 transition-colors group touch-feedback"
                          >
                            <div className="flex flex-col items-center gap-2">
                              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center group-hover:bg-green-200 transition-colors">
                                <Camera className="w-6 h-6 text-green-600" />
                              </div>
                              <span className="text-sm font-medium text-gray-900 text-center line-clamp-2">
                                {gallery.name}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <Image className="w-16 h-16 text-[#6C757D] mx-auto mb-4" />
                      <h3 className="text-xl font-semibold text-[#2C3E50] mb-2">
                        {selectedFolderId ? "No photos in this gallery" : "No photos available"}
                      </h3>
                      <p className="text-[#6C757D] mb-6">
                        {selectedFolderId 
                          ? "This gallery is empty. Photos will appear here once uploaded."
                          : "Photos will be available once they are uploaded by the photographer."
                        }
                      </p>
                      {selectedFolderId && selectedFolder && (
                        <Button 
                          onClick={handleEmptyGalleryAction}
                          className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                        >
                          {user && user.role === 'photographer' && 
                           (selectedFolder.photographerId === user.id || event.organizerId === user.id) 
                            ? "Upload Photos" 
                            : "Get Notified"
                          }
                        </Button>
                      )}
                    </div>
                  )}
                </>
              ) : (selectedFolderId !== null || loadAllPhotos) && (
                <div ref={photoGalleryRef}>
                  <PhotoGallery
                  photos={photos}
                  onAddToCart={handleAddToCart}
                  onRemoveFromCart={handleRemoveFromCart}
                  onBuyNow={handleBuyNow}
                  onFreeDownload={handleFreeDownload}
                  cart={cart}
                  isPhotographerView={canManagePhotos}
                  onDeletePhoto={canManagePhotos ? handleDeletePhoto : undefined}
                  eventData={{
                    id: event.id,
                    name: event.name,
                    description: event.description,
                    coverImageUrl: event.coverImageUrl,
                    tags: event.tags
                  }}
                />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Fixed Cart Summary */}
      {cart.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-[#2C3E50] text-white p-4 shadow-lg z-50">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-4">
              <span className="font-semibold">
                Cart: {cart.length} items
              </span>
              <span className="text-[#F39C12] font-bold">
                R {cartTotal.toFixed(2)}
              </span>
            </div>
            <Link href="/checkout">
              <Button className="bg-[#F39C12] hover:bg-[#F39C12]/90">
                Checkout
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {selectedUploadFolder && (
        <FolderUploadModal
          isOpen={uploadModalOpen}
          onClose={() => {
            setUploadModalOpen(false);
            setSelectedUploadFolder(null);
          }}
          eventId={parseInt(id!)}
          folderId={selectedUploadFolder.id}
          folderName={selectedUploadFolder.name}
          eventData={event}
        />
      )}

      {/* Empty Gallery Dialog */}
      {selectedEmptyFolder && event && (
        <EmptyGalleryDialog
          isOpen={emptyGalleryModalOpen}
          onClose={() => {
            setEmptyGalleryModalOpen(false);
            setSelectedEmptyFolder(null);
          }}
          folder={selectedEmptyFolder}
          event={event}
          onSubscribe={handleEmptyGallerySubscribe}
        />
      )}

      {/* Exit Intent Popup */}
      <ExitIntentPopup
        isOpen={showExitIntent}
        onClose={dismissExitIntent}
        onSubscribe={handleExitIntentSubscribe}
        eventName={event.name}
        isSubscribed={isSubscribed}
      />

      {/* Password Protection Modal */}
      {event && event.schoolPassword && (
        <SchoolPasswordModal
          eventName={event.name}
          schoolAffiliation={event.schoolAffiliation || 'protected'}
          isOpen={schoolPasswordModalOpen}
          onPasswordVerified={handlePasswordVerified}
          onCancel={handlePasswordCancel}
          eventId={event.id}
        />
      )}

      {/* Create Account Modal */}
      <CreateAccountModal
        isOpen={showCreateAccountModal}
        onOpenChange={setShowCreateAccountModal}
      />
    </div>
  );
}
