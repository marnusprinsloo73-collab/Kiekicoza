import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  CheckCircle, 
  XCircle, 
  User, 
  FileText, 
  Camera, 
  MapPin, 
  Phone, 
  CreditCard,
  Shield,
  Star,
  AlertCircle,
  ChevronRight,
  Edit
} from "lucide-react";

interface ProfileCompletionStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  isCompleted: boolean;
  isRequired: boolean;
  onboardingStep?: number;
}

interface ProfileCompletionDialogProps {
  profile: any;
  completionPercentage: number;
  trigger: React.ReactNode;
}

export function ProfileCompletionDialog({ 
  profile, 
  completionPercentage, 
  trigger 
}: ProfileCompletionDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [, setLocation] = useLocation();

  const steps: ProfileCompletionStep[] = [
    {
      id: 'personal-info',
      title: 'Personal Information',
      description: 'Complete your name and basic details',
      icon: <User className="w-5 h-5" />,
      isCompleted: !!(profile?.firstName && profile?.lastName),
      isRequired: true,
      onboardingStep: 1
    },
    {
      id: 'bio-specialties',
      title: 'Bio & Specialties',
      description: 'Add your bio and photography specialties',
      icon: <FileText className="w-5 h-5" />,
      isCompleted: !!(profile?.bio && profile?.specialties?.length > 0),
      isRequired: true,
      onboardingStep: 2
    },
    {
      id: 'profile-images',
      title: 'Profile & Cover Images',
      description: 'Upload your profile photo and cover image',
      icon: <Camera className="w-5 h-5" />,
      isCompleted: !!(profile?.profileImage),
      isRequired: true,
      onboardingStep: 3
    },
    {
      id: 'location-contact',
      title: 'Location & Contact',
      description: 'Set your location and contact details',
      icon: <MapPin className="w-5 h-5" />,
      isCompleted: !!(profile?.location && profile?.phone_number),
      isRequired: true,
      onboardingStep: 4
    },
    {
      id: 'banking-info',
      title: 'Banking Information',
      description: 'Add your banking details for payments',
      icon: <CreditCard className="w-5 h-5" />,
      isCompleted: !!(profile?.bank_account_name && profile?.bank_account_number),
      isRequired: true,
      onboardingStep: 5
    },
    {
      id: 'terms-acceptance',
      title: 'Terms & Conditions',
      description: 'Accept our terms and conditions',
      icon: <Shield className="w-5 h-5" />,
      isCompleted: !!(profile?.terms_accepted),
      isRequired: true,
      onboardingStep: 5
    },
    {
      id: 'business-details',
      title: 'Business Details',
      description: 'Add business information and certifications',
      icon: <Star className="w-5 h-5" />,
      isCompleted: !!(profile?.business_name || profile?.certifications?.length > 0),
      isRequired: false,
      onboardingStep: 2
    },
    {
      id: 'social-media',
      title: 'Social Media & Website',
      description: 'Connect your social media and website',
      icon: <Camera className="w-5 h-5" />,
      isCompleted: !!(profile?.website || profile?.instagram_handle || profile?.facebook_handle),
      isRequired: false,
      onboardingStep: 3
    }
  ];

  const completedSteps = steps.filter(step => step.isCompleted).length;
  const totalSteps = steps.length;
  const requiredSteps = steps.filter(step => step.isRequired);
  const completedRequiredSteps = requiredSteps.filter(step => step.isCompleted).length;

  const handleStepClick = (step: ProfileCompletionStep) => {
    setIsOpen(false);
    
    // Add a small delay to prevent conflicting navigation events
    setTimeout(() => {
      // Navigate to specific onboarding step based on the step type
      switch (step.id) {
        case 'personal-info':
          setLocation("/photographer-onboarding?step=1");
          break;
        case 'bio-specialties':
          setLocation("/photographer-onboarding?step=2");
          break;
        case 'profile-images':
          setLocation("/photographer-onboarding?step=3");
          break;
        case 'location-contact':
          setLocation("/photographer-onboarding?step=4");
          break;
        case 'banking-info':
          setLocation("/photographer-onboarding?step=5");
          break;
        case 'terms-acceptance':
          setLocation("/photographer-onboarding?step=5");
          break;
        case 'business-details':
          setLocation("/photographer-onboarding?step=2");
          break;
        case 'social-media':
          setLocation("/photographer-onboarding?step=3");
          break;
        default:
          setLocation("/photographer-onboarding");
      }
    }, 100);
  };

  const getStepStatus = (step: ProfileCompletionStep) => {
    if (step.isCompleted) {
      return { color: "text-green-600", bg: "bg-green-50", icon: <CheckCircle className="w-4 h-4 text-green-600" /> };
    } else if (step.isRequired) {
      return { color: "text-red-600", bg: "bg-red-50", icon: <XCircle className="w-4 h-4 text-red-600" /> };
    } else {
      return { color: "text-yellow-600", bg: "bg-yellow-50", icon: <AlertCircle className="w-4 h-4 text-yellow-600" /> };
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] mobile-profile-completion-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="w-5 h-5 text-[#F39C12]" />
            Profile Completion Steps
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Overall Progress */}
          <div className="mobile-completion-progress">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-semibold text-[#2C3E50]">Overall Progress</h3>
                <p className="text-sm text-[#6C757D]">
                  {completedSteps} of {totalSteps} steps completed
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-[#F39C12]">{completionPercentage}%</div>
                <div className="text-xs text-[#6C757D]">Complete</div>
              </div>
            </div>
            <Progress value={completionPercentage} className="h-2" />
          </div>

          {/* Required Steps Summary */}
          <div className="mobile-required-steps-summary">
            <h4 className="font-medium text-[#2C3E50] mb-2">Required Steps</h4>
            <div className="flex items-center gap-2">
              <Badge variant={completedRequiredSteps === requiredSteps.length ? "default" : "destructive"}>
                {completedRequiredSteps}/{requiredSteps.length} Required
              </Badge>
              {completedRequiredSteps === requiredSteps.length && (
                <Badge variant="default" className="bg-green-100 text-green-800">
                  All Required Steps Complete
                </Badge>
              )}
            </div>
          </div>

          {/* Steps List */}
          <ScrollArea className="mobile-steps-scroll-area h-80">
            <div className="space-y-3 pr-4">
              {steps.map((step) => {
                const status = getStepStatus(step);
                return (
                  <div
                    key={step.id}
                    className={`mobile-completion-step ${status.bg} border rounded-lg p-4 cursor-pointer hover:shadow-md transition-all duration-200`}
                    onClick={() => handleStepClick(step)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3 flex-1">
                        <div className="flex-shrink-0 mt-1">
                          {step.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-medium text-[#2C3E50] truncate">
                              {step.title}
                            </h4>
                            {step.isRequired && (
                              <Badge variant="outline" className="text-xs px-2 py-0">
                                Required
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-[#6C757D] leading-relaxed">
                            {step.description}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {status.icon}
                        <ChevronRight className="w-4 h-4 text-[#6C757D]" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>

          {/* Action Buttons */}
          <div className="mobile-completion-actions flex flex-col sm:flex-row gap-3 pt-4 border-t">
            <Button
              onClick={() => {
                setIsOpen(false);
                // Find the first incomplete required step and navigate to it
                const incompleteRequiredStep = steps.find(step => step.isRequired && !step.isCompleted);
                if (incompleteRequiredStep) {
                  handleStepClick(incompleteRequiredStep);
                } else {
                  setLocation("/photographer-onboarding");
                }
              }}
              className="flex-1 bg-[#F39C12] hover:bg-[#F39C12]/90"
            >
              <Edit className="w-4 h-4 mr-2" />
              {profile ? 'Continue Profile Setup' : 'Start Profile Setup'}
            </Button>
            <Button
              variant="outline"
              onClick={() => setIsOpen(false)}
              className="flex-1"
            >
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}