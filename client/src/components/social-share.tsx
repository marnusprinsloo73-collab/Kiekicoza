import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Share2, Facebook, Twitter, Instagram, MessageCircle, Mail, Copy, X, MapPin, Image as ImageIcon } from "lucide-react";

interface SocialShareProps {
  title: string;
  description?: string;
  url: string;
  imageUrl?: string | null;
  hashtags?: string[];
  trigger?: React.ReactNode;
}

export function SocialShare({ 
  title, 
  description = "", 
  url, 
  imageUrl, 
  hashtags = [],
  trigger 
}: SocialShareProps) {
  const [isOpen, setIsOpen] = useState(false);

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const encodedDescription = encodeURIComponent(description);
  const encodedHashtags = hashtags.map(tag => `#${tag.replace(/\s+/g, '')}`).join(' ');
  const fullText = `${title} ${description} ${encodedHashtags}`.trim();
  const encodedFullText = encodeURIComponent(fullText);

  const shareLinks = {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedTitle}`,
    twitter: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedFullText}`,
    whatsapp: `https://wa.me/?text=${encodedFullText}%20${encodedUrl}`,
    email: `mailto:?subject=${encodedTitle}&body=${encodedDescription}%0A%0A${url}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedFullText}`,
    pinterest: `https://pinterest.com/pin/create/button/?url=${encodedUrl}&description=${encodedFullText}${imageUrl ? `&media=${encodeURIComponent(imageUrl)}` : ''}`,
    reddit: `https://reddit.com/submit?url=${encodedUrl}&title=${encodedTitle}`,
    tumblr: `https://www.tumblr.com/widgets/share/tool?canonicalUrl=${encodedUrl}&title=${encodedTitle}&caption=${encodedDescription}`,
  };

  const handleNativeShare = async () => {
    const shareData = {
      title,
      text: fullText,
      url,
    };

    try {
      if (navigator.share && navigator.canShare(shareData)) {
        await navigator.share(shareData);
        setIsOpen(false);
        return;
      }
    } catch (error) {
      console.error("Native share failed:", error);
    }
    
    // Fallback to copy link
    handleCopyLink();
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast({
        title: "Link copied",
        description: "Link copied to clipboard",
        variant: "default"
      });
      setIsOpen(false);
    } catch (error) {
      toast({
        title: "Copy failed",
        description: "Unable to copy link to clipboard",
        variant: "destructive"
      });
    }
  };

  const handleSocialShare = (platform: string, shareUrl: string) => {
    window.open(shareUrl, '_blank', 'width=600,height=400,scrollbars=yes,resizable=yes');
    setIsOpen(false);
  };

  const socialPlatforms = [
    {
      name: "Facebook",
      icon: Facebook,
      url: shareLinks.facebook,
      color: "bg-[#1877F2] hover:bg-[#1877F2]/90 text-white"
    },
    {
      name: "Twitter",
      icon: X,
      url: shareLinks.twitter,
      color: "bg-black hover:bg-black/90 text-white"
    },
    {
      name: "WhatsApp",
      icon: MessageCircle,
      url: shareLinks.whatsapp,
      color: "bg-[#25D366] hover:bg-[#25D366]/90 text-white"
    },
    {
      name: "LinkedIn",
      icon: Share2,
      url: shareLinks.linkedin,
      color: "bg-[#0A66C2] hover:bg-[#0A66C2]/90 text-white"
    },
    {
      name: "Pinterest",
      icon: MapPin,
      url: shareLinks.pinterest,
      color: "bg-[#E60023] hover:bg-[#E60023]/90 text-white"
    },
    {
      name: "Telegram",
      icon: MessageCircle,
      url: shareLinks.telegram,
      color: "bg-[#0088CC] hover:bg-[#0088CC]/90 text-white"
    },
    {
      name: "Reddit",
      icon: Share2,
      url: shareLinks.reddit,
      color: "bg-[#FF4500] hover:bg-[#FF4500]/90 text-white"
    },
    {
      name: "Email",
      icon: Mail,
      url: shareLinks.email,
      color: "bg-[#6C757D] hover:bg-[#6C757D]/90 text-white"
    }
  ];

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            <Share2 className="w-4 h-4 mr-2" />
            Share
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share this content</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* Native Share & Copy Link */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              className="flex items-center justify-center gap-2"
              onClick={handleNativeShare}
            >
              <Share2 className="w-4 h-4" />
              Share
            </Button>
            <Button
              variant="outline"
              className="flex items-center justify-center gap-2"
              onClick={handleCopyLink}
            >
              <Copy className="w-4 h-4" />
              Copy Link
            </Button>
          </div>

          {/* Social Media Platforms */}
          <div className="grid grid-cols-2 gap-2">
            {socialPlatforms.map((platform) => {
              const Icon = platform.icon;
              return (
                <Button
                  key={platform.name}
                  className={`flex items-center justify-center gap-2 ${platform.color}`}
                  onClick={() => handleSocialShare(platform.name, platform.url)}
                >
                  <Icon className="w-4 h-4" />
                  {platform.name}
                </Button>
              );
            })}
          </div>

          {/* Preview */}
          {imageUrl && (
            <div className="border rounded-lg p-3 bg-gray-50">
              <div className="flex gap-3">
                <img 
                  src={imageUrl} 
                  alt="Preview" 
                  className="w-16 h-16 object-cover rounded"
                />
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-sm truncate">{title}</h4>
                  {description && (
                    <p className="text-xs text-gray-600 line-clamp-2 mt-1">{description}</p>
                  )}
                  {hashtags.length > 0 && (
                    <p className="text-xs text-[#F39C12] mt-1">{encodedHashtags}</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}