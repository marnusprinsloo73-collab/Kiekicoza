import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { 
  Shield, 
  Lock, 
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle,
  Info,
  Users,
  Calendar,
  Key,
  Settings,
  Copy,
  RefreshCw
} from "lucide-react";

interface EventPasswordProtectionProps {
  eventId: number;
  isSchoolEvent?: boolean;
  onProtectionUpdate?: (settings: any) => void;
}

export function EventPasswordProtection({ eventId, isSchoolEvent = false, onProtectionUpdate }: EventPasswordProtectionProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Get current protection settings
  const { data: protectionSettings, isLoading } = useQuery({
    queryKey: ['/api/events', eventId, 'protection'],
    queryFn: async () => {
      const response = await fetch(`/api/events/${eventId}/protection`);
      if (response.ok) {
        return response.json();
      }
      return {
        isProtected: false,
        requiresPassword: false,
        allowsGuestAccess: true,
        passwordStrength: "medium",
        accessLevel: "public",
        allowedDomains: [],
        maxAttempts: 3,
        autoLockDuration: 24,
        parentalConsent: isSchoolEvent,
        ageVerification: false,
        downloadRestrictions: isSchoolEvent
      };
    }
  });

  // Update protection settings mutation
  const updateProtectionMutation = useMutation({
    mutationFn: async (settings: any) => {
      const response = await fetch(`/api/events/${eventId}/protection`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update protection settings');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Protection Settings Updated",
        description: "Event security settings have been saved successfully.",
        duration: 4000,
      });
      setIsEditing(false);
      onProtectionUpdate?.(data);
      queryClient.invalidateQueries({ queryKey: ['/api/events', eventId, 'protection'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  // Generate secure password mutation
  const generatePasswordMutation = useMutation({
    mutationFn: async (strength: string) => {
      const response = await fetch(`/api/events/${eventId}/generate-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ strength })
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to generate password');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Password Generated",
        description: "A secure password has been generated for this event.",
        duration: 4000,
      });
      // Update form with new password
      setFormData(prev => ({ ...prev, password: data.password }));
    },
    onError: (error: Error) => {
      toast({
        title: "Generation Failed",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  // Form state
  const [formData, setFormData] = useState({
    isProtected: protectionSettings?.isProtected || false,
    requiresPassword: protectionSettings?.requiresPassword || false,
    password: "",
    confirmPassword: "",
    allowsGuestAccess: protectionSettings?.allowsGuestAccess || true,
    passwordStrength: protectionSettings?.passwordStrength || "medium",
    accessLevel: protectionSettings?.accessLevel || "public",
    allowedDomains: protectionSettings?.allowedDomains?.join(", ") || "",
    maxAttempts: protectionSettings?.maxAttempts || 3,
    autoLockDuration: protectionSettings?.autoLockDuration || 24,
    parentalConsent: protectionSettings?.parentalConsent || isSchoolEvent,
    ageVerification: protectionSettings?.ageVerification || false,
    downloadRestrictions: protectionSettings?.downloadRestrictions || isSchoolEvent,
    accessMessage: protectionSettings?.accessMessage || ""
  });

  const handleSave = () => {
    // Validate password if required
    if (formData.requiresPassword) {
      if (!formData.password) {
        toast({
          title: "Password Required",
          description: "Please enter a password for this protected event.",
          variant: "destructive",
        });
        return;
      }
      
      if (formData.password !== formData.confirmPassword) {
        toast({
          title: "Passwords Don't Match",
          description: "Please ensure both password fields match.",
          variant: "destructive",
        });
        return;
      }

      // Check password strength
      if (formData.passwordStrength === "strong" && formData.password.length < 12) {
        toast({
          title: "Password Too Weak",
          description: "Strong protection requires at least 12 characters.",
          variant: "destructive",
        });
        return;
      }
    }

    updateProtectionMutation.mutate({
      ...formData,
      allowedDomains: formData.allowedDomains.split(",").map(d => d.trim()).filter(Boolean)
    });
  };

  const handleGeneratePassword = () => {
    generatePasswordMutation.mutate(formData.passwordStrength);
  };

  const copyPassword = () => {
    if (formData.password) {
      navigator.clipboard.writeText(formData.password);
      toast({
        title: "Password Copied",
        description: "Password has been copied to clipboard.",
        duration: 2000,
      });
    }
  };

  const getPasswordStrengthColor = (strength: string) => {
    switch (strength) {
      case "weak": return "text-red-600 bg-red-100";
      case "medium": return "text-yellow-600 bg-yellow-100";
      case "strong": return "text-green-600 bg-green-100";
      default: return "text-gray-600 bg-gray-100";
    }
  };

  const getPasswordRequirements = (strength: string) => {
    switch (strength) {
      case "weak":
        return "Minimum 6 characters, basic password";
      case "medium":
        return "8+ characters with letters and numbers";
      case "strong":
        return "12+ characters with letters, numbers, and symbols";
      default:
        return "";
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F39C12]"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Protection Status Header */}
      <Card className={protectionSettings?.isProtected ? "border-green-200 bg-green-50" : "border-orange-200 bg-orange-50"}>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center">
              <Shield className={`h-6 w-6 mr-2 ${protectionSettings?.isProtected ? 'text-green-600' : 'text-orange-600'}`} />
              Event Protection Status
            </div>
            <Badge className={protectionSettings?.isProtected ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'}>
              {protectionSettings?.isProtected ? 'Protected' : 'Unprotected'}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm ${protectionSettings?.isProtected ? 'text-green-700' : 'text-orange-700'}`}>
                {protectionSettings?.isProtected 
                  ? "This event has enhanced security protections enabled."
                  : "This event is publicly accessible without restrictions."
                }
              </p>
              {isSchoolEvent && (
                <p className="text-sm text-blue-700 mt-1">
                  <Info className="h-4 w-4 inline mr-1" />
                  School events have additional child safety protections automatically enabled.
                </p>
              )}
            </div>
            <Button
              onClick={() => setIsEditing(!isEditing)}
              variant={isEditing ? "secondary" : "default"}
              className="ml-4"
            >
              <Settings className="h-4 w-4 mr-2" />
              {isEditing ? "Cancel" : "Configure"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {isEditing && (
        <div className="space-y-6">
          {/* Basic Protection Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                <Lock className="h-5 w-5 mr-2" />
                Basic Protection Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              
              {/* Enable Protection */}
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <h4 className="font-medium text-[#2C3E50]">Enable Event Protection</h4>
                  <p className="text-sm text-[#6C757D]">Activate security measures for this event</p>
                </div>
                <Switch
                  checked={formData.isProtected}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, isProtected: checked }))}
                />
              </div>

              {/* Password Protection */}
              {formData.isProtected && (
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h4 className="font-medium text-[#2C3E50]">Require Password</h4>
                    <p className="text-sm text-[#6C757D]">Users must enter a password to access photos</p>
                  </div>
                  <Switch
                    checked={formData.requiresPassword}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, requiresPassword: checked }))}
                  />
                </div>
              )}

              {/* Password Settings */}
              {formData.isProtected && formData.requiresPassword && (
                <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
                  <div>
                    <Label htmlFor="passwordStrength">Password Strength Level</Label>
                    <Select 
                      value={formData.passwordStrength} 
                      onValueChange={(value) => setFormData(prev => ({ ...prev, passwordStrength: value }))}
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="weak">Weak - Basic Protection</SelectItem>
                        <SelectItem value="medium">Medium - Standard Protection</SelectItem>
                        <SelectItem value="strong">Strong - Maximum Protection</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-[#6C757D] mt-1">
                      {getPasswordRequirements(formData.passwordStrength)}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="password">Event Password</Label>
                      <div className="flex mt-1">
                        <div className="relative flex-1">
                          <Input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            value={formData.password}
                            onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                            placeholder="Enter secure password"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="absolute right-0 top-0 h-full px-3"
                            onClick={() => setShowPassword(!showPassword)}
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </Button>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="ml-2"
                          onClick={handleGeneratePassword}
                          disabled={generatePasswordMutation.isPending}
                        >
                          <RefreshCw className="h-4 w-4" />
                        </Button>
                        {formData.password && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="ml-2"
                            onClick={copyPassword}
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="confirmPassword">Confirm Password</Label>
                      <Input
                        id="confirmPassword"
                        type="password"
                        value={formData.confirmPassword}
                        onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                        placeholder="Confirm password"
                        className="mt-1"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="maxAttempts">Max Failed Attempts</Label>
                      <Select 
                        value={formData.maxAttempts.toString()} 
                        onValueChange={(value) => setFormData(prev => ({ ...prev, maxAttempts: parseInt(value) }))}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="3">3 attempts</SelectItem>
                          <SelectItem value="5">5 attempts</SelectItem>
                          <SelectItem value="10">10 attempts</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="autoLockDuration">Auto-lock Duration (hours)</Label>
                      <Select 
                        value={formData.autoLockDuration.toString()} 
                        onValueChange={(value) => setFormData(prev => ({ ...prev, autoLockDuration: parseInt(value) }))}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1 hour</SelectItem>
                          <SelectItem value="24">24 hours</SelectItem>
                          <SelectItem value="72">3 days</SelectItem>
                          <SelectItem value="168">1 week</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              )}

              {/* Access Level */}
              {formData.isProtected && (
                <div>
                  <Label htmlFor="accessLevel">Access Level</Label>
                  <Select 
                    value={formData.accessLevel} 
                    onValueChange={(value) => setFormData(prev => ({ ...prev, accessLevel: value }))}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="public">Public - Anyone with password</SelectItem>
                      <SelectItem value="restricted">Restricted - Approved domains only</SelectItem>
                      <SelectItem value="private">Private - Invitation only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Domain Restrictions */}
              {formData.isProtected && formData.accessLevel === "restricted" && (
                <div>
                  <Label htmlFor="allowedDomains">Allowed Email Domains</Label>
                  <Input
                    id="allowedDomains"
                    value={formData.allowedDomains}
                    onChange={(e) => setFormData(prev => ({ ...prev, allowedDomains: e.target.value }))}
                    placeholder="school.edu, organization.com"
                    className="mt-1"
                  />
                  <p className="text-xs text-[#6C757D] mt-1">
                    Comma-separated list of allowed email domains
                  </p>
                </div>
              )}

              {/* Access Message */}
              {formData.isProtected && (
                <div>
                  <Label htmlFor="accessMessage">Custom Access Message</Label>
                  <Textarea
                    id="accessMessage"
                    value={formData.accessMessage}
                    onChange={(e) => setFormData(prev => ({ ...prev, accessMessage: e.target.value }))}
                    placeholder="Welcome! Please enter the password to view event photos..."
                    className="mt-1"
                    rows={3}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Child Safety Features (for school events) */}
          {isSchoolEvent && (
            <Card className="border-blue-200 bg-blue-50">
              <CardHeader>
                <CardTitle className="text-xl text-blue-800 flex items-center">
                  <Users className="h-5 w-5 mr-2" />
                  Child Safety & Privacy Features
                </CardTitle>
                <p className="text-blue-700 text-sm">
                  Enhanced protections for educational events involving minors
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                
                {/* Parental Consent */}
                <div className="flex items-center justify-between p-4 border border-blue-200 rounded-lg bg-white">
                  <div>
                    <h4 className="font-medium text-[#2C3E50]">Require Parental Consent</h4>
                    <p className="text-sm text-[#6C757D]">Parents must approve photo access for their children</p>
                  </div>
                  <Switch
                    checked={formData.parentalConsent}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, parentalConsent: checked }))}
                  />
                </div>

                {/* Age Verification */}
                <div className="flex items-center justify-between p-4 border border-blue-200 rounded-lg bg-white">
                  <div>
                    <h4 className="font-medium text-[#2C3E50]">Age Verification</h4>
                    <p className="text-sm text-[#6C757D]">Verify users are over 18 or have guardian approval</p>
                  </div>
                  <Switch
                    checked={formData.ageVerification}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, ageVerification: checked }))}
                  />
                </div>

                {/* Download Restrictions */}
                <div className="flex items-center justify-between p-4 border border-blue-200 rounded-lg bg-white">
                  <div>
                    <h4 className="font-medium text-[#2C3E50]">Download Restrictions</h4>
                    <p className="text-sm text-[#6C757D]">Limit photo downloads and sharing capabilities</p>
                  </div>
                  <Switch
                    checked={formData.downloadRestrictions}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, downloadRestrictions: checked }))}
                  />
                </div>

                <Alert className="border-blue-200 bg-blue-50">
                  <Info className="h-4 w-4 text-blue-600" />
                  <AlertDescription className="text-blue-800">
                    Child safety features help ensure compliance with child protection policies and provide 
                    additional security for events involving minors.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
          )}

          {/* Save Button */}
          <div className="flex justify-end space-x-4">
            <Button
              variant="outline"
              onClick={() => setIsEditing(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={updateProtectionMutation.isPending}
              className="bg-[#F39C12] hover:bg-[#E67E22] text-white"
            >
              {updateProtectionMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Saving...
                </>
              ) : (
                <>
                  <Shield className="h-4 w-4 mr-2" />
                  Save Protection Settings
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Current Settings Summary (when not editing) */}
      {!isEditing && protectionSettings?.isProtected && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl text-[#2C3E50]">Current Protection Settings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="flex items-center space-x-2">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <span className="text-sm">
                  {protectionSettings.requiresPassword ? 'Password Required' : 'No Password'}
                </span>
              </div>
              
              <div className="flex items-center space-x-2">
                <Badge className={getPasswordStrengthColor(protectionSettings.passwordStrength)}>
                  {protectionSettings.passwordStrength} Security
                </Badge>
              </div>
              
              <div className="flex items-center space-x-2">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <span className="text-sm">{protectionSettings.accessLevel} Access</span>
              </div>
              
              {isSchoolEvent && protectionSettings.parentalConsent && (
                <div className="flex items-center space-x-2">
                  <CheckCircle className="h-4 w-4 text-blue-600" />
                  <span className="text-sm">Parental Consent</span>
                </div>
              )}
              
              {isSchoolEvent && protectionSettings.downloadRestrictions && (
                <div className="flex items-center space-x-2">
                  <CheckCircle className="h-4 w-4 text-blue-600" />
                  <span className="text-sm">Download Restricted</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}