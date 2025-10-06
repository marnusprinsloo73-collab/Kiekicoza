import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, School, Upload, Camera, Settings, Users, Mail, X, Plus, AlertCircle } from "lucide-react";

interface SchoolOnboardingProps {
  onComplete?: () => void;
  initialStep?: number;
}

export function SchoolOnboarding({ onComplete, initialStep = 1 }: SchoolOnboardingProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState(initialStep);
  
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

  const [heroImages, setHeroImages] = useState<Array<{url: string, key: string, caption: string, order: number}>>([]);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Get existing school profile
  const { data: existingProfile, isLoading: profileLoading } = useQuery({
    queryKey: ['/api/schools/my-profile'],
    queryFn: async () => {
      console.log('🏫 [ONBOARDING] Fetching existing school profile...');
      
      const response = await fetch('/api/schools/my-profile');
      
      console.log('🏫 [ONBOARDING] Profile fetch response:', {
        status: response.status,
        ok: response.ok,
        timestamp: new Date().toISOString()
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log('🏫 [ONBOARDING] Existing profile data received:', {
          hasData: !!data,
          schoolName: data.schoolName,
          completionPercentage: data.completionPercentage,
          isActive: data.isActive,
          timestamp: new Date().toISOString()
        });
        return data;
      }
      
      console.error('🏫 [ONBOARDING] Failed to fetch profile:', {
        status: response.status,
        timestamp: new Date().toISOString()
      });
      return null;
    }
  });

  // Update form data when existing profile is loaded
  useEffect(() => {
    console.log('🏫 [ONBOARDING] Profile data effect triggered:', {
      hasExistingProfile: !!existingProfile,
      profileLoading: profileLoading,
      existingProfileData: existingProfile,
      timestamp: new Date().toISOString()
    });
    
    if (existingProfile) {
      const newProfileData = {
        schoolName: existingProfile.schoolName || "",
        description: existingProfile.description || "",
        phoneNumber: existingProfile.phoneNumber || "",
        address: existingProfile.address || "",
        website: existingProfile.website || "",
        establishedYear: existingProfile.establishedYear?.toString() || "",
        studentCount: existingProfile.studentCount?.toString() || ""
      };
      
      console.log('🏫 [ONBOARDING] Setting profile data:', {
        oldProfileData: profileData,
        newProfileData: newProfileData,
        timestamp: new Date().toISOString()
      });
      
      setProfileData(newProfileData);
      
      // Also update page customization if it exists
      if (existingProfile.pageSettings) {
        console.log('🏫 [ONBOARDING] Found existing page settings:', existingProfile.pageSettings);
        
        setPageCustomization({
          heroTitle: existingProfile.pageSettings.heroTitle || "",
          heroSubtitle: existingProfile.pageSettings.heroSubtitle || "",
          aboutContent: existingProfile.pageSettings.aboutContent || "",
          primaryColor: existingProfile.pageSettings.primaryColor || "#f97316",
          secondaryColor: existingProfile.pageSettings.secondaryColor || "#1e3a8a"
        });

        // Restore hero images if they exist - ALWAYS restore from database
        if (existingProfile.pageSettings.heroImages && Array.isArray(existingProfile.pageSettings.heroImages)) {
          console.log('🏫 [ONBOARDING] Restoring existing hero images:', {
            imageCount: existingProfile.pageSettings.heroImages.length,
            images: existingProfile.pageSettings.heroImages,
            timestamp: new Date().toISOString()
          });
          setHeroImages(existingProfile.pageSettings.heroImages);
        } else {
          console.log('🏫 [ONBOARDING] No existing hero images found, starting with empty array');
          setHeroImages([]);
        }
      } else {
        console.log('🏫 [ONBOARDING] No existing page settings found');
        setHeroImages([]);
      }
    } else {
      console.log('🏫 [ONBOARDING] No existing profile to load');
    }
  }, [existingProfile, profileLoading]);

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
      console.log('🏫 [ONBOARDING] Updating school profile:', {
        profileData: data,
        completionPercentage: completionPercentage,
        timestamp: new Date().toISOString()
      });
      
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
      
      console.log('🏫 [ONBOARDING] Profile update response:', {
        status: response.status,
        ok: response.ok,
        timestamp: new Date().toISOString()
      });
      
      if (!response.ok) {
        const error = await response.json();
        console.error('🏫 [ONBOARDING] Profile update failed:', {
          status: response.status,
          error: error,
          timestamp: new Date().toISOString()
        });
        throw new Error(error.error || 'Failed to update school profile');
      }
      
      const result = await response.json();
      console.log('🏫 [ONBOARDING] Profile updated successfully:', {
        result: result,
        timestamp: new Date().toISOString()
      });
      
      return result;
    },
    onSuccess: () => {
      console.log('🏫 [ONBOARDING] Profile update success callback:', {
        currentStep: currentStep,
        completionPercentage: completionPercentage,
        timestamp: new Date().toISOString()
      });
      
      toast({
        title: "Profile Updated",
        description: "Your school profile has been updated successfully!",
        duration: 4000,
      });
      
      queryClient.invalidateQueries({ queryKey: ['/api/schools/my-profile'] });
      
      if (currentStep < 3) {
        console.log('🏫 [ONBOARDING] Moving to next step:', {
          from: currentStep,
          to: currentStep + 1,
          timestamp: new Date().toISOString()
        });
        setCurrentStep(currentStep + 1);
      }
    },
    onError: (error: Error) => {
      console.error('🏫 [ONBOARDING] Profile update error:', {
        error: error.message,
        timestamp: new Date().toISOString()
      });
      
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  // Send email verification
  const sendVerificationMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/schools/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to send verification email');
      }
      
      return response.json();
    },
    onSuccess: () => {
      setVerificationSent(true);
      toast({
        title: "Verification Email Sent",
        description: "Please check your email and click the verification link.",
        duration: 6000,
      });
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

  // Upload hero image
  const uploadHeroImageMutation = useMutation({
    mutationFn: async (file: File) => {
      console.log('🏫 [ONBOARDING] Uploading hero image:', {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        currentImagesCount: heroImages.length,
        timestamp: new Date().toISOString()
      });
      
      const formData = new FormData();
      formData.append('heroImage', file);
      
      const response = await fetch('/api/schools/upload-hero-image', {
        method: 'POST',
        body: formData,
        credentials: 'include' // Ensure cookies are sent with the request
      });
      
      console.log('🏫 [ONBOARDING] Hero image upload response:', {
        status: response.status,
        ok: response.ok,
        timestamp: new Date().toISOString()
      });
      
      if (!response.ok) {
        const error = await response.json();
        console.error('🏫 [ONBOARDING] Hero image upload failed:', {
          status: response.status,
          error: error,
          fileName: file.name,
          timestamp: new Date().toISOString()
        });
        throw new Error(error.error || 'Failed to upload hero image');
      }
      
      const result = await response.json();
      console.log('🏫 [ONBOARDING] Hero image uploaded successfully:', {
        result: result,
        fileName: file.name,
        timestamp: new Date().toISOString()
      });
      
      return result;
    },
    onSuccess: (data) => {
      const newImage = {
        url: data.url,
        key: data.key,
        caption: "",
        order: heroImages.length
      };
      
      console.log('🏫 [ONBOARDING] Adding new hero image to state:', {
        newImage: newImage,
        previousCount: heroImages.length,
        newCount: heroImages.length + 1,
        timestamp: new Date().toISOString()
      });
      
      setHeroImages([...heroImages, newImage]);
      
      toast({
        title: "Image Uploaded",
        description: "Hero image uploaded successfully!",
        duration: 4000,
      });
    },
    onError: (error: Error) => {
      console.error('🏫 [ONBOARDING] Hero image upload error:', {
        error: error.message,
        timestamp: new Date().toISOString()
      });
      
      toast({
        title: "Upload Failed",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  // Customize school page
  const customizePageMutation = useMutation({
    mutationFn: async (data: typeof pageCustomization & { heroImages: typeof heroImages }) => {
      console.log('🏫 [ONBOARDING] Customizing school page:', {
        data: data,
        heroImagesCount: data.heroImages.length,
        timestamp: new Date().toISOString()
      });
      
      const response = await fetch('/api/schools/page-setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      console.log('🏫 [ONBOARDING] Page customization response:', {
        status: response.status,
        ok: response.ok,
        timestamp: new Date().toISOString()
      });
      
      if (!response.ok) {
        const error = await response.json();
        console.error('🏫 [ONBOARDING] Page customization failed:', {
          status: response.status,
          error: error,
          timestamp: new Date().toISOString()
        });
        throw new Error(error.error || 'Failed to customize school page');
      }
      
      const result = await response.json();
      console.log('🏫 [ONBOARDING] Page customization successful:', {
        result: result,
        timestamp: new Date().toISOString()
      });
      
      return result;
    },
    onSuccess: () => {
      console.log('🏫 [ONBOARDING] Page customization success callback:', {
        currentStep: currentStep,
        timestamp: new Date().toISOString()
      });
      
      toast({
        title: "Page Customized",
        description: "Your school page has been customized successfully!",
        duration: 4000,
      });
      
      if (currentStep < 3) {
        console.log('🏫 [ONBOARDING] Moving to final step:', {
          from: currentStep,
          to: currentStep + 1,
          timestamp: new Date().toISOString()
        });
        setCurrentStep(currentStep + 1);
      }
    },
    onError: (error: Error) => {
      console.error('🏫 [ONBOARDING] Page customization error:', {
        error: error.message,
        timestamp: new Date().toISOString()
      });
      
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
      description: "Basic information and email verification",
      icon: School,
      required: true
    },
    {
      id: 2,
      title: "Page Customization",
      description: "Hero images, colors, and content",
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
    
    console.log('🏫 [ONBOARDING] Form submission - current heroImages state:', {
      heroImagesCount: heroImages.length,
      heroImagesData: heroImages,
      pageCustomization: pageCustomization,
      timestamp: new Date().toISOString()
    });
    
    customizePageMutation.mutate({
      ...pageCustomization,
      heroImages
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (heroImages.length >= 10) {
        toast({
          title: "Upload Limit Reached",
          description: "You can upload a maximum of 10 hero images.",
          variant: "destructive",
          duration: 4000,
        });
        return;
      }

      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast({
          title: "File Too Large",
          description: "Please select an image smaller than 5MB.",
          variant: "destructive",
          duration: 4000,
        });
        return;
      }

      uploadHeroImageMutation.mutate(file);
    }
  };

  const removeHeroImage = (index: number) => {
    setHeroImages(heroImages.filter((_, i) => i !== index));
  };

  const updateImageCaption = (index: number, caption: string) => {
    const updated = [...heroImages];
    updated[index].caption = caption;
    setHeroImages(updated);
  };

  const isStepComplete = (stepId: number) => {
    switch (stepId) {
      case 1:
        return completionPercentage >= 70 && isEmailVerified;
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

            {/* Email Verification Status */}
            {!isEmailVerified && (
              <Alert className="mt-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <div className="flex items-center justify-between">
                    <span>Email verification required to complete account setup</span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => sendVerificationMutation.mutate()}
                      disabled={sendVerificationMutation.isPending || verificationSent}
                      className="ml-2"
                    >
                      <Mail className="h-4 w-4 mr-1" />
                      {verificationSent ? 'Email Sent' : 'Send Verification'}
                    </Button>
                  </div>
                  {verificationSent && (
                    <p className="text-sm text-[#6C757D] mt-2">
                      Check your email and click the verification link. The page will automatically update once verified.
                    </p>
                  )}
                </AlertDescription>
              </Alert>
            )}

            {isEmailVerified && (
              <Alert className="mt-4 border-green-200 bg-green-50">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800">
                  Email verified successfully! You can now complete your school profile.
                </AlertDescription>
              </Alert>
            )}
          </CardHeader>
          <CardContent>
            <form onSubmit={handleProfileSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="schoolName" className="flex items-center">
                    School Name <span className="text-red-500 ml-1">*</span>
                  </Label>
                  <Input
                    id="schoolName"
                    placeholder="e.g., Westfield High School"
                    value={profileData.schoolName}
                    onChange={(e) => setProfileData({ ...profileData, schoolName: e.target.value })}
                    required
                    className={!profileData.schoolName ? 'border-red-200 focus:border-red-400' : ''}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="phoneNumber" className="flex items-center">
                    Phone Number <span className="text-red-500 ml-1">*</span>
                  </Label>
                  <Input
                    id="phoneNumber"
                    placeholder="e.g., +27 12 345 6789"
                    value={profileData.phoneNumber}
                    onChange={(e) => setProfileData({ ...profileData, phoneNumber: e.target.value })}
                    required
                    className={!profileData.phoneNumber ? 'border-red-200 focus:border-red-400' : ''}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="flex items-center">
                  School Description <span className="text-red-500 ml-1">*</span>
                </Label>
                <Textarea
                  id="description"
                  placeholder="Describe your school's mission, values, and what makes it special..."
                  value={profileData.description}
                  onChange={(e) => setProfileData({ ...profileData, description: e.target.value })}
                  rows={4}
                  required
                  className={!profileData.description ? 'border-red-200 focus:border-red-400' : ''}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="address" className="flex items-center">
                  School Address <span className="text-red-500 ml-1">*</span>
                </Label>
                <Textarea
                  id="address"
                  placeholder="Full school address including city and postal code"
                  value={profileData.address}
                  onChange={(e) => setProfileData({ ...profileData, address: e.target.value })}
                  rows={2}
                  required
                  className={!profileData.address ? 'border-red-200 focus:border-red-400' : ''}
                />
              </div>

              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="font-medium text-[#2C3E50] mb-3">Additional Information (Optional)</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="website" className="text-[#6C757D]">Website</Label>
                    <Input
                      id="website"
                      placeholder="https://school-website.com"
                      value={profileData.website}
                      onChange={(e) => setProfileData({ ...profileData, website: e.target.value })}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="establishedYear" className="text-[#6C757D]">Established Year</Label>
                    <Input
                      id="establishedYear"
                      type="number"
                      placeholder="e.g., 1985"
                      value={profileData.establishedYear}
                      onChange={(e) => setProfileData({ ...profileData, establishedYear: e.target.value })}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="studentCount" className="text-[#6C757D]">Number of Students</Label>
                    <Input
                      id="studentCount"
                      type="number"
                      placeholder="e.g., 500"
                      value={profileData.studentCount}
                      onChange={(e) => setProfileData({ ...profileData, studentCount: e.target.value })}
                    />
                  </div>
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
              Add hero images, customize colors, and personalize content for your school's public page.
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePageCustomization} className="space-y-8">
              
              {/* Hero Images Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-lg font-medium">Hero Images (Up to 10)</Label>
                  <Badge variant="outline">{heroImages.length}/10 Images</Badge>
                </div>
                <p className="text-sm text-[#6C757D]">
                  Upload high-quality images that represent your school. These will rotate on your homepage hero section.
                </p>
                
                {/* Image Upload Area */}
                <div 
                  className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-[#F39C12] transition-colors cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-lg font-medium text-gray-600 mb-2">Click to upload hero images</p>
                  <p className="text-sm text-gray-500">PNG, JPG up to 5MB each</p>
                  
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                    disabled={heroImages.length >= 10}
                  />
                </div>

                {/* Upload Progress */}
                {uploadHeroImageMutation.isPending && (
                  <div className="flex items-center justify-center p-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#F39C12] mr-3"></div>
                    <span className="text-[#6C757D]">Uploading image...</span>
                  </div>
                )}

                {/* Uploaded Images Grid */}
                {heroImages.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {heroImages.map((image, index) => (
                      <div key={index} className="relative group">
                        <div className="aspect-video bg-gray-100 rounded-lg overflow-hidden">
                          <img 
                            src={image.url} 
                            alt={`Hero image ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        
                        {/* Image Caption */}
                        <Input
                          placeholder="Image caption (optional)"
                          value={image.caption}
                          onChange={(e) => updateImageCaption(index, e.target.value)}
                          className="mt-2"
                        />
                        
                        {/* Remove Button */}
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => removeHeroImage(index)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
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
            {/* Publish Page Section */}
            <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">📢 Ready to Go Live?</h3>
              <p className="text-[#6C757D] mb-4">
                Your school page is complete! Click below to make it visible to parents and students.
              </p>
              <Button 
                onClick={() => {
                  // Toggle visibility to public
                  fetch(`/api/schools/${existingProfile?.id}/toggle-visibility`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ isPublic: true })
                  }).then(response => {
                    if (response.ok) {
                      toast({
                        title: "🎉 School Page Published!",
                        description: "Your school page is now live and visible to the public.",
                        duration: 5000,
                      });
                      // Refresh profile data
                      queryClient.invalidateQueries({ queryKey: ['/api/schools/my-profile'] });
                    } else {
                      toast({
                        title: "Error",
                        description: "Failed to publish school page. Please try again.",
                        variant: "destructive",
                        duration: 4000,
                      });
                    }
                  });
                }}
                className="bg-green-600 hover:bg-green-700 text-white font-semibold"
                size="lg"
              >
                🚀 Publish School Page
              </Button>
            </div>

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
                <Settings className="h-4 w-4 mr-2" />
                Go to Dashboard
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}