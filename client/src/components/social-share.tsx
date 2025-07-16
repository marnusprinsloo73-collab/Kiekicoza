import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from "@/components/ui/dialog";
import { Share2, Facebook, Instagram, MessageCircle, Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

// Photo sharing props
interface PhotoSocialShareProps {
  photoId: number;
  eventId: number;
  photoUrl: string;
  photoTitle?: string;
  eventName?: string;
  className?: string;
}

// Event sharing props
interface EventSocialShareProps {
  title: string;
  description: string;
  url: string;
  imageUrl?: string;
  hashtags?: string[];
  trigger?: React.ReactNode;
  className?: string;
}

type SocialShareProps = PhotoSocialShareProps | EventSocialShareProps;

interface SharePlatform {
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  getShareUrl: (url: string, text: string) => string;
  action: 'url' | 'api' | 'clipboard';
}

const platforms: SharePlatform[] = [
  {
    name: 'Facebook',
    icon: Facebook,
    color: 'bg-blue-600 hover:bg-blue-700',
    getShareUrl: (url: string, text: string) => 
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`,
    action: 'url'
  },
  {
    name: 'Instagram',
    icon: Instagram,
    color: 'bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600',
    getShareUrl: () => '', // Instagram requires native sharing
    action: 'api'
  },
  {
    name: 'WhatsApp',
    icon: MessageCircle,
    color: 'bg-green-500 hover:bg-green-600',
    getShareUrl: (url: string, text: string) => 
      `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
    action: 'url'
  }
];

// Type guard functions
function isPhotoShare(props: SocialShareProps): props is PhotoSocialShareProps {
  return 'photoId' in props && 'eventId' in props && 'photoUrl' in props;
}

function isEventShare(props: SocialShareProps): props is EventSocialShareProps {
  return 'title' in props && 'description' in props && 'url' in props;
}

export function SocialShare(props: SocialShareProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Extract common props
  const className = props.className;
  const trigger = isEventShare(props) ? props.trigger : undefined;

  // Generate sharing data based on type
  const shareUrl = isPhotoShare(props) ? `${window.location.origin}/photo/${props.photoId}` : props.url;
  const shareText = isPhotoShare(props) 
    ? `Check out this amazing photo${props.photoTitle ? ` "${props.photoTitle}"` : ''}${props.eventName ? ` from ${props.eventName}` : ''} on Kieki!`
    : props.description;

  const trackShareMutation = useMutation({
    mutationFn: async (platform: string) => {
      if (isPhotoShare(props)) {
        return apiRequest(`/api/photos/${props.photoId}/share`, 'POST', {
          platform,
          eventId: props.eventId,
          shareUrl: shareUrl,
          referralCode: `photo_${props.photoId}_${Date.now()}`
        });
      } else {
        // For event sharing, we can create a simpler tracking endpoint or skip tracking for now
        return Promise.resolve();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/analytics'] });
    }
  });

  const handlePlatformShare = async (platform: SharePlatform) => {
    // Track the share
    trackShareMutation.mutate(platform.name.toLowerCase());

    switch (platform.action) {
      case 'url':
        const platformShareUrl = platform.getShareUrl(shareUrl, shareText);
        window.open(platformShareUrl, '_blank', 'width=600,height=400');
        break;
        
      case 'api':
        if (navigator.share && platform.name === 'Instagram') {
          try {
            await navigator.share({
              title: photoTitle || 'Amazing Photo',
              text: shareText,
              url: shareUrl
            });
          } catch (error) {
            if ((error as Error).name !== 'AbortError') {
              toast({
                title: "Share Failed",
                description: "Could not share to Instagram. Try copying the link instead.",
                variant: "destructive"
              });
            }
          }
        }
        break;
        
      case 'clipboard':
        await copyToClipboard();
        break;
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      toast({
        title: "Link Copied",
        description: "Photo link copied to clipboard!"
      });
      
      // Track clipboard share
      trackShareMutation.mutate('clipboard');
    } catch (error) {
      toast({
        title: "Copy Failed",
        description: "Could not copy link to clipboard",
        variant: "destructive"
      });
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        const shareData = isPhotoShare(props) 
          ? {
              title: props.photoTitle || 'Amazing Photo from Kieki',
              text: shareText,
              url: shareUrl
            }
          : {
              title: props.title,
              text: shareText,
              url: shareUrl
            };
            
        await navigator.share(shareData);
        
        // Track native share
        trackShareMutation.mutate('native');
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          toast({
            title: "Share Failed",
            description: isPhotoShare(props) ? "Could not share photo" : "Could not share event",
            variant: "destructive"
          });
        }
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button 
            variant="outline" 
            size="sm" 
            className={cn("gap-2", className)}
          >
            <Share2 className="w-4 h-4" />
            Share
          </Button>
        )}
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isPhotoShare(props) ? "Share Photo" : "Share Event"}
          </DialogTitle>
          <DialogDescription>
            {isPhotoShare(props) 
              ? "Share this amazing photo with friends and family"
              : "Share this event with friends and family"
            }
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Content Preview */}
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center space-x-3">
                {isPhotoShare(props) ? (
                  <>
                    <img 
                      src={props.photoUrl} 
                      alt={props.photoTitle || "Photo"}
                      className="w-12 h-12 rounded object-cover"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">
                        {props.photoTitle || "Amazing Photo"}
                      </p>
                      {props.eventName && (
                        <p className="text-xs text-muted-foreground truncate">
                          {props.eventName}
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    {props.imageUrl && (
                      <img 
                        src={props.imageUrl} 
                        alt={props.title}
                        className="w-12 h-12 rounded object-cover"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">
                        {props.title}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {props.description}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Native Share (if supported) */}
          {typeof navigator !== 'undefined' && navigator.share && typeof navigator.share === 'function' && (
            <Button 
              onClick={handleNativeShare}
              className="w-full justify-start gap-3"
              variant="outline"
            >
              <Share2 className="w-5 h-5" />
              Share via...
            </Button>
          )}

          {/* Platform Buttons */}
          <div className="grid grid-cols-2 gap-2">
            {platforms.map((platform) => (
              <Button
                key={platform.name}
                onClick={() => handlePlatformShare(platform)}
                className={cn(
                  "justify-start gap-3 text-white border-0",
                  platform.color
                )}
                disabled={trackShareMutation.isPending}
              >
                <platform.icon className="w-5 h-5" />
                {platform.name}
              </Button>
            ))}
          </div>

          {/* Copy Link */}
          <Button
            onClick={copyToClipboard}
            variant="outline"
            className="w-full justify-start gap-3"
            disabled={trackShareMutation.isPending}
          >
            {copiedLink ? (
              <Check className="w-5 h-5 text-green-600" />
            ) : (
              <Copy className="w-5 h-5" />
            )}
            {copiedLink ? "Link Copied!" : "Copy Link"}
          </Button>

          {/* Share Stats */}
          <div className="pt-2 border-t">
            <p className="text-xs text-muted-foreground text-center">
              Help photographers grow by sharing their amazing work!
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}