import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Bell, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface ExitIntentPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSubscribe: () => void;
  eventName: string;
  isSubscribed: boolean;
}

export function ExitIntentPopup({ 
  isOpen, 
  onClose, 
  onSubscribe, 
  eventName,
  isSubscribed 
}: ExitIntentPopupProps) {
  
  // Don't show if already subscribed
  if (isSubscribed) {
    return null;
  }
  
  return (
    <AnimatePresence>
      {isOpen && (
        <Dialog open={isOpen} onOpenChange={onClose}>
          <DialogContent className="max-w-md p-0 overflow-hidden border-2 border-orange-500">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="relative"
            >
              {/* Close button */}
              <button
                onClick={onClose}
                className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-100 transition-colors z-10"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
              
              {/* Header with orange gradient */}
              <div className="bg-gradient-to-r from-orange-500 to-orange-600 p-8 text-white text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.1, type: "spring", stiffness: 200 }}
                >
                  <Bell className="h-16 w-16 mx-auto mb-4" />
                </motion.div>
                <h2 className="text-2xl font-bold mb-2">Wait! Don't miss out!</h2>
                <p className="text-orange-50">
                  Get notified when new photos are added to this event
                </p>
              </div>
              
              {/* Content */}
              <div className="p-8 text-center">
                <h3 className="text-lg font-semibold mb-3">
                  Stay updated with "{eventName}"
                </h3>
                <p className="text-gray-600 mb-6">
                  We'll send you an email notification as soon as new photos are uploaded. 
                  Be the first to see and purchase your favorite moments!
                </p>
                
                {/* Features list */}
                <div className="text-left mb-6 space-y-2">
                  <div className="flex items-center gap-2 text-sm text-gray-700">
                    <div className="h-2 w-2 bg-orange-500 rounded-full" />
                    <span>Instant email notifications</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-700">
                    <div className="h-2 w-2 bg-orange-500 rounded-full" />
                    <span>Be first to see new photos</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-700">
                    <div className="h-2 w-2 bg-orange-500 rounded-full" />
                    <span>Unsubscribe anytime</span>
                  </div>
                </div>
                
                {/* Action buttons */}
                <div className="flex gap-3">
                  <Button
                    onClick={onSubscribe}
                    className="flex-1 bg-orange-500 hover:bg-orange-600 text-white"
                  >
                    <Bell className="h-4 w-4 mr-2" />
                    Yes, Notify Me!
                  </Button>
                  <Button
                    onClick={onClose}
                    variant="outline"
                    className="flex-1"
                  >
                    No Thanks
                  </Button>
                </div>
              </div>
            </motion.div>
          </DialogContent>
        </Dialog>
      )}
    </AnimatePresence>
  );
}