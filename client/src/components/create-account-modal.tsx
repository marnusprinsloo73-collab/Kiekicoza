import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { UserPlus, X, Gift } from "lucide-react";
import { useLocation } from "wouter";

interface CreateAccountModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onProceedWithoutAccount: () => void;
}

export function CreateAccountModal({ isOpen, onOpenChange, onProceedWithoutAccount }: CreateAccountModalProps) {
  const [, setLocation] = useLocation();

  const handleCreateAccount = () => {
    onOpenChange(false);
    setLocation('/auth?mode=signup');
  };

  const handleProceedWithoutAccount = () => {
    onOpenChange(false);
    onProceedWithoutAccount();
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
            <p className="text-[#6C757D]">
              Great choice! This photo is completely free to download.
            </p>
            
            <div className="bg-gradient-to-br from-[#F39C12]/10 to-[#F39C12]/20 rounded-lg p-4 border border-[#F39C12]/20">
              <p className="text-sm text-[#2C3E50] font-medium mb-2">
                💡 Create a free account to:
              </p>
              <ul className="text-sm text-[#6C757D] space-y-1">
                <li>• Keep track of your downloaded photos</li>
                <li>• Get notified of new photos from events</li>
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
              Create Free Account
            </Button>
            
            <Button
              variant="outline"
              onClick={handleProceedWithoutAccount}
              className="w-full border-gray-300 text-[#6C757D] hover:bg-gray-50"
            >
              <X className="w-4 h-4 mr-2" />
              Download Without Account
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