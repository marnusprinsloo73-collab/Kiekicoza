
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { useLocation } from 'wouter';
import { Camera, Star, MapPin, Phone, Banknote, FileText, CheckCircle, ArrowRight, ChevronRight, User, Edit } from 'lucide-react';

interface PhotographerProfilePromptProps {
  onStartOnboarding: () => void;
  onDismiss: () => void;
  isVisible: boolean;
  profile?: any;
}

export function PhotographerProfilePrompt({ 
  onStartOnboarding, 
  onDismiss, 
  isVisible,
  profile
}: PhotographerProfilePromptProps) {
  const [, setLocation] = useLocation();
  
  if (!isVisible) return null;

  const profileSteps = [
    {
      id: 'personal-info',
      icon: <User className="w-4 h-4" />,
      title: "Personal Information",
      description: "Add your name and basic details",
      isCompleted: !!(profile?.firstName && profile?.lastName),
      onboardingStep: 1
    },
    {
      id: 'profile-portfolio',
      icon: <Camera className="w-4 h-4" />,
      title: "Profile & Portfolio",
      description: "Add photos, bio, and showcase your work",
      isCompleted: !!(profile?.bio && profile?.profileImage),
      onboardingStep: 2
    },
    {
      id: 'location-specialties',
      icon: <MapPin className="w-4 h-4" />,
      title: "Location & Specialties",
      description: "Set your location and photography expertise",
      isCompleted: !!(profile?.location && profile?.specialties?.length > 0),
      onboardingStep: 3
    },
    {
      id: 'contact-details',
      icon: <Phone className="w-4 h-4" />,
      title: "Contact Details",
      description: "Phone number and WhatsApp for client inquiries",
      isCompleted: !!(profile?.phone_number),
      onboardingStep: 4
    },
    {
      id: 'banking-info',
      icon: <Banknote className="w-4 h-4" />,
      title: "Banking Information",
      description: "Bank details for secure payment processing",
      isCompleted: !!(profile?.bank_account_name && profile?.bank_account_number),
      onboardingStep: 5
    },
    {
      id: 'legal-compliance',
      icon: <FileText className="w-4 h-4" />,
      title: "Legal Compliance",
      description: "Terms acceptance and business information",
      isCompleted: !!(profile?.terms_accepted),
      onboardingStep: 5
    }
  ];

  const completedSteps = profileSteps.filter(step => step.isCompleted).length;
  const totalSteps = profileSteps.length;
  const completionPercentage = Math.round((completedSteps / totalSteps) * 100);

  const handleStepClick = (step: any) => {
    // Add a small delay to prevent conflicting navigation events
    setTimeout(() => {
      if (step.onboardingStep) {
        setLocation(`/photographer-onboarding?step=${step.onboardingStep}`);
      } else {
        setLocation("/photographer-onboarding");
      }
    }, 100);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl mx-auto border-2 border-[#F39C12] shadow-2xl max-h-[90vh] flex flex-col">
        <CardHeader className="text-center bg-gradient-to-r from-[#F39C12]/10 to-[#F39C12]/5 border-b flex-shrink-0">
          <div className="mx-auto w-16 h-16 bg-[#F39C12] rounded-full flex items-center justify-center mb-4">
            <Camera className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold text-[#2C3E50]">
            Complete Your Photographer Profile
          </CardTitle>
          <p className="text-[#6C757D] mt-2">
            Set up your professional profile to start attracting clients and earning revenue
          </p>
          
          {/* Progress Section */}
          <div className="mt-4 p-4 bg-white rounded-lg border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-[#2C3E50]">
                {completedSteps} of {totalSteps} steps completed
              </span>
              <span className="text-sm font-bold text-[#F39C12]">
                {completionPercentage}%
              </span>
            </div>
            <Progress value={completionPercentage} className="h-2" />
          </div>
        </CardHeader>
        
        <CardContent className="p-6 flex-1 overflow-hidden">
          <ScrollArea className="h-full max-h-[400px]">
            <div className="space-y-3 pr-4">
              {profileSteps.map((step, index) => (
                <div 
                  key={step.id} 
                  className={`mobile-profile-step flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all duration-200 hover:shadow-md ${
                    step.isCompleted 
                      ? 'bg-green-50 border-green-200 hover:bg-green-100' 
                      : 'bg-[#F8F9FA] border-gray-200 hover:bg-gray-50'
                  }`}
                  onClick={() => handleStepClick(step)}
                >
                  <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-white ${
                    step.isCompleted ? 'bg-green-500' : 'bg-[#F39C12]'
                  }`}>
                    {step.isCompleted ? <CheckCircle className="w-4 h-4" /> : step.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-semibold text-[#2C3E50] text-sm truncate">
                        {step.title}
                      </h4>
                      <Badge 
                        variant={step.isCompleted ? "default" : "outline"} 
                        className={`text-xs px-2 py-0 ${
                          step.isCompleted ? 'bg-green-100 text-green-800' : ''
                        }`}
                      >
                        {step.isCompleted ? 'Complete' : `Step ${index + 1}`}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#6C757D] leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                  <div className="flex-shrink-0 flex items-center">
                    <ChevronRight className="w-4 h-4 text-[#6C757D]" />
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
          
          <div className="bg-[#E8F5E8] border border-[#4CAF50] rounded-lg p-4 mt-6">
            <div className="flex items-start gap-3">
              <CheckCircle className="w-5 h-5 text-[#4CAF50] flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-[#2C3E50] text-sm">
                  Why Complete Your Profile?
                </h4>
                <ul className="text-xs text-[#6C757D] mt-2 space-y-1">
                  <li>• Attract more clients with professional showcase</li>
                  <li>• Enable secure payment processing for your work</li>
                  <li>• Access collaboration opportunities with other photographers</li>
                  <li>• Build trust with verified profile and contact information</li>
                </ul>
              </div>
            </div>
          </div>
        </CardContent>
        
        <div className="p-6 border-t bg-[#F8F9FA] flex-shrink-0">
          <div className="flex flex-col sm:flex-row gap-3">
            <Button 
              variant="outline" 
              onClick={onDismiss}
              className="flex-1 sm:flex-none px-6"
            >
              Skip for Now
            </Button>
            
            <Button 
              onClick={onStartOnboarding}
              className="flex-1 bg-[#F39C12] hover:bg-[#F39C12]/90 px-8"
            >
              <Edit className="w-4 h-4 mr-2" />
              Complete Profile Setup
            </Button>
          </div>
          
          <p className="text-xs text-[#6C757D] text-center mt-3">
            Click any step above to jump directly to that section
          </p>
        </div>
      </Card>
    </div>
  );
}

export default PhotographerProfilePrompt;