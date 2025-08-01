import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Camera, 
  User, 
  CreditCard, 
  Settings, 
  CheckCircle, 
  ArrowRight, 
  ArrowLeft,
  Upload,
  Phone,
  MapPin,
  Building,
  Award,
  Calendar,
  Shield,
  FileText
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth-fixed";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { PhotographerProfile, InsertPhotographerProfile } from "@shared/schema";

interface OnboardingStep {
  id: number;
  title: string;
  description: string;
  icon: React.ReactNode;
  completed: boolean;
}

export default function PhotographerOnboarding() {
  const [location, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Parse step from URL parameters
  const urlParams = new URLSearchParams(location.split('?')[1] || '');
  const stepParam = urlParams.get('step');
  const initialStep = stepParam ? parseInt(stepParam, 10) : 1;
  
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [formData, setFormData] = useState<Partial<InsertPhotographerProfile>>({
    termsAccepted: false,
    privacyPolicyAccepted: false,
    businessType: 'individual',
    onboardingStep: 1,
  });
  
  const [profileImage, setProfileImage] = useState<File | null>(null);
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{
    profile: number;
    cover: number;
  }>({ profile: 0, cover: 0 });

  // Fetch existing profile
  const { data: profile, isLoading } = useQuery<PhotographerProfile>({
    queryKey: [`/api/photographer-profiles/${user?.id}`],
    enabled: !!user?.id,
    queryFn: async () => {
      try {
        const response = await fetch(`/api/photographer-profiles/${user?.id}`, {
          credentials: 'include',
        });
        
        if (response.status === 404 || response.status === 403) {
          // Silently return null for expected 404/403 errors (normal for new users)
          return null;
        }
        
        if (!response.ok) {
          throw new Error(`${response.status}: ${response.statusText}`);
        }
        
        return response.json();
      } catch (error) {
        // Only throw for unexpected errors
        if (error instanceof TypeError || error.message.includes('fetch')) {
          throw error;
        }
        return null;
      }
    },
    retry: false,
  });

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (profileData: Partial<InsertPhotographerProfile>) => {
      const formDataToSend = new FormData();
      
      // Add profile data
      Object.entries(profileData).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            formDataToSend.append(key, JSON.stringify(value));
          } else {
            formDataToSend.append(key, value.toString());
          }
        }
      });
      
      // Add images with progress tracking
      if (profileImage) {
        formDataToSend.append('profileImage', profileImage);
        setUploadProgress(prev => ({ ...prev, profile: 25 }));
      }
      if (coverImage) {
        formDataToSend.append('coverImage', coverImage);
        setUploadProgress(prev => ({ ...prev, cover: 25 }));
      }
      
      // Simulate upload progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => ({
          profile: profileImage ? Math.min(prev.profile + 15, 85) : 0,
          cover: coverImage ? Math.min(prev.cover + 15, 85) : 0
        }));
      }, 500);
      
      try {
        const response = await fetch(`/api/photographer-profiles/${user?.id}`, {
          method: 'PUT',
          body: formDataToSend,
          credentials: 'include',
        });
        
        clearInterval(progressInterval);
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
          throw new Error(errorData.error || 'Failed to update profile');
        }
        
        // Complete the progress
        setUploadProgress({ profile: 100, cover: 100 });
        
        // Reset progress after a short delay
        setTimeout(() => {
          setUploadProgress({ profile: 0, cover: 0 });
        }, 2000);
        
        return response.json();
      } catch (error) {
        clearInterval(progressInterval);
        setUploadProgress({ profile: 0, cover: 0 });
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/photographer-profiles/${user?.id}`] });
      toast({
        title: "Profile Updated",
        description: "Your profile has been updated successfully!",
        variant: "success"
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update profile. Please try again.",
        variant: "destructive"
      });
    },
  });

  // Initialize form data from existing profile
  useEffect(() => {
    if (profile) {
      setFormData({
        displayName: profile.displayName || undefined,
        bio: profile.bio || undefined,
        location: profile.location || undefined,
        phoneNumber: profile.phoneNumber || undefined,
        businessName: profile.businessName || undefined,
        businessType: (profile.businessType as 'individual' | 'company' | 'partnership') || 'individual',
        yearsExperience: profile.yearsExperience || undefined,
        website: profile.website || undefined,
        socialInstagram: profile.socialInstagram || undefined,
        socialFacebook: profile.socialFacebook || undefined,
        whatsappNumber: profile.whatsappNumber || undefined,
        bankAccountName: profile.bankAccountName || undefined,
        bankAccountNumber: profile.bankAccountNumber || undefined,
        bankName: profile.bankName || undefined,
        bankBranchCode: profile.bankBranchCode || undefined,
        specialties: profile.specialties || [],
        equipmentList: profile.equipmentList || [],
        servicesOffered: profile.servicesOffered || [],
        languages: profile.languages || [],
        certifications: profile.certifications || [],
        awards: profile.awards || [],
        termsAccepted: profile.termsAccepted ?? false,
        privacyPolicyAccepted: profile.privacyPolicyAccepted ?? false,
        onboardingStep: profile.onboardingStep || 1,
      });
      // Don't override currentStep if we came from a URL parameter
      if (!stepParam) {
        setCurrentStep(profile.onboardingStep || 1);
      }
    }
  }, [profile, stepParam]);

  // Update step when URL parameter changes
  useEffect(() => {
    if (stepParam) {
      const step = parseInt(stepParam, 10);
      if (step >= 1 && step <= 5) {
        setCurrentStep(step);
      }
    }
  }, [location, stepParam]);

  // Redirect if not authenticated or not a photographer
  useEffect(() => {
    if (!isAuthenticated || (user && user.role !== 'photographer')) {
      setLocation('/');
    }
  }, [isAuthenticated, user, setLocation]);

  const onboardingSteps: OnboardingStep[] = [
    {
      id: 1,
      title: "Basic Information",
      description: "Tell us about yourself and your photography",
      icon: <User className="w-5 h-5" />,
      completed: !!(formData.displayName && formData.bio && formData.location),
    },
    {
      id: 2,
      title: "Professional Details",
      description: "Your experience, specialties, and services",
      icon: <Camera className="w-5 h-5" />,
      completed: !!(formData.specialties?.length && formData.yearsExperience),
    },
    {
      id: 3,
      title: "Contact & Business",
      description: "Contact information and business details",
      icon: <Building className="w-5 h-5" />,
      completed: !!(formData.phoneNumber && formData.businessName),
    },
    {
      id: 4,
      title: "Banking Information",
      description: "Where should we send your payments?",
      icon: <CreditCard className="w-5 h-5" />,
      completed: !!(formData.bankAccountNumber && formData.bankName),
    },
    {
      id: 5,
      title: "Legal & Terms",
      description: "Accept our terms and conditions",
      icon: <Shield className="w-5 h-5" />,
      completed: !!(formData.termsAccepted && formData.privacyPolicyAccepted),
    },
  ];

  const completedSteps = onboardingSteps.filter(step => step.completed).length;
  const progressPercentage = (completedSteps / onboardingSteps.length) * 100;

  const handleNextStep = () => {
    if (currentStep < onboardingSteps.length) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    try {
      await updateProfileMutation.mutateAsync({
        ...formData,
        onboardingStep: currentStep,
        onboardingCompleted: currentStep === onboardingSteps.length && completedSteps === onboardingSteps.length,
      });
      
      if (currentStep === onboardingSteps.length && completedSteps === onboardingSteps.length) {
        toast({
          title: "Onboarding Complete!",
          description: "Welcome to Kieki! Your profile is now live.",
          variant: "success"
        });
        setLocation('/dashboard');
      }
    } catch (error) {
      console.error('Failed to update profile:', error);
    }
  };

  const addArrayItem = (field: keyof InsertPhotographerProfile, value: string) => {
    if (value.trim()) {
      const currentArray = (formData[field] as string[]) || [];
      setFormData({
        ...formData,
        [field]: [...currentArray, value.trim()],
      });
    }
  };

  const removeArrayItem = (field: keyof InsertPhotographerProfile, index: number) => {
    const currentArray = (formData[field] as string[]) || [];
    setFormData({
      ...formData,
      [field]: currentArray.filter((_, i) => i !== index),
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F39C12] mx-auto mb-4"></div>
          <p className="text-[#6C757D]">Loading your profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-[#2C3E50] mb-2">
            Complete Your Photographer Profile
          </h1>
          <p className="text-[#6C757D] text-lg">
            Help clients find and book your photography services
          </p>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <span className="text-sm font-medium text-[#6C757D]">
              Step {currentStep} of {onboardingSteps.length}
            </span>
            <span className="text-sm font-medium text-[#6C757D]">
              {completedSteps}/{onboardingSteps.length} completed
            </span>
          </div>
          <Progress value={progressPercentage} className="h-2" />
        </div>

        {/* Steps Navigation */}
        <div className="flex justify-between mb-8 overflow-x-auto">
          {onboardingSteps.map((step) => (
            <div
              key={step.id}
              className={`flex flex-col items-center min-w-0 flex-1 cursor-pointer transition-all ${
                currentStep === step.id 
                  ? 'text-[#F39C12]' 
                  : step.completed 
                  ? 'text-green-600' 
                  : 'text-[#6C757D]'
              }`}
              onClick={() => setCurrentStep(step.id)}
            >
              <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 ${
                currentStep === step.id
                  ? 'bg-[#F39C12] text-white'
                  : step.completed
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-300 text-gray-600'
              }`}>
                {step.completed ? <CheckCircle className="w-5 h-5" /> : step.icon}
              </div>
              <span className="text-xs text-center font-medium hidden sm:block">
                {step.title}
              </span>
            </div>
          ))}
        </div>

        {/* Form Content */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {onboardingSteps[currentStep - 1].icon}
              {onboardingSteps[currentStep - 1].title}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {currentStep === 1 && (
              <BasicInformationStep
                formData={formData}
                setFormData={setFormData}
                profileImage={profileImage}
                setProfileImage={setProfileImage}
                coverImage={coverImage}
                setCoverImage={setCoverImage}
                uploadProgress={uploadProgress}
              />
            )}
            
            {currentStep === 2 && (
              <ProfessionalDetailsStep
                formData={formData}
                setFormData={setFormData}
                addArrayItem={addArrayItem}
                removeArrayItem={removeArrayItem}
              />
            )}
            
            {currentStep === 3 && (
              <ContactBusinessStep
                formData={formData}
                setFormData={setFormData}
              />
            )}
            
            {currentStep === 4 && (
              <BankingInformationStep
                formData={formData}
                setFormData={setFormData}
              />
            )}
            
            {currentStep === 5 && (
              <LegalTermsStep
                formData={formData}
                setFormData={setFormData}
              />
            )}
          </CardContent>
        </Card>

        {/* Navigation Buttons */}
        <div className="flex justify-between mt-8">
          <Button
            variant="outline"
            onClick={handlePrevStep}
            disabled={currentStep === 1}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Previous
          </Button>
          
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleSubmit}
              disabled={updateProfileMutation.isPending}
            >
              Save Progress
            </Button>
            
            {currentStep === onboardingSteps.length ? (
              <Button
                onClick={handleSubmit}
                disabled={updateProfileMutation.isPending || !onboardingSteps[currentStep - 1].completed}
                className="bg-[#F39C12] hover:bg-[#F39C12]/90"
              >
                Complete Onboarding
              </Button>
            ) : (
              <Button
                onClick={handleNextStep}
                disabled={currentStep === onboardingSteps.length}
                className="bg-[#F39C12] hover:bg-[#F39C12]/90"
              >
                Next
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Step Components
function BasicInformationStep({ 
  formData, 
  setFormData, 
  profileImage, 
  setProfileImage, 
  coverImage, 
  setCoverImage,
  uploadProgress
}: {
  formData: Partial<InsertPhotographerProfile>;
  setFormData: (data: Partial<InsertPhotographerProfile>) => void;
  profileImage: File | null;
  setProfileImage: (file: File | null) => void;
  coverImage: File | null;
  setCoverImage: (file: File | null) => void;
  uploadProgress: { profile: number; cover: number };
}) {
  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="displayName">Display Name *</Label>
        <Input
          id="displayName"
          value={formData.displayName || ''}
          onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
          placeholder="Your professional name"
        />
      </div>
      
      <div>
        <Label htmlFor="bio">Bio *</Label>
        <Textarea
          id="bio"
          value={formData.bio || ''}
          onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
          placeholder="Tell clients about your photography style and experience..."
          rows={4}
        />
      </div>
      
      <div>
        <Label htmlFor="location">Location *</Label>
        <Input
          id="location"
          value={formData.location || ''}
          onChange={(e) => setFormData({ ...formData, location: e.target.value })}
          placeholder="City, Province/State, Country"
        />
      </div>
      
      <div>
        <Label htmlFor="website">Website</Label>
        <Input
          id="website"
          value={formData.website || ''}
          onChange={(e) => setFormData({ ...formData, website: e.target.value })}
          placeholder="https://yourwebsite.com"
        />
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="profileImage">Profile Image</Label>
          <Input
            id="profileImage"
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setProfileImage(file);
            }}
          />
          {profileImage && (
            <div className="mt-2">
              <div className="text-sm text-[#6C757D] mb-1">
                {uploadProgress.profile > 0 ? `Uploading ${profileImage.name}... ${uploadProgress.profile}%` : profileImage.name}
              </div>
              {uploadProgress.profile > 0 && (
                <div className="w-full bg-[#E9ECEF] rounded-full h-2">
                  <div 
                    className="bg-[#F39C12] h-2 rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${uploadProgress.profile}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
        
        <div>
          <Label htmlFor="coverImage">Cover Image</Label>
          <Input
            id="coverImage"
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setCoverImage(file);
            }}
          />
          {coverImage && (
            <div className="mt-2">
              <div className="text-sm text-[#6C757D] mb-1">
                {uploadProgress.cover > 0 ? `Uploading ${coverImage.name}... ${uploadProgress.cover}%` : coverImage.name}
              </div>
              {uploadProgress.cover > 0 && (
                <div className="w-full bg-[#E9ECEF] rounded-full h-2">
                  <div 
                    className="bg-[#F39C12] h-2 rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${uploadProgress.cover}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ProfessionalDetailsStep({ 
  formData, 
  setFormData, 
  addArrayItem, 
  removeArrayItem 
}: {
  formData: Partial<InsertPhotographerProfile>;
  setFormData: (data: Partial<InsertPhotographerProfile>) => void;
  addArrayItem: (field: keyof InsertPhotographerProfile, value: string) => void;
  removeArrayItem: (field: keyof InsertPhotographerProfile, index: number) => void;
}) {
  const [newSpecialty, setNewSpecialty] = useState('');
  const [newService, setNewService] = useState('');
  const [newEquipment, setNewEquipment] = useState('');
  
  const specialtyOptions = [
    'Wedding Photography', 'Portrait Photography', 'Event Photography',
    'Corporate Photography', 'Fashion Photography', 'Nature Photography',
    'Sports Photography', 'Real Estate Photography', 'Food Photography',
    'Travel Photography', 'Street Photography', 'Fine Art Photography'
  ];

  return (
    <div className="space-y-6">
      <div>
        <Label htmlFor="yearsExperience">Years of Experience *</Label>
        <Select
          value={formData.yearsExperience?.toString() || ''}
          onValueChange={(value) => setFormData({ ...formData, yearsExperience: parseInt(value) })}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select years of experience" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0">Just starting out</SelectItem>
            <SelectItem value="1">1 year</SelectItem>
            <SelectItem value="2">2 years</SelectItem>
            <SelectItem value="3">3 years</SelectItem>
            <SelectItem value="4">4 years</SelectItem>
            <SelectItem value="5">5+ years</SelectItem>
            <SelectItem value="10">10+ years</SelectItem>
            <SelectItem value="20">20+ years</SelectItem>
          </SelectContent>
        </Select>
      </div>
      
      <div>
        <Label>Photography Specialties *</Label>
        <div className="mt-2 space-y-2">
          <div className="flex flex-wrap gap-2">
            {(formData.specialties || []).map((specialty, index) => (
              <Badge 
                key={index} 
                variant="secondary"
                className="cursor-pointer"
                onClick={() => removeArrayItem('specialties', index)}
              >
                {specialty} ×
              </Badge>
            ))}
          </div>
          <div className="flex gap-2">
            <Select
              value={newSpecialty}
              onValueChange={setNewSpecialty}
            >
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Select specialty" />
              </SelectTrigger>
              <SelectContent>
                {specialtyOptions.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (newSpecialty) {
                  addArrayItem('specialties', newSpecialty);
                  setNewSpecialty('');
                }
              }}
            >
              Add
            </Button>
          </div>
        </div>
      </div>
      
      <div>
        <Label>Services Offered</Label>
        <div className="mt-2 space-y-2">
          <div className="flex flex-wrap gap-2">
            {(formData.servicesOffered || []).map((service, index) => (
              <Badge 
                key={index} 
                variant="secondary"
                className="cursor-pointer"
                onClick={() => removeArrayItem('servicesOffered', index)}
              >
                {service} ×
              </Badge>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              value={newService}
              onChange={(e) => setNewService(e.target.value)}
              placeholder="e.g., Full day wedding coverage"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (newService) {
                  addArrayItem('servicesOffered', newService);
                  setNewService('');
                }
              }}
            >
              Add
            </Button>
          </div>
        </div>
      </div>
      
      <div>
        <Label>Equipment List</Label>
        <div className="mt-2 space-y-2">
          <div className="flex flex-wrap gap-2">
            {(formData.equipmentList || []).map((equipment, index) => (
              <Badge 
                key={index} 
                variant="secondary"
                className="cursor-pointer"
                onClick={() => removeArrayItem('equipmentList', index)}
              >
                {equipment} ×
              </Badge>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              value={newEquipment}
              onChange={(e) => setNewEquipment(e.target.value)}
              placeholder="e.g., Canon 5D Mark IV, 24-70mm f/2.8"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (newEquipment) {
                  addArrayItem('equipmentList', newEquipment);
                  setNewEquipment('');
                }
              }}
            >
              Add
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ContactBusinessStep({ 
  formData, 
  setFormData 
}: {
  formData: Partial<InsertPhotographerProfile>;
  setFormData: (data: Partial<InsertPhotographerProfile>) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="phoneNumber">Phone Number *</Label>
          <Input
            id="phoneNumber"
            value={formData.phoneNumber || ''}
            onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
            placeholder="+27 12 345 6789"
          />
        </div>
        
        <div>
          <Label htmlFor="whatsappNumber">WhatsApp Number</Label>
          <Input
            id="whatsappNumber"
            value={formData.whatsappNumber || ''}
            onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
            placeholder="+27 12 345 6789"
          />
        </div>
      </div>
      
      <div>
        <Label htmlFor="businessName">Business Name *</Label>
        <Input
          id="businessName"
          value={formData.businessName || ''}
          onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
          placeholder="Your business or professional name"
        />
      </div>
      
      <div>
        <Label htmlFor="businessType">Business Type *</Label>
        <Select
          value={formData.businessType || 'individual'}
          onValueChange={(value) => setFormData({ ...formData, businessType: value as 'individual' | 'company' | 'partnership' })}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select business type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="individual">Individual/Sole Proprietor</SelectItem>
            <SelectItem value="company">Company/Corporation</SelectItem>
            <SelectItem value="partnership">Partnership</SelectItem>
          </SelectContent>
        </Select>
      </div>
      
      <div>
        <Label htmlFor="businessAddress">Business Address</Label>
        <Textarea
          id="businessAddress"
          value={formData.businessAddress || ''}
          onChange={(e) => setFormData({ ...formData, businessAddress: e.target.value })}
          placeholder="Street address, city, postal code"
          rows={3}
        />
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="idNumber">ID Number</Label>
          <Input
            id="idNumber"
            value={formData.idNumber || ''}
            onChange={(e) => setFormData({ ...formData, idNumber: e.target.value })}
            placeholder="Your ID number"
          />
        </div>
        
        <div>
          <Label htmlFor="taxId">Tax ID (if applicable)</Label>
          <Input
            id="taxId"
            value={formData.taxId || ''}
            onChange={(e) => setFormData({ ...formData, taxId: e.target.value })}
            placeholder="Tax registration number"
          />
        </div>
      </div>
    </div>
  );
}

function BankingInformationStep({ 
  formData, 
  setFormData 
}: {
  formData: Partial<InsertPhotographerProfile>;
  setFormData: (data: Partial<InsertPhotographerProfile>) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="bg-blue-50 p-4 rounded-lg">
        <h3 className="font-semibold text-blue-900 mb-2">Banking Information</h3>
        <p className="text-sm text-blue-700">
          This information is used to process your payments. All banking details are encrypted and secure.
        </p>
      </div>
      
      <div>
        <Label htmlFor="bankAccountName">Account Holder Name *</Label>
        <Input
          id="bankAccountName"
          value={formData.bankAccountName || ''}
          onChange={(e) => setFormData({ ...formData, bankAccountName: e.target.value })}
          placeholder="Full name as it appears on your bank account"
        />
      </div>
      
      <div>
        <Label htmlFor="bankName">Bank Name *</Label>
        <Input
          id="bankName"
          value={formData.bankName || ''}
          onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
          placeholder="e.g., Standard Bank, FNB, ABSA"
        />
      </div>
      
      <div>
        <Label htmlFor="bankAccountNumber">Account Number *</Label>
        <Input
          id="bankAccountNumber"
          value={formData.bankAccountNumber || ''}
          onChange={(e) => setFormData({ ...formData, bankAccountNumber: e.target.value })}
          placeholder="Your bank account number"
        />
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="bankBranch">Branch Name</Label>
          <Input
            id="bankBranch"
            value={formData.bankBranch || ''}
            onChange={(e) => setFormData({ ...formData, bankBranch: e.target.value })}
            placeholder="Branch name"
          />
        </div>
        
        <div>
          <Label htmlFor="bankBranchCode">Branch Code</Label>
          <Input
            id="bankBranchCode"
            value={formData.bankBranchCode || ''}
            onChange={(e) => setFormData({ ...formData, bankBranchCode: e.target.value })}
            placeholder="6-digit branch code"
          />
        </div>
      </div>
    </div>
  );
}

function LegalTermsStep({ 
  formData, 
  setFormData 
}: {
  formData: Partial<InsertPhotographerProfile>;
  setFormData: (data: Partial<InsertPhotographerProfile>) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold text-[#2C3E50] mb-4">Legal Agreement</h3>
        <p className="text-[#6C757D] mb-4">
          Please review and accept our terms and conditions to complete your photographer registration.
        </p>
      </div>
      
      <div className="border rounded-lg p-4 max-h-96 overflow-y-auto bg-gray-50">
        <h4 className="font-semibold mb-3">Terms and Conditions for Photographers</h4>
        <div className="space-y-3 text-sm">
          <p><strong>1. Platform Usage:</strong> You agree to use the Kieki platform in accordance with these terms and applicable laws.</p>
          <p><strong>2. Photography Services:</strong> You are responsible for providing professional photography services as agreed with clients.</p>
          <p><strong>3. Image Rights:</strong> You retain copyright of your photographs but grant Kieki a license to display them on the platform.</p>
          <p><strong>4. Payment Terms:</strong> Payments will be processed according to our payment schedule after successful order completion.</p>
          <p><strong>5. Professional Standards:</strong> You agree to maintain professional standards in all client interactions.</p>
          <p><strong>6. Liability:</strong> You are responsible for your own insurance and liability coverage.</p>
          <p><strong>7. Termination:</strong> Either party may terminate this agreement with appropriate notice.</p>
        </div>
      </div>
      
      <div className="space-y-4">
        <div className="flex items-center space-x-2">
          <Checkbox
            id="termsAccepted"
            checked={formData.termsAccepted || false}
            onCheckedChange={(checked) => setFormData({ 
              ...formData, 
              termsAccepted: !!checked,
              termsAcceptedAt: checked ? new Date() : undefined
            })}
            className={`${!formData.termsAccepted ? 'border-[#F39C12] border-2' : ''}`}
          />
          <label htmlFor="termsAccepted" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
            I accept the Terms and Conditions *
          </label>
        </div>
        
        <div className="flex items-center space-x-2">
          <Checkbox
            id="privacyAccepted"
            checked={formData.privacyPolicyAccepted || false}
            onCheckedChange={(checked) => setFormData({ 
              ...formData, 
              privacyPolicyAccepted: !!checked,
              privacyPolicyAcceptedAt: checked ? new Date() : undefined
            })}
            className={`${!formData.privacyPolicyAccepted ? 'border-[#F39C12] border-2' : ''}`}
          />
          <label htmlFor="privacyAccepted" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
            I accept the Privacy Policy *
          </label>
        </div>
      </div>
    </div>
  );
}