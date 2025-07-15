import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { X, ArrowRight, Camera, Users, User, Settings } from 'lucide-react';

// Add chalk-style CSS animations
const chalkStyles = `
  .chalk-arrow {
    animation: chalk-float 3s ease-in-out infinite;
    transform-origin: center;
  }
  
  @keyframes chalk-float {
    0%, 100% { transform: translateY(0px) rotate(0deg); }
    25% { transform: translateY(-3px) rotate(1deg); }
    50% { transform: translateY(0px) rotate(0deg); }
    75% { transform: translateY(-2px) rotate(-1deg); }
  }
  
  .chalk-line-animation {
    animation: chalk-draw 2s ease-out forwards;
  }
  
  @keyframes chalk-draw {
    0% { stroke-dashoffset: 300; opacity: 0; }
    20% { opacity: 0.8; }
    100% { stroke-dashoffset: 0; opacity: 0.85; }
  }
  
  .chalk-dust {
    animation: chalk-dust-float 2s ease-in-out infinite;
  }
  
  @keyframes chalk-dust-float {
    0%, 100% { transform: translateY(0px) scale(1); opacity: 0.3; }
    50% { transform: translateY(-5px) scale(1.2); opacity: 0.7; }
  }
  
  .chalk-tooltip {
    animation: tooltip-appear 0.5s ease-out forwards;
  }
  
  @keyframes tooltip-appear {
    0% { transform: scale(0.8) translateY(10px); opacity: 0; }
    100% { transform: scale(1) translateY(0); opacity: 1; }
  }
  
  @keyframes icon-pulse {
    0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(243, 156, 18, 0.7); }
    50% { transform: scale(1.05); box-shadow: 0 0 0 10px rgba(243, 156, 18, 0); }
  }
`;

// Inject styles into head
if (typeof document !== 'undefined') {
  const styleElement = document.createElement('style');
  styleElement.textContent = chalkStyles;
  document.head.appendChild(styleElement);
}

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
      
      {/* Chalk-style Curved Arrow */}
      <div
        className="fixed z-50 pointer-events-none chalk-arrow"
        style={{
          left: tooltipPosition.x - 80,
          top: tooltipPosition.y - 100,
        }}
      >
        <svg
          width="160"
          height="120"
          viewBox="0 0 160 120"
          className="text-[#F39C12] drop-shadow-lg"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Chalk texture filter */}
            <filter id="chalk-texture">
              <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="4" result="noise"/>
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="2"/>
              <feGaussianBlur stdDeviation="0.5"/>
            </filter>
            
            {/* Chalk-style arrowhead */}
            <marker
              id="chalk-arrowhead"
              markerWidth="16"
              markerHeight="12"
              refX="14"
              refY="6"
              orient="auto"
            >
              <path
                d="M2 2 L14 6 L2 10 L6 6 Z"
                fill="currentColor"
                filter="url(#chalk-texture)"
                opacity="0.9"
              />
            </marker>
          </defs>
          
          {/* Main chalk curved path with hand-drawn wobble */}
          <path
            d="M40 35 Q45 34 50 33 Q55 32 60 28 Q65 24 70 22 Q75 20 80 22 Q85 24 90 28 Q95 32 100 38 Q105 44 110 50 Q115 56 118 62 Q120 65 118 68 Q116 70 112 68"
            stroke="currentColor"
            strokeWidth="6"
            fill="none"
            markerEnd="url(#chalk-arrowhead)"
            filter="url(#chalk-texture)"
            strokeDasharray="300"
            strokeDashoffset="300"
            className="chalk-line-animation"
            opacity="0.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          
          {/* Secondary wobbly line for texture */}
          <path
            d="M42 37 Q47 36 52 35 Q57 34 62 30 Q67 26 72 24 Q77 22 82 24 Q87 26 92 30 Q97 34 102 40 Q107 46 112 52 Q117 58 120 64"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
            filter="url(#chalk-texture)"
            strokeDasharray="280"
            strokeDashoffset="280"
            className="chalk-line-animation"
            opacity="0.4"
            strokeLinecap="round"
            style={{animationDelay: '0.2s'}}
          />
          
          {/* Chalk dust particles */}
          <circle cx="60" cy="30" r="1.5" fill="currentColor" opacity="0.3" className="chalk-dust" />
          <circle cx="80" cy="25" r="1" fill="currentColor" opacity="0.4" className="chalk-dust" style={{animationDelay: '0.5s'}} />
          <circle cx="100" cy="40" r="1.2" fill="currentColor" opacity="0.2" className="chalk-dust" style={{animationDelay: '1s'}} />
          <circle cx="115" cy="55" r="0.8" fill="currentColor" opacity="0.5" className="chalk-dust" style={{animationDelay: '1.5s'}} />
        </svg>
      </div>
      
      {/* Tooltip */}
      <Card
        className="fixed z-50 max-w-sm border-2 border-[#F39C12] shadow-lg chalk-tooltip"
        style={{
          left: Math.max(16, Math.min(tooltipPosition.x - 150, window.innerWidth - 320)),
          top: Math.max(16, tooltipPosition.y - 100),
          animation: 'tooltip-appear 0.5s ease-out forwards'
        }}
      >
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-8 h-8 bg-[#F39C12] rounded-full flex items-center justify-center text-white shadow-lg" style={{animation: 'icon-pulse 2s ease-in-out infinite'}}>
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