import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { useToast } from "@/hooks/use-toast";

interface EventSocialShareProps {
  title: string;
  description: string;
  url: string;
  imageUrl?: string | null;
  hashtags?: string[];
  trigger?: React.ReactNode;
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

export function EventSocialShare({ 
  title,
  description,
  url,
  imageUrl,
  hashtags = [],
  trigger,
  className 
}: EventSocialShareProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const { toast } = useToast();

  const shareText = `${title} - ${description}${hashtags.length > 0 ? ` #${hashtags.join(' #')}` : ''}`;

  const handlePlatformShare = async (platform: SharePlatform) => {
    switch (platform.action) {
      case 'url':
        const platformShareUrl = platform.getShareUrl(url, shareText);
        window.open(platformShareUrl, '_blank', 'width=600,height=400');
        break;
        
      case 'api':
        if (navigator.share && platform.name === 'Instagram') {
          try {
            await navigator.share({
              title: title,
              text: shareText,
              url: url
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
      await navigator.clipboard.writeText(`${shareText} ${url}`);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      toast({
        title: "Link Copied",
        description: "Event link copied to clipboard!"
      });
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
          title: title,
          text: shareText,
          url: url
        });
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          toast({
            title: "Share Failed",
            description: "Could not share event",
            variant: "destructive"
          });
        }
      }
    }
  };

  const defaultTrigger = (
    <Button 
      variant="outline" 
      className={cn("gap-2 border-[#6C757D]", className)}
    >
      <Share2 className="w-4 h-4" />
      Share Event
    </Button>
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger || defaultTrigger}
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share Event</DialogTitle>
          <DialogDescription>
            Share this amazing event with friends and family
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Event Preview */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start space-x-4">
                {imageUrl ? (
                  <img 
                    src={imageUrl} 
                    alt={title}
                    className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                    onError={(e) => {
                      // Hide image if it fails to load
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="w-16 h-16 bg-gradient-to-br from-[#F39C12] to-[#E67E22] rounded-lg flex items-center justify-center flex-shrink-0">
                    <Share2 className="w-8 h-8 text-white" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-sm text-[#2C3E50] mb-1 line-clamp-2">
                    {title}
                  </h3>
                  <p className="text-xs text-[#6C757D] line-clamp-2 mb-2">
                    {description}
                  </p>
                  {hashtags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {hashtags.slice(0, 3).map((tag) => (
                        <span key={tag} className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                          #{tag}
                        </span>
                      ))}
                      {hashtags.length > 3 && (
                        <span className="text-xs text-gray-500">+{hashtags.length - 3} more</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Native Share (if supported) */}
          {typeof navigator !== 'undefined' && navigator.share && typeof navigator.share === 'function' && (
            <Button 
              onClick={handleNativeShare}
              className="w-full justify-center gap-3"
              variant="outline"
            >
              <Share2 className="w-5 h-5" />
              Share via...
            </Button>
          )}

          {/* Platform Buttons */}
          <div className="grid grid-cols-2 gap-3">
            {platforms.map((platform) => (
              <Button
                key={platform.name}
                onClick={() => handlePlatformShare(platform)}
                className={cn(
                  "justify-center gap-3 text-white border-0 h-12 font-medium",
                  platform.color
                )}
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
            className="w-full justify-center gap-3 h-12"
          >
            {copiedLink ? (
              <>
                <Check className="w-5 h-5 text-green-600" />
                Link Copied!
              </>
            ) : (
              <>
                <Copy className="w-5 h-5" />
                Copy Link
              </>
            )}
          </Button>

          {/* Help Text */}
          <div className="pt-2 border-t">
            <p className="text-xs text-[#6C757D] text-center">
              Help photographers grow by sharing their amazing work!
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}