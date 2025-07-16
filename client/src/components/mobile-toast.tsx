import { useEffect, useState } from "react";
import { X, CheckCircle, AlertCircle, AlertTriangle, Info } from "lucide-react";

interface MobileToastProps {
  id: string;
  title: string;
  description?: string;
  variant?: "success" | "error" | "warning" | "info";
  duration?: number;
  onClose: (id: string) => void;
}

export function MobileToast({ 
  id, 
  title, 
  description, 
  variant = "info", 
  duration = 4000, 
  onClose 
}: MobileToastProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Show toast with animation
    const showTimer = setTimeout(() => setIsVisible(true), 100);
    
    // Auto-hide after duration
    const hideTimer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => onClose(id), 300); // Wait for animation to complete
    }, duration);

    return () => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, [id, duration, onClose]);

  const icons = {
    success: <CheckCircle className="w-5 h-5 text-green-500" />,
    error: <AlertCircle className="w-5 h-5 text-red-500" />,
    warning: <AlertTriangle className="w-5 h-5 text-yellow-500" />,
    info: <Info className="w-5 h-5 text-blue-500" />
  };

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(() => onClose(id), 300);
  };

  return (
    <div
      className={`mobile-toast-item ${variant} ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
      } transition-all duration-300 ease-out`}
    >
      {icons[variant]}
      <div className="mobile-toast-content">
        <div className="mobile-toast-title">{title}</div>
        {description && (
          <div className="mobile-toast-description">{description}</div>
        )}
      </div>
      <button onClick={handleClose} className="mobile-toast-close">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

interface MobileToastContainerProps {
  toasts: Array<{
    id: string;
    title: string;
    description?: string;
    variant?: "success" | "error" | "warning" | "info";
    duration?: number;
  }>;
  onRemove: (id: string) => void;
}

export function MobileToastContainer({ toasts, onRemove }: MobileToastContainerProps) {
  return (
    <div className="mobile-toast-container">
      {toasts.map((toast) => (
        <MobileToast
          key={toast.id}
          {...toast}
          onClose={onRemove}
        />
      ))}
    </div>
  );
}

// Hook for managing mobile toasts
export function useMobileToast() {
  const [toasts, setToasts] = useState<Array<{
    id: string;
    title: string;
    description?: string;
    variant?: "success" | "error" | "warning" | "info";
    duration?: number;
  }>>([]);

  const addToast = (toast: Omit<typeof toasts[0], 'id'>) => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { ...toast, id }]);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
  };

  return {
    toasts,
    addToast,
    removeToast,
    success: (title: string, description?: string) => 
      addToast({ title, description, variant: "success" }),
    error: (title: string, description?: string) => 
      addToast({ title, description, variant: "error" }),
    warning: (title: string, description?: string) => 
      addToast({ title, description, variant: "warning" }),
    info: (title: string, description?: string) => 
      addToast({ title, description, variant: "info" })
  };
}