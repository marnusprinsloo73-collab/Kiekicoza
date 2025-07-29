import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { School, MapPin, Phone, Globe, Building } from "lucide-react";

interface SchoolProfileSetupProps {
  onComplete?: () => void;
}

export function SchoolProfileSetup({ onComplete }: SchoolProfileSetupProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [formData, setFormData] = useState({
    schoolName: "",
    description: "",
    phoneNumber: "",
    address: "",
    website: "",
    establishedYear: "",
    studentCount: ""
  });

  // Get existing school profile if it exists
  const { data: existingProfile } = useQuery({
    queryKey: ['/api/schools/my-profile'],
    queryFn: async () => {
      const response = await fetch('/api/schools/my-profile');
      if (response.ok) {
        const data = await response.json();
        setFormData({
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

  const createSchoolProfileMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await fetch('/api/schools/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          establishedYear: data.establishedYear ? parseInt(data.establishedYear) : undefined,
          studentCount: data.studentCount ? parseInt(data.studentCount) : undefined
        })
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create school profile');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "School Profile Created",
        description: "Your school profile has been set up successfully!",
        duration: 4000,
      });
      
      queryClient.invalidateQueries({ queryKey: ['/api/schools/my-profile'] });
      queryClient.invalidateQueries({ queryKey: ['/api/schools'] });
      
      if (onComplete) {
        onComplete();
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.schoolName.trim()) {
      toast({
        title: "Error",
        description: "School name is required",
        variant: "destructive",
        duration: 4000,
      });
      return;
    }
    
    createSchoolProfileMutation.mutate(formData);
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-2xl text-[#2C3E50]">
          <School className="h-6 w-6 text-[#F39C12]" />
          School Profile Setup
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Label htmlFor="schoolName" className="text-sm font-medium text-[#2C3E50]">
                School Name *
              </Label>
              <div className="relative">
                <Building className="absolute left-3 top-3 h-4 w-4 text-[#F39C12]" />
                <Input
                  id="schoolName"
                  value={formData.schoolName}
                  onChange={(e) => handleInputChange('schoolName', e.target.value)}
                  placeholder="Enter your school name"
                  className="pl-10"
                  required
                />
              </div>
            </div>
            
            <div>
              <Label htmlFor="establishedYear" className="text-sm font-medium text-[#2C3E50]">
                Established Year
              </Label>
              <Input
                id="establishedYear"
                type="number"
                min="1800"
                max={new Date().getFullYear()}
                value={formData.establishedYear}
                onChange={(e) => handleInputChange('establishedYear', e.target.value)}
                placeholder="e.g. 1995"
              />
            </div>
            
            <div>
              <Label htmlFor="studentCount" className="text-sm font-medium text-[#2C3E50]">
                Student Count
              </Label>
              <Input
                id="studentCount"
                type="number"
                min="1"
                value={formData.studentCount}
                onChange={(e) => handleInputChange('studentCount', e.target.value)}
                placeholder="e.g. 500"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="description" className="text-sm font-medium text-[#2C3E50]">
              School Description
            </Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              placeholder="Tell us about your school, its mission, and values..."
              className="min-h-[100px]"
            />
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="phoneNumber" className="text-sm font-medium text-[#2C3E50]">
                Phone Number
              </Label>
              <div className="relative">
                <Phone className="absolute left-3 top-3 h-4 w-4 text-[#F39C12]" />
                <Input
                  id="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={(e) => handleInputChange('phoneNumber', e.target.value)}
                  placeholder="e.g. +27 11 123 4567"
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="address" className="text-sm font-medium text-[#2C3E50]">
                School Address
              </Label>
              <div className="relative">
                <MapPin className="absolute left-3 top-3 h-4 w-4 text-[#F39C12]" />
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => handleInputChange('address', e.target.value)}
                  placeholder="School physical address"
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="website" className="text-sm font-medium text-[#2C3E50]">
                School Website
              </Label>
              <div className="relative">
                <Globe className="absolute left-3 top-3 h-4 w-4 text-[#F39C12]" />
                <Input
                  id="website"
                  value={formData.website}
                  onChange={(e) => handleInputChange('website', e.target.value)}
                  placeholder="https://yourschool.co.za"
                  className="pl-10"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-4 pt-4">
            <Button
              type="submit"
              disabled={createSchoolProfileMutation.isPending}
              className="bg-[#F39C12] hover:bg-[#E67E22] text-white"
            >
              {createSchoolProfileMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Setting up...
                </>
              ) : (
                'Complete School Setup'
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}