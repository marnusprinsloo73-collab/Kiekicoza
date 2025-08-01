import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Eye, EyeOff, User, Camera, GraduationCap } from "lucide-react";

export default function Auth() {
  const [, setLocation] = useLocation();
  const { login, register } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  // Download helper function for automatic downloads after registration
  const downloadFile = async (url: string, filename: string) => {
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Cache-Control': 'no-cache' }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.status}`);
      }
      
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      link.style.display = 'none';
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Download error:', error);
      // Fallback to direct link
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  // Get redirect URL from query parameters
  const getRedirectUrl = () => {
    const params = new URLSearchParams(window.location.search);
    const redirect = params.get('redirect');
    
    // Only redirect to specific URLs for collaboration invites or critical flows
    if (redirect && (redirect.includes('accept-invite') || redirect.includes('collaboration'))) {
      return redirect;
    }
    
    // Check for stored redirect URL for signup flow with downloads
    const storedRedirect = localStorage.getItem('kieki_signup_redirect');
    if (storedRedirect) {
      localStorage.removeItem('kieki_signup_redirect');
      return storedRedirect;
    }
    
    // Always redirect to dashboard for normal logins
    return '/dashboard';
  };

  const [loginData, setLoginData] = useState({
    email: "",
    password: ""
  });

  const [currentStep, setCurrentStep] = useState(1);
  const [registerData, setRegisterData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    firstName: "",
    lastName: "",
    role: "",
    schoolName: "",
    schoolCode: ""
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const user = await login(loginData.email, loginData.password);
      toast({
        title: "Success",
        description: "Successfully logged in!",
        variant: "success"
      });
      
      // Check for pending download after login
      await handlePostAuthDownload();
      
      // Show redirecting state
      setIsRedirecting(true);
      
      // Show success feedback briefly before redirect
      await new Promise(resolve => setTimeout(resolve, 800));
      
      // Redirect to dashboard (or specific redirect URL for invites)
      const redirectUrl = getRedirectUrl();
      setLocation(redirectUrl);
    } catch (error) {
      toast({
        title: "Error",
        description: "Invalid email or password",
        variant: "destructive"
      });
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (registerData.password !== registerData.confirmPassword) {
      toast({
        title: "Error",
        description: "Passwords do not match",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);

    try {
      await register({
        email: registerData.email,
        password: registerData.password,
        firstName: registerData.firstName,
        lastName: registerData.lastName,
        role: registerData.role
      });
      toast({
        title: "Success",
        description: "Account created successfully!",
        variant: "success"
      });
      
      // Check for pending download after registration
      await handlePostAuthDownload();
      
      // Show redirecting state
      setIsRedirecting(true);
      
      // Show success feedback briefly before redirect
      await new Promise(resolve => setTimeout(resolve, 800));
      
      // Redirect to intended page or dashboard
      const redirectUrl = getRedirectUrl();
      setLocation(redirectUrl);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create account",
        variant: "destructive"
      });
      setIsLoading(false);
      setIsRedirecting(false);
    }
  };

  // Handle pending download after authentication
  const handlePostAuthDownload = async () => {
    const pendingDownloadStr = localStorage.getItem('kieki_pending_download');
    if (pendingDownloadStr) {
      try {
        const pendingDownload = JSON.parse(pendingDownloadStr);
        await downloadFile(pendingDownload.url, pendingDownload.filename);
        
        toast({
          title: "Download Started",
          description: `${pendingDownload.photoTitle || 'Your free photo'} is downloading`,
          variant: "success"
        });
        
        // Clear the pending download
        localStorage.removeItem('kieki_pending_download');
      } catch (error) {
        console.error('Error processing pending download:', error);
      }
    }
  };

  // Check if coming from collaboration invite or signup flow
  const isFromCollaborationInvite = window.location.search.includes('accept-invite');
  const isSignupRedirect = window.location.search.includes('redirect=true');
  
  // Check for default tab based on URL parameters
  const getDefaultTab = () => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    return mode === 'signup' ? 'register' : 'login';
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] px-4 py-8">
      <Card className="w-full max-w-md mx-auto shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold text-[#2C3E50]">
            Welcome to Kieki
          </CardTitle>
          <CardDescription>
            {isFromCollaborationInvite ? (
              <div className="mt-2 p-3 bg-[#F39C12]/10 rounded-lg text-sm">
                <p className="font-semibold text-[#F39C12]">Collaboration Invitation</p>
                <p className="text-[#2C3E50] mt-1">Please sign in with the email address that received the invitation</p>
              </div>
            ) : isSignupRedirect ? (
              <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg text-sm">
                <p className="font-semibold text-green-600">Free Download Pending</p>
                <p className="text-[#2C3E50] mt-1">Create your account to automatically download your free photo</p>
              </div>
            ) : (
              "Sign in to your account or create a new one"
            )}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Tabs defaultValue={getDefaultTab()} className="space-y-4">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Sign In</TabsTrigger>
              <TabsTrigger value="register">Sign Up</TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="space-y-4">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email">Email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    placeholder="Enter your email"
                    value={loginData.email}
                    onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="login-password">Password</Label>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showLoginPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={loginData.password}
                      onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                      required
                      className="pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                    >
                      {showLoginPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                <Button 
                  type="submit" 
                  className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90"
                  disabled={isLoading}
                >
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isRedirecting ? "Redirecting to Dashboard..." : "Sign In"}
                </Button>
                
                <div className="text-center">
                  <Button
                    type="button"
                    variant="link"
                    className="text-sm text-[#F39C12] hover:text-[#F39C12]/80 p-0 h-auto"
                    onClick={() => setLocation('/forgot-password')}
                  >
                    Forgot your password?
                  </Button>
                </div>
              </form>
            </TabsContent>

            <TabsContent value="register" className="space-y-4">
              {currentStep === 1 ? (
                <div className="space-y-6">
                  <div className="text-center space-y-2">
                    <h3 className="text-lg font-semibold text-[#2C3E50]">Choose Your Account Type</h3>
                    <p className="text-sm text-[#6C757D]">Select the option that best describes you</p>
                  </div>
                  
                  <div className="space-y-3">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full h-auto p-4 text-left border-2 hover:border-[#F39C12] hover:bg-[#F39C12]/5"
                      onClick={() => {
                        setRegisterData({ ...registerData, role: "customer" });
                        setCurrentStep(2);
                      }}
                    >
                      <div className="flex items-start space-x-3">
                        <div className="flex-shrink-0 mt-1">
                          <User className="h-6 w-6 text-[#F39C12]" />
                        </div>
                        <div>
                          <div className="font-medium text-[#2C3E50]">Customer</div>
                          <div className="text-sm text-[#6C757D]">Browse and purchase photos from events</div>
                        </div>
                      </div>
                    </Button>
                    
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full h-auto p-4 text-left border-2 hover:border-[#F39C12] hover:bg-[#F39C12]/5"
                      onClick={() => {
                        setRegisterData({ ...registerData, role: "photographer" });
                        setCurrentStep(2);
                      }}
                    >
                      <div className="flex items-start space-x-3">
                        <div className="flex-shrink-0 mt-1">
                          <Camera className="h-6 w-6 text-[#F39C12]" />
                        </div>
                        <div>
                          <div className="font-medium text-[#2C3E50]">Photographer</div>
                          <div className="text-sm text-[#6C757D]">Upload and sell photos from your events</div>
                        </div>
                      </div>
                    </Button>
                    
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full h-auto p-4 text-left border-2 hover:border-[#F39C12] hover:bg-[#F39C12]/5"
                      onClick={() => {
                        setRegisterData({ ...registerData, role: "school" });
                        setCurrentStep(2);
                      }}
                    >
                      <div className="flex items-start space-x-3">
                        <div className="flex-shrink-0 mt-1">
                          <GraduationCap className="h-6 w-6 text-[#F39C12]" />
                        </div>
                        <div>
                          <div className="font-medium text-[#2C3E50]">School Account</div>
                          <div className="text-sm text-[#6C757D]">Manage school events and photo access</div>
                        </div>
                      </div>
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRegister} className="space-y-4">
                  <div className="flex items-center justify-between mb-4">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setCurrentStep(1)}
                      className="text-[#F39C12] hover:text-[#F39C12]/80"
                    >
                      ← Back
                    </Button>
                    <div className="text-sm text-[#6C757D]">
                      {registerData.role === "customer" && "Customer Registration"}
                      {registerData.role === "photographer" && "Photographer Registration"}
                      {registerData.role === "school" && "School Registration"}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="register-firstName">First Name</Label>
                      <Input
                        id="register-firstName"
                        placeholder="John"
                        value={registerData.firstName}
                        onChange={(e) => setRegisterData({ ...registerData, firstName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="register-lastName">Last Name</Label>
                      <Input
                        id="register-lastName"
                        placeholder="Doe"
                        value={registerData.lastName}
                        onChange={(e) => setRegisterData({ ...registerData, lastName: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="register-email">Email</Label>
                    <Input
                      id="register-email"
                      type="email"
                      placeholder="john@example.com"
                      value={registerData.email}
                      onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                      required
                    />
                  </div>

                  {/* School Name field only for schools */}
                  {registerData.role === "school" && (
                    <div className="space-y-2">
                      <Label htmlFor="register-schoolName">School Name</Label>
                      <Input
                        id="register-schoolName"
                        placeholder="Your School Name"
                        value={registerData.schoolName}
                        onChange={(e) => setRegisterData({ ...registerData, schoolName: e.target.value })}
                        required
                      />
                    </div>
                  )}

                  {/* School Code field for school accounts */}
                  {registerData.role === "school" && (
                    <div className="space-y-2">
                      <Label htmlFor="register-schoolCode">School Code</Label>
                      <Input
                        id="register-schoolCode"
                        placeholder="e.g., OMS, HTS, ABC"
                        value={registerData.schoolCode}
                        onChange={(e) => setRegisterData({ ...registerData, schoolCode: e.target.value.toUpperCase() })}
                        required
                        className="uppercase"
                      />
                      <p className="text-xs text-gray-500">
                        This will be used in your school page URL: kieki.co.za/schools/{registerData.schoolCode.toLowerCase() || 'your-code'}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="register-password">Password</Label>
                    <div className="relative">
                      <Input
                        id="register-password"
                        type={showRegisterPassword ? "text" : "password"}
                        placeholder="Create a password"
                        value={registerData.password}
                        onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                        required
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                      >
                        {showRegisterPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="register-confirmPassword">Confirm Password</Label>
                    <div className="relative">
                      <Input
                        id="register-confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        placeholder="Confirm your password"
                        value={registerData.confirmPassword}
                        onChange={(e) => setRegisterData({ ...registerData, confirmPassword: e.target.value })}
                        required
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <Button 
                    type="submit" 
                    className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90"
                    disabled={isLoading}
                  >
                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Create Account
                  </Button>
                </form>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}