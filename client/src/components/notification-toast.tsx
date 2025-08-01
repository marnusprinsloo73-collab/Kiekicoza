import { useState, useEffect } from "react";
import { X, Bell } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/use-auth-fixed";
import { useQuery } from "@tanstack/react-query";

interface Notification {
  id: number;
  type: string;
  title: string;
  message: string;
  eventId?: number;
  isRead: boolean;
  createdAt: string;
}

export function NotificationToast() {
  const { isAuthenticated } = useAuth();
  const [lastNotificationId, setLastNotificationId] = useState<number | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [currentNotification, setCurrentNotification] = useState<Notification | null>(null);

  const { data: notifications = [] } = useQuery<Notification[]>({
    queryKey: ["/api/notifications"],
    enabled: isAuthenticated,
    staleTime: 30000, // Cache for 30 seconds
    refetchOnWindowFocus: false, // Prevent excessive refetching
  });

  useEffect(() => {
    if (!isAuthenticated || notifications.length === 0) return;

    // Find the most recent unread notification
    const unreadNotifications = notifications.filter(n => !n.isRead);
    const latestNotification = unreadNotifications[0];

    if (latestNotification && latestNotification.id !== lastNotificationId) {
      setCurrentNotification(latestNotification);
      setShowToast(true);
      setLastNotificationId(latestNotification.id);
    }
  }, [notifications, lastNotificationId, isAuthenticated]);

  useEffect(() => {
    if (!showToast) return;

    // Auto-hide after 5 seconds
    const timer = setTimeout(() => {
      setShowToast(false);
    }, 5000);

    return () => clearTimeout(timer);
  }, [showToast]);

  const handleClose = () => {
    setShowToast(false);
  };

  // Early return after all hooks are called
  if (!isAuthenticated || !currentNotification) {
    return null;
  }

  return (
    <AnimatePresence>
      {showToast && (
        <motion.div
          initial={{ opacity: 0, y: -100, scale: 0.3 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -100, scale: 0.3 }}
          transition={{ 
            type: "spring", 
            stiffness: 500, 
            damping: 30,
            duration: 0.3 
          }}
          className="fixed top-4 right-4 z-50 max-w-sm w-full"
        >
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-4">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                  <Bell className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                </div>
              </div>
              
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                  {currentNotification.title}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  {currentNotification.message}
                </p>
              </div>
              
              <button
                onClick={handleClose}
                className="flex-shrink-0 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            {/* Progress bar for auto-hide */}
            <motion.div
              initial={{ width: "100%" }}
              animate={{ width: "0%" }}
              transition={{ duration: 5, ease: "linear" }}
              className="h-1 bg-blue-500 rounded-full mt-3"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}