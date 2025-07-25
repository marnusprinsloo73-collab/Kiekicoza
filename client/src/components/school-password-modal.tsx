import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface SchoolPasswordModalProps {
  eventName: string;
  schoolAffiliation: string;
  isOpen: boolean;
  onPasswordVerified: () => void;
  onCancel: () => void;
  eventId: number;
}

export function SchoolPasswordModal({ 
  eventName, 
  schoolAffiliation, 
  isOpen, 
  onPasswordVerified, 
  onCancel,
  eventId 
}: SchoolPasswordModalProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifying(true);

    try {
      const response = await fetch(`/api/events/${eventId}/verify-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password }),
        credentials: 'include'
      });

      if (response.ok) {
        toast({
          title: "Access Granted",
          description: "Welcome to the school event!",
          variant: "success"
        });
        // Store verification in session storage for this event
        sessionStorage.setItem(`school_event_${eventId}_verified`, 'true');
        onPasswordVerified();
      } else {
        toast({
          title: "Access Denied", 
          description: "Incorrect password. Please try again.",
          variant: "destructive"
        });
        setPassword("");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to verify password. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const getSchoolDisplayName = (affiliation: string) => {
    switch (affiliation) {
      case 'oranje_meisie':
        return 'Oranje Meisie Skool';
      default:
        return 'School';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => !isVerifying && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-[#F39C12]" />
            Protected School Event
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="text-center space-y-2">
            <h3 className="font-semibold text-[#2C3E50]">{eventName}</h3>
            <p className="text-sm text-[#6C757D]">
              This event is affiliated with <strong>{getSchoolDisplayName(schoolAffiliation)}</strong> and requires a password to access.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="password">Access Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter school event password"
                  className="pr-10"
                  required
                  disabled={isVerifying}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isVerifying}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={onCancel}
                disabled={isVerifying}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1 bg-[#F39C12] hover:bg-[#F39C12]/90"
                disabled={isVerifying || !password.trim()}
              >
                {isVerifying ? "Verifying..." : "Access Event"}
              </Button>
            </div>
          </form>

          <div className="text-xs text-center text-[#6C757D] mt-4">
            <p>🔒 This protection helps ensure only authorized personnel can access school-related content.</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}