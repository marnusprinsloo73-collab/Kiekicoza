import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Camera, Star, MapPin, Phone, Banknote, FileText, CheckCircle, ArrowRight } from 'lucide-react';

interface PhotographerProfilePromptProps {
  onStartOnboarding: () => void;
  onDismiss: () => void;
  isVisible: boolean;
}

export function PhotographerProfilePrompt({ 
  onStartOnboarding, 
  onDismiss, 
  isVisible 
}: PhotographerProfilePromptProps) {
  if (!isVisible) return null;

  const profileSteps = [
    {
      icon: <Camera className="w-4 h-4" />,
      title: "Profile & Portfolio",
      description: "Add photos, bio, and showcase your work"
    },
    {
      icon: <MapPin className="w-4 h-4" />,
      title: "Location & Specialties",
      description: "Set your location and photography expertise"
    },
    {
      icon: <Phone className="w-4 h-4" />,
      title: "Contact Details",
      description: "Phone number and WhatsApp for client inquiries"
    },
    {
      icon: <Banknote className="w-4 h-4" />,
      title: "Banking Information",
      description: "Bank details for secure payment processing"
    },
    {
      icon: <FileText className="w-4 h-4" />,
      title: "Legal Compliance",
      description: "Terms acceptance and business information"
    }
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl mx-auto border-2 border-[#F39C12] shadow-2xl">
        <CardHeader className="text-center bg-gradient-to-r from-[#F39C12]/10 to-[#F39C12]/5 border-b">
          <div className="mx-auto w-16 h-16 bg-[#F39C12] rounded-full flex items-center justify-center mb-4">
            <Camera className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold text-[#2C3E50]">
            Complete Your Photographer Profile
          </CardTitle>
          <p className="text-[#6C757D] mt-2">
            Set up your professional profile to start attracting clients and earning revenue
          </p>
        </CardHeader>
        
        <CardContent className="p-6">
          <div className="space-y-4 mb-6">
            {profileSteps.map((step, index) => (
              <div key={index} className="flex items-start gap-3 p-3 rounded-lg bg-[#F8F9FA] border border-gray-200">
                <div className="flex-shrink-0 w-8 h-8 bg-[#F39C12] rounded-full flex items-center justify-center text-white">
                  {step.icon}
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-[#2C3E50] text-sm">
                    {step.title}
                  </h4>
                  <p className="text-xs text-[#6C757D] mt-1">
                    {step.description}
                  </p>
                </div>
                <div className="flex-shrink-0">
                  <Badge variant="outline" className="text-xs">
                    Step {index + 1}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
          
          <div className="bg-[#E8F5E8] border border-[#4CAF50] rounded-lg p-4 mb-6">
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
          
          <div className="flex items-center justify-between">
            <Button 
              variant="outline" 
              onClick={onDismiss}
              className="px-6"
            >
              Skip for Now
            </Button>
            
            <Button 
              onClick={onStartOnboarding}
              className="bg-[#F39C12] hover:bg-[#F39C12]/90 px-8"
            >
              Complete Profile Setup
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
          
          <p className="text-xs text-[#6C757D] text-center mt-4">
            You can always complete this later from your dashboard Profile tab
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default PhotographerProfilePrompt;