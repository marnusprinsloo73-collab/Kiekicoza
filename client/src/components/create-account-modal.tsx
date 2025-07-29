import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { UserPlus, X, Gift } from "lucide-react";
import { useLocation } from "wouter";

interface CreateAccountModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onProceedWithoutAccount?: () => void;
}

export function CreateAccountModal({ isOpen, onOpenChange, onProceedWithoutAccount }: CreateAccountModalProps) {
  const [, setLocation] = useLocation();

  const handleCreateAccount = () => {
    onOpenChange(false);
    // Store current page URL for redirect after signup
    localStorage.setItem('kieki_signup_redirect', window.location.href);
    setLocation('/auth?mode=signup&redirect=true');
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-center justify-center">
            <Gift className="w-5 h-5 text-[#F39C12]" />
            Free Photo Download
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="text-center space-y-3">
            <p className="text-[#2C3E50] font-medium">
              Account Required for Free Downloads
            </p>
            <p className="text-[#6C757D] text-sm">
              To download this free photo, please create a quick account. Your download will start automatically after registration.
            </p>
            
            <div className="bg-gradient-to-br from-[#F39C12]/10 to-[#F39C12]/20 rounded-lg p-4 border border-[#F39C12]/20">
              <p className="text-sm text-[#2C3E50] font-medium mb-2">
                Benefits of your free account:
              </p>
              <ul className="text-sm text-[#6C757D] space-y-1">
                <li>• Download free photos instantly</li>
                <li>• Track your downloaded photos</li>
                <li>• Get notified of new event photos</li>
                <li>• Access your purchase history</li>
                <li>• Save your favorite photographers</li>
              </ul>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <Button
              onClick={handleCreateAccount}
              className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90"
            >
              <UserPlus className="w-4 h-4 mr-2" />
              Create Account & Download
            </Button>
            
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="w-full border-gray-300 text-[#6C757D] hover:bg-gray-50"
            >
              <X className="w-4 h-4 mr-2" />
              Cancel
            </Button>
          </div>
          
          <p className="text-xs text-center text-[#6C757D]">
            No spam, ever. Unsubscribe anytime.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}