import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { X, ArrowRight, Camera, Users, User, Settings } from 'lucide-react';

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  targetElement: string;
  icon: React.ReactNode;
  position: 'top' | 'bottom' | 'left' | 'right';
  offset?: { x: number; y: number };
}

interface OnboardingTourProps {
  userRole: 'photographer' | 'customer';
  onComplete: () => void;
  isVisible: boolean;
}

const photographerSteps: OnboardingStep[] = [
  {
    id: 'profile-tab',
    title: 'Complete Your Profile',
    description: 'Set up your photographer profile with photos, bio, and contact details to attract clients.',
    targetElement: '[data-tab="profile"]',
    icon: <User className="w-5 h-5" />,
    position: 'bottom',
    offset: { x: 0, y: 10 }
  },
  {
    id: 'create-event',
    title: 'Create Your First Event',
    description: 'Upload photos from your events and start selling to clients.',
    targetElement: '[href="/events/create"]',
    icon: <Camera className="w-5 h-5" />,
    position: 'bottom',
    offset: { x: 0, y: 10 }
  },
  {
    id: 'collaboration-tab',
    title: 'Collaborate with Others',
    description: 'Partner with other photographers and share revenue from joint events.',
    targetElement: '[data-tab="collaboration"]',
    icon: <Users className="w-5 h-5" />,
    position: 'bottom',
    offset: { x: 0, y: 10 }
  }
];

const customerSteps: OnboardingStep[] = [
  {
    id: 'browse-events',
    title: 'Browse Events',
    description: 'Find photos from events you attended and purchase your favorites.',
    targetElement: '[href="/events"]',
    icon: <Camera className="w-5 h-5" />,
    position: 'bottom',
    offset: { x: 0, y: 10 }
  },
  {
    id: 'my-events',
    title: 'Your Events',
    description: 'View events you\'ve purchased from and manage your photo collection.',
    targetElement: '[data-tab="own"]',
    icon: <Settings className="w-5 h-5" />,
    position: 'bottom',
    offset: { x: 0, y: 10 }
  }
];

export function OnboardingTour({ userRole, onComplete, isVisible }: OnboardingTourProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const [isElementVisible, setIsElementVisible] = useState(false);

  const steps = userRole === 'photographer' ? photographerSteps : customerSteps;

  useEffect(() => {
    if (!isVisible || currentStep >= steps.length) return;

    const updateTooltipPosition = () => {
      const targetElement = document.querySelector(steps[currentStep].targetElement);
      if (targetElement) {
        const rect = targetElement.getBoundingClientRect();
        const step = steps[currentStep];
        
        let x = rect.left + rect.width / 2;
        let y = rect.top;
        
        // Adjust position based on step configuration
        switch (step.position) {
          case 'top':
            y = rect.top - 20;
            break;
          case 'bottom':
            y = rect.bottom + 20;
            break;
          case 'left':
            x = rect.left - 20;
            y = rect.top + rect.height / 2;
            break;
          case 'right':
            x = rect.right + 20;
            y = rect.top + rect.height / 2;
            break;
        }
        
        if (step.offset) {
          x += step.offset.x;
          y += step.offset.y;
        }
        
        setTooltipPosition({ x, y });
        setIsElementVisible(true);
      } else {
        setIsElementVisible(false);
      }
    };

    // Initial position
    updateTooltipPosition();
    
    // Update position on scroll/resize
    window.addEventListener('scroll', updateTooltipPosition);
    window.addEventListener('resize', updateTooltipPosition);
    
    // Retry finding element after a delay
    const retryTimer = setTimeout(updateTooltipPosition, 1000);
    
    return () => {
      window.removeEventListener('scroll', updateTooltipPosition);
      window.removeEventListener('resize', updateTooltipPosition);
      clearTimeout(retryTimer);
    };
  }, [currentStep, isVisible, steps]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      onComplete();
    }
  };

  const handleSkip = () => {
    onComplete();
  };

  if (!isVisible || currentStep >= steps.length || !isElementVisible) {
    return null;
  }

  const currentStepData = steps[currentStep];

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/20 z-40 pointer-events-none" />
      
      {/* Curved Arrow */}
      <div
        className="fixed z-50 pointer-events-none"
        style={{
          left: tooltipPosition.x - 40,
          top: tooltipPosition.y - 60,
        }}
      >
        <svg
          width="80"
          height="80"
          viewBox="0 0 80 80"
          className="text-[#F39C12]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M20 20 Q40 10 60 30 Q65 35 60 40"
            stroke="currentColor"
            strokeWidth="3"
            fill="none"
            markerEnd="url(#arrowhead)"
          />
          <defs>
            <marker
              id="arrowhead"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon
                points="0 0, 10 3.5, 0 7"
                fill="currentColor"
              />
            </marker>
          </defs>
        </svg>
      </div>
      
      {/* Tooltip */}
      <Card
        className="fixed z-50 max-w-sm border-2 border-[#F39C12] shadow-lg"
        style={{
          left: Math.max(16, Math.min(tooltipPosition.x - 150, window.innerWidth - 320)),
          top: Math.max(16, tooltipPosition.y - 100),
        }}
      >
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-8 h-8 bg-[#F39C12] rounded-full flex items-center justify-center text-white">
              {currentStepData.icon}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-[#2C3E50] text-sm">
                {currentStepData.title}
              </h3>
              <p className="text-xs text-[#6C757D] mt-1 leading-relaxed">
                {currentStepData.description}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSkip}
              className="flex-shrink-0 w-6 h-6 p-0 hover:bg-gray-100"
            >
              <X className="w-3 h-3" />
            </Button>
          </div>
          
          <div className="flex items-center justify-between mt-4 pt-3 border-t">
            <div className="flex items-center gap-1">
              {steps.map((_, index) => (
                <div
                  key={index}
                  className={`w-1.5 h-1.5 rounded-full ${
                    index === currentStep ? 'bg-[#F39C12]' : 'bg-gray-300'
                  }`}
                />
              ))}
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSkip}
                className="text-xs px-3 py-1"
              >
                Skip Tour
              </Button>
              <Button
                size="sm"
                onClick={handleNext}
                className="bg-[#F39C12] hover:bg-[#F39C12]/90 text-xs px-3 py-1"
              >
                {currentStep === steps.length - 1 ? 'Finish' : 'Next'}
                <ArrowRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

export default OnboardingTour;