import { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Calendar, MapPin, Image, ArrowLeft, Upload, FolderTree, Share } from 'lucide-react';
import { Link } from 'wouter';
import { cn } from '@/lib/utils';

interface MobileEventLayoutProps {
  event: {
    id: number;
    name: string;
    description?: string;
    location?: string;
    startDate: string;
    status: string;
    coverImageUrl?: string;
  };
  photoCount: number;
  canUpload?: boolean;
  canManage?: boolean;
  onShare?: () => void;
  children: ReactNode;
}

export function MobileEventLayout({
  event,
  photoCount,
  canUpload = false,
  canManage = false,
  onShare,
  children
}: MobileEventLayoutProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'upcoming':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'archived':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile Header */}
      <div className="bg-white border-b border-gray-200 safe-area-top">
        <div className="px-4 py-3">
          <div className="flex items-center gap-3 mb-3">
            <Button asChild variant="ghost" size="sm" className="touch-target">
              <Link href="/events">
                <ArrowLeft className="w-5 h-5" />
              </Link>
            </Button>
            <div className="flex-1 min-w-0">
              <h1 className="text-lg font-semibold text-gray-900 truncate">
                {event.name}
              </h1>
            </div>
            <Badge className={cn("text-xs font-medium", getStatusColor(event.status))}>
              {event.status}
            </Badge>
          </div>
        </div>
      </div>

      {/* Event Meta Information */}
      <div className="bg-white border-b border-gray-200">
        <div className="px-4 py-4 space-y-3">
          <div className="flex items-center gap-4 text-sm text-gray-600">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              <span>{new Date(event.startDate).toLocaleDateString()}</span>
            </div>
            {event.location && (
              <div className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4" />
                <span className="truncate">{event.location}</span>
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-1.5 text-sm text-gray-600">
            <Image className="w-4 h-4" />
            <span>{photoCount} photos</span>
          </div>

          {event.description && (
            <p className="text-sm text-gray-700 line-clamp-2">
              {event.description}
            </p>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="bg-white border-b border-gray-200">
        <div className="px-4 py-3">
          <div className="flex gap-3 mobile-optimized-buttons">
            {canUpload && (
              <Button 
                asChild 
                className="flex-1 bg-[#F39C12] hover:bg-[#F39C12]/90 touch-feedback"
              >
                <Link href={`/events/${event.id}/upload`}>
                  <Upload className="w-4 h-4 mr-2" />
                  Upload Photos
                </Link>
              </Button>
            )}
            
            {canManage && (
              <Button 
                asChild 
                variant="outline" 
                className="flex-1 touch-feedback"
              >
                <Link href={`/events/${event.id}/folders`}>
                  <FolderTree className="w-4 h-4 mr-2" />
                  Manage Folders
                </Link>
              </Button>
            )}
            
            {onShare && (
              <Button 
                onClick={onShare}
                variant="outline" 
                size="sm"
                className="touch-feedback"
              >
                <Share className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1">
        {children}
      </div>
    </div>
  );
}

// Event Structure Card for mobile
interface MobileEventStructureProps {
  folders: Array<{
    id: number;
    name: string;
    type: string;
  }>;
  onAddFolder?: () => void;
  canManage?: boolean;
}

export function MobileEventStructure({ 
  folders, 
  onAddFolder, 
  canManage = false 
}: MobileEventStructureProps) {
  return (
    <div className="bg-white mobile-card">
      <div className="mobile-card-content">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <FolderTree className="w-5 h-5 text-gray-600" />
            Event Structure
          </h3>
          {canManage && onAddFolder && (
            <Button 
              onClick={onAddFolder}
              variant="outline" 
              size="sm"
              className="touch-feedback"
            >
              Add
            </Button>
          )}
        </div>

        <div className="space-y-2">
          {folders.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <FolderTree className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p className="text-sm">No folders available</p>
            </div>
          ) : (
            folders.map((folder) => (
              <div 
                key={folder.id}
                className="folder-item-mobile touch-feedback"
              >
                <div className="flex items-center gap-3">
                  <FolderTree className="w-4 h-4 text-gray-600" />
                  <span className="font-medium text-gray-900">{folder.name}</span>
                  <Badge 
                    variant="secondary" 
                    className="ml-auto text-xs"
                  >
                    {folder.type === 'gallery' ? 'Gallery' : 'Folder'}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// Photo Grid for mobile
interface MobilePhotoGridProps {
  photos: Array<{
    id: number;
    url: string;
    thumbnailUrl?: string;
    title?: string;
  }>;
  onPhotoClick?: (photo: any) => void;
}

export function MobilePhotoGrid({ photos, onPhotoClick }: MobilePhotoGridProps) {
  if (photos.length === 0) {
    return (
      <div className="bg-white mobile-card">
        <div className="mobile-card-content">
          <div className="text-center py-12 text-gray-500">
            <Image className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No photos available
            </h3>
            <p className="text-sm text-gray-600">
              Photos will appear here once they're uploaded
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {photos.map((photo) => (
          <button
            key={photo.id}
            onClick={() => onPhotoClick?.(photo)}
            className="bg-gray-100 rounded-lg overflow-hidden touch-feedback aspect-[4/3] block w-full"
          >
            <img
              src={photo.thumbnailUrl || photo.url}
              alt={photo.title || 'Event photo'}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </button>
        ))}
      </div>
    </div>
  );
}