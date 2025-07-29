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
import { Share2, Facebook, Instagram, Twitter, MessageCircle, Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface SocialShareProps {
  photoId: number;
  eventId: number;
  photoUrl: string;
  photoTitle?: string;
  eventName?: string;
  className?: string;
}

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
    name: 'X',
    icon: ({ className }: { className?: string }) => (
      <svg 
        className={className} 
        viewBox="0 0 24 24" 
        fill="currentColor"
      >
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
      </svg>
    ),
    color: 'bg-black hover:bg-gray-800',
    getShareUrl: (url: string, text: string) => 
      `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
    action: 'url'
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

export function SocialShare({ 
  photoId, 
  eventId, 
  photoUrl, 
  photoTitle, 
  eventName, 
  className 
}: SocialShareProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [shareUrl, setShareUrl] = useState(`${window.location.origin}/photo/${photoId}`);
  const shareText = `Check out this amazing photo${photoTitle ? ` "${photoTitle}"` : ''}${eventName ? ` from ${eventName}` : ''} on Kieki!`;

  const trackShareMutation = useMutation({
    mutationFn: async (platform: string) => {
      const response = await apiRequest('POST', `/api/photos/${photoId}/share`, {
        platform
      });
      return response;
    },
    onSuccess: (data: any) => {
      // Update shareUrl with the one from the server (includes slug)
      if (data?.shareUrl) {
        setShareUrl(data.shareUrl);
      }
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
        await navigator.share({
          title: photoTitle || 'Amazing Photo from Kieki',
          text: shareText,
          url: shareUrl
        });
        
        // Track native share
        trackShareMutation.mutate('native');
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          toast({
            title: "Share Failed",
            description: "Could not share photo",
            variant: "destructive"
          });
        }
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button 
          variant="outline" 
          size="sm" 
          className={cn("gap-2", className)}
        >
          <Share2 className="w-4 h-4" />
          Share
        </Button>
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share Photo</DialogTitle>
          <DialogDescription>
            Share this amazing photo with friends and family
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Photo Preview */}
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center space-x-3">
                <img 
                  src={photoUrl} 
                  alt={photoTitle || "Photo"}
                  className="w-12 h-12 rounded object-cover"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">
                    {photoTitle || "Amazing Photo"}
                  </p>
                  {eventName && (
                    <p className="text-xs text-muted-foreground truncate">
                      {eventName}
                    </p>
                  )}
                </div>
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