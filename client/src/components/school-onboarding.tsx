import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, School, Upload, Camera, Settings, Users } from "lucide-react";

interface SchoolOnboardingProps {
  onComplete?: () => void;
}

export function SchoolOnboarding({ onComplete }: SchoolOnboardingProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState(1);
  
  const [profileData, setProfileData] = useState({
    schoolName: "",
    description: "",
    phoneNumber: "",
    address: "",
    website: "",
    establishedYear: "",
    studentCount: ""
  });

  const [pageCustomization, setPageCustomization] = useState({
    heroTitle: "",
    heroSubtitle: "",
    aboutContent: "",
    primaryColor: "#f97316",
    secondaryColor: "#1e3a8a"
  });

  // Get existing school profile
  const { data: existingProfile } = useQuery({
    queryKey: ['/api/schools/my-profile'],
    queryFn: async () => {
      const response = await fetch('/api/schools/my-profile');
      if (response.ok) {
        const data = await response.json();
        setProfileData({
          schoolName: data.schoolName || "",
          description: data.description || "",
          phoneNumber: data.phoneNumber || "",
          address: data.address || "",
          website: data.website || "",
          establishedYear: data.establishedYear?.toString() || "",
          studentCount: data.studentCount?.toString() || ""
        });
        return data;
      }
      return null;
    }
  });

  // Calculate completion percentage
  const calculateCompletion = () => {
    const requiredFields = ['schoolName', 'description', 'phoneNumber', 'address'];
    const optionalFields = ['website', 'establishedYear', 'studentCount'];
    
    const requiredCompleted = requiredFields.filter(field => 
      profileData[field as keyof typeof profileData]?.trim()
    ).length;
    
    const optionalCompleted = optionalFields.filter(field => 
      profileData[field as keyof typeof profileData]?.trim()
    ).length;
    
    const requiredWeight = 70; // 70% for required fields
    const optionalWeight = 30; // 30% for optional fields
    
    const requiredScore = (requiredCompleted / requiredFields.length) * requiredWeight;
    const optionalScore = (optionalCompleted / optionalFields.length) * optionalWeight;
    
    return Math.round(requiredScore + optionalScore);
  };

  const completionPercentage = calculateCompletion();

  // Update school profile
  const updateProfileMutation = useMutation({
    mutationFn: async (data: typeof profileData) => {
      const response = await fetch('/api/schools/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          establishedYear: data.establishedYear ? parseInt(data.establishedYear) : undefined,
          studentCount: data.studentCount ? parseInt(data.studentCount) : undefined,
          completionPercentage
        })
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update school profile');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Profile Updated",
        description: "Your school profile has been updated successfully!",
        duration: 4000,
      });
      
      queryClient.invalidateQueries({ queryKey: ['/api/schools/my-profile'] });
      
      if (currentStep < 3) {
        setCurrentStep(currentStep + 1);
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  // Customize school page
  const customizePageMutation = useMutation({
    mutationFn: async (data: typeof pageCustomization) => {
      const response = await fetch('/api/schools/page-setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to customize school page');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Page Customized",
        description: "Your school page has been customized successfully!",
        duration: 4000,
      });
      
      setCurrentStep(currentStep + 1);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  const steps = [
    {
      id: 1,
      title: "School Profile",
      description: "Basic information about your school",
      icon: School,
      required: true
    },
    {
      id: 2,
      title: "Page Customization",
      description: "Customize your school's public page",
      icon: Settings,
      required: false
    },
    {
      id: 3,
      title: "Ready to Go!",
      description: "Your school account is ready",
      icon: CheckCircle,
      required: false
    }
  ];

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfileMutation.mutate(profileData);
  };

  const handlePageCustomization = (e: React.FormEvent) => {
    e.preventDefault();
    customizePageMutation.mutate(pageCustomization);
  };

  const isStepComplete = (stepId: number) => {
    switch (stepId) {
      case 1:
        return completionPercentage >= 70;
      case 2:
        return pageCustomization.heroTitle && pageCustomization.aboutContent;
      case 3:
        return true;
      default:
        return false;
    }
  };

  if (existingProfile && completionPercentage >= 90) {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
            <CheckCircle className="h-8 w-8 text-green-600" />
          </div>
          <CardTitle className="text-2xl text-[#2C3E50]">
            🎉 School Account Complete!
          </CardTitle>
          <p className="text-[#6C757D]">
            Your school account is fully set up and ready to create events.
          </p>
        </CardHeader>
        <CardContent className="text-center">
          <div className="space-y-4">
            <Badge className="bg-green-100 text-green-800 border-green-200">
              {completionPercentage}% Complete
            </Badge>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
              <Button 
                onClick={() => window.open(`/schools/${existingProfile.schoolCode}`, '_blank')}
                variant="outline"
              >
                <Camera className="h-4 w-4 mr-2" />
                View School Page
              </Button>
              
              <Button onClick={onComplete} className="bg-[#F39C12] hover:bg-[#E67E22]">
                <Users className="h-4 w-4 mr-2" />
                Create First Event
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Progress Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-3xl font-bold text-[#2C3E50]">School Account Setup</h1>
          <Badge variant="outline" className="text-[#F39C12] border-[#F39C12]">
            Step {currentStep} of {steps.length}
          </Badge>
        </div>
        
        <Progress value={(currentStep / steps.length) * 100} className="mb-6" />
        
        {/* Step indicators */}
        <div className="flex justify-center space-x-8">
          {steps.map((step) => {
            const StepIcon = step.icon;
            const isActive = currentStep === step.id;
            const isCompleted = isStepComplete(step.id);
            
            return (
              <div key={step.id} className="flex flex-col items-center">
                <div className={`
                  w-12 h-12 rounded-full flex items-center justify-center mb-2
                  ${isActive ? 'bg-[#F39C12] text-white' : 
                    isCompleted ? 'bg-green-500 text-white' : 
                    'bg-gray-200 text-gray-400'}
                `}>
                  <StepIcon className="h-6 w-6" />
                </div>
                <span className={`text-sm font-medium ${isActive ? 'text-[#F39C12]' : 'text-gray-500'}`}>
                  {step.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      {currentStep === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl text-[#2C3E50]">
              School Profile Information
            </CardTitle>
            <p className="text-[#6C757D]">
              Tell us about your school. This information will be displayed on your public school page.
            </p>
            
            <div className="flex items-center justify-between">
              <Progress value={completionPercentage} className="flex-1 mr-4" />
              <Badge variant="outline">{completionPercentage}% Complete</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleProfileSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="schoolName">School Name *</Label>
                  <Input
                    id="schoolName"
                    placeholder="e.g., Westfield High School"
                    value={profileData.schoolName}
                    onChange={(e) => setProfileData({ ...profileData, schoolName: e.target.value })}
                    required
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="phoneNumber">Phone Number *</Label>
                  <Input
                    id="phoneNumber"
                    placeholder="e.g., +27 12 345 6789"
                    value={profileData.phoneNumber}
                    onChange={(e) => setProfileData({ ...profileData, phoneNumber: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">School Description *</Label>
                <Textarea
                  id="description"
                  placeholder="Describe your school's mission, values, and what makes it special..."
                  value={profileData.description}
                  onChange={(e) => setProfileData({ ...profileData, description: e.target.value })}
                  rows={4}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="address">School Address *</Label>
                <Textarea
                  id="address"
                  placeholder="Full school address including city and postal code"
                  value={profileData.address}
                  onChange={(e) => setProfileData({ ...profileData, address: e.target.value })}
                  rows={2}
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="website">Website (Optional)</Label>
                  <Input
                    id="website"
                    placeholder="https://school-website.com"
                    value={profileData.website}
                    onChange={(e) => setProfileData({ ...profileData, website: e.target.value })}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="establishedYear">Established Year (Optional)</Label>
                  <Input
                    id="establishedYear"
                    type="number"
                    placeholder="e.g., 1985"
                    value={profileData.establishedYear}
                    onChange={(e) => setProfileData({ ...profileData, establishedYear: e.target.value })}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="studentCount">Number of Students (Optional)</Label>
                  <Input
                    id="studentCount"
                    type="number"
                    placeholder="e.g., 500"
                    value={profileData.studentCount}
                    onChange={(e) => setProfileData({ ...profileData, studentCount: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-between pt-4">
                <Button type="button" variant="outline" disabled>
                  Previous
                </Button>
                <Button 
                  type="submit" 
                  disabled={updateProfileMutation.isPending}
                  className="bg-[#F39C12] hover:bg-[#E67E22]"
                >
                  {updateProfileMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Saving...
                    </>
                  ) : (
                    'Continue to Page Setup'
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {currentStep === 2 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl text-[#2C3E50]">
              Customize Your School Page
            </CardTitle>
            <p className="text-[#6C757D]">
              Personalize how your school page looks to visitors and parents.
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePageCustomization} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="heroTitle">Hero Title</Label>
                  <Input
                    id="heroTitle"
                    placeholder={`Welcome to ${profileData.schoolName}`}
                    value={pageCustomization.heroTitle}
                    onChange={(e) => setPageCustomization({ ...pageCustomization, heroTitle: e.target.value })}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="heroSubtitle">Hero Subtitle</Label>
                  <Input
                    id="heroSubtitle"
                    placeholder="Capturing memories, creating lasting moments"
                    value={pageCustomization.heroSubtitle}
                    onChange={(e) => setPageCustomization({ ...pageCustomization, heroSubtitle: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="aboutContent">About Section Content</Label>
                <Textarea
                  id="aboutContent"
                  placeholder="Tell visitors about your school's unique qualities, achievements, and community..."
                  value={pageCustomization.aboutContent}
                  onChange={(e) => setPageCustomization({ ...pageCustomization, aboutContent: e.target.value })}
                  rows={4}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="primaryColor">Primary Color</Label>
                  <div className="flex items-center space-x-2">
                    <Input
                      id="primaryColor"
                      type="color"
                      value={pageCustomization.primaryColor}
                      onChange={(e) => setPageCustomization({ ...pageCustomization, primaryColor: e.target.value })}
                      className="w-16 h-10"
                    />
                    <Input
                      value={pageCustomization.primaryColor}
                      onChange={(e) => setPageCustomization({ ...pageCustomization, primaryColor: e.target.value })}
                      placeholder="#f97316"
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="secondaryColor">Secondary Color</Label>
                  <div className="flex items-center space-x-2">
                    <Input
                      id="secondaryColor"
                      type="color"
                      value={pageCustomization.secondaryColor}
                      onChange={(e) => setPageCustomization({ ...pageCustomization, secondaryColor: e.target.value })}
                      className="w-16 h-10"
                    />
                    <Input
                      value={pageCustomization.secondaryColor}
                      onChange={(e) => setPageCustomization({ ...pageCustomization, secondaryColor: e.target.value })}
                      placeholder="#1e3a8a"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-between pt-4">
                <Button 
                  type="button" 
                  variant="outline"
                  onClick={() => setCurrentStep(1)}
                >
                  Previous
                </Button>
                <Button 
                  type="submit" 
                  disabled={customizePageMutation.isPending}
                  className="bg-[#F39C12] hover:bg-[#E67E22]"
                >
                  {customizePageMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Customizing...
                    </>
                  ) : (
                    'Complete Setup'
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {currentStep === 3 && (
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
            <CardTitle className="text-2xl text-[#2C3E50]">
              🎉 Setup Complete!
            </CardTitle>
            <p className="text-[#6C757D]">
              Your school account is ready. You can now create events and manage your school's photo gallery.
            </p>
          </CardHeader>
          <CardContent className="text-center">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
              <Button 
                onClick={() => window.open(`/schools/${existingProfile?.schoolCode}`, '_blank')}
                variant="outline"
              >
                <Camera className="h-4 w-4 mr-2" />
                View School Page
              </Button>
              
              <Button 
                onClick={() => setCurrentStep(1)}
                variant="outline"
              >
                <Settings className="h-4 w-4 mr-2" />
                Edit Profile
              </Button>
              
              <Button 
                onClick={onComplete}
                className="bg-[#F39C12] hover:bg-[#E67E22]"
              >
                <Users className="h-4 w-4 mr-2" />
                Create First Event
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}