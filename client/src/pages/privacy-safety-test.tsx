import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EventPasswordProtection } from "@/components/event-password-protection";
import { Shield, Lock, Users, ArrowLeft, AlertTriangle, Key, Eye } from "lucide-react";
import { useLocation } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function PrivacySafetyTest() {
  const [, setLocation] = useLocation();
  const [currentView, setCurrentView] = useState<'menu' | 'protection' | 'verification'>('menu');
  const [testEventId, setTestEventId] = useState("26");
  const [isSchoolEvent, setIsSchoolEvent] = useState(true);
  const [testPassword, setTestPassword] = useState("");

  const handleTestPasswordAccess = async () => {
    try {
      const response = await fetch(`/api/events/${testEventId}/verify-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          password: testPassword,
          userEmail: "parent@example.com"
        })
      });
      
      const result = await response.json();
      
      if (response.ok) {
        alert(`Access granted! Restrictions: ${JSON.stringify(result.restrictions, null, 2)}`);
      } else {
        alert(`Access denied: ${result.error}`);
      }
    } catch (error) {
      alert(`Error testing password: ${error}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setLocation('/')}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
              <h1 className="text-2xl font-bold text-[#2C3E50]">
                Privacy & Safety Features - Enhanced Event Protection
              </h1>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentView === 'menu' && (
          <div className="max-w-4xl mx-auto">
            <Card>
              <CardHeader className="text-center">
                <CardTitle className="text-3xl text-[#2C3E50]">
                  Enhanced Privacy & Safety Features
                </CardTitle>
                <p className="text-[#6C757D] text-lg mt-2">
                  Test comprehensive event protection with advanced password security, child safety features, and access controls
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Password Protection */}
                  <Card className="border-2 border-[#dc3545]">
                    <CardHeader>
                      <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                        <Lock className="h-6 w-6 mr-2 text-[#dc3545]" />
                        Enhanced Password Protection
                      </CardTitle>
                      <p className="text-[#6C757D]">
                        Advanced security with multiple strength levels and access controls
                      </p>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3 mb-4">
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Three-tier password strength system (Weak, Medium, Strong)
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Automatic secure password generation
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Failed attempt tracking with auto-lockout
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Domain-restricted access for organizations
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Custom access messages and timeouts
                        </div>
                      </div>
                      
                      <Button 
                        onClick={() => setCurrentView('protection')}
                        className="w-full bg-[#dc3545] hover:bg-[#c82333] text-white"
                      >
                        Configure Event Protection
                      </Button>
                    </CardContent>
                  </Card>

                  {/* Child Safety Features */}
                  <Card className="border-2 border-[#007bff]">
                    <CardHeader>
                      <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                        <Users className="h-6 w-6 mr-2 text-[#007bff]" />
                        Child Safety & Privacy
                      </CardTitle>
                      <p className="text-[#6C757D]">
                        Specialized protections for school events involving minors
                      </p>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3 mb-4">
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Parental consent requirements for photo access
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Age verification for adult users
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Download restrictions to prevent sharing
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Enhanced privacy controls for educational institutions
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Compliance with child protection policies
                        </div>
                      </div>
                      
                      <Button 
                        onClick={() => setCurrentView('verification')}
                        className="w-full bg-[#007bff] hover:bg-[#0056b3] text-white"
                      >
                        Test Access Verification
                      </Button>
                    </CardContent>
                  </Card>
                </div>

                {/* Test Configuration */}
                <Card className="mt-8 bg-blue-50 border-blue-200">
                  <CardHeader>
                    <CardTitle className="text-xl text-blue-800">
                      ⚙️ Test Configuration
                    </CardTitle>
                    <p className="text-blue-700">
                      Configure test parameters for protection features
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <Label htmlFor="testEventId">Test Event ID</Label>
                        <Input
                          id="testEventId"
                          value={testEventId}
                          onChange={(e) => setTestEventId(e.target.value)}
                          placeholder="26"
                          className="mt-1"
                        />
                      </div>
                      
                      <div>
                        <Label>Event Type</Label>
                        <div className="mt-1 flex space-x-4">
                          <Button
                            variant={isSchoolEvent ? "default" : "outline"}
                            size="sm"
                            onClick={() => setIsSchoolEvent(true)}
                          >
                            School Event
                          </Button>
                          <Button
                            variant={!isSchoolEvent ? "default" : "outline"}
                            size="sm"
                            onClick={() => setIsSchoolEvent(false)}
                          >
                            Regular Event
                          </Button>
                        </div>
                      </div>
                      
                      <div>
                        <Label htmlFor="testPassword">Test Password</Label>
                        <Input
                          id="testPassword"
                          type="password"
                          value={testPassword}
                          onChange={(e) => setTestPassword(e.target.value)}
                          placeholder="Enter test password"
                          className="mt-1"
                        />
                      </div>
                    </div>
                    
                    <div className="mt-4">
                      <Button 
                        onClick={handleTestPasswordAccess}
                        disabled={!testPassword}
                        className="bg-green-600 hover:bg-green-700 text-white"
                      >
                        <Key className="h-4 w-4 mr-2" />
                        Test Password Access
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Security Features Overview */}
                <Card className="mt-8 bg-green-50 border-green-200">
                  <CardHeader>
                    <CardTitle className="text-xl text-green-800">
                      🛡️ Privacy & Safety Implementation Complete
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div>
                        <h4 className="font-semibold text-green-800 mb-2">Password Security</h4>
                        <ul className="text-sm text-green-700 space-y-1">
                          <li>• Three-tier strength system (6-12+ characters)</li>
                          <li>• Automatic secure password generation</li>
                          <li>• Failed attempt tracking and lockout</li>
                          <li>• Session-based access with expiration</li>
                          <li>• Configurable access timeouts</li>
                        </ul>
                      </div>
                      
                      <div>
                        <h4 className="font-semibold text-green-800 mb-2">Access Controls</h4>
                        <ul className="text-sm text-green-700 space-y-1">
                          <li>• Public, restricted, and private access levels</li>
                          <li>• Domain-based email restrictions</li>
                          <li>• Custom access messages</li>
                          <li>• Guest access configuration</li>
                          <li>• Rate limiting and security monitoring</li>
                        </ul>
                      </div>
                      
                      <div>
                        <h4 className="font-semibold text-green-800 mb-2">Child Safety Features</h4>
                        <ul className="text-sm text-green-700 space-y-1">
                          <li>• Parental consent requirements</li>
                          <li>• Age verification for adult users</li>
                          <li>• Download restrictions and sharing controls</li>
                          <li>• Enhanced privacy for school events</li>
                          <li>• Compliance with child protection policies</li>
                        </ul>
                      </div>
                    </div>
                    
                    <Alert className="mt-4 border-green-200 bg-white">
                      <Shield className="h-4 w-4 text-green-600" />
                      <AlertDescription className="text-green-800">
                        <strong>Security Best Practices:</strong> All passwords are hashed with bcrypt, 
                        sessions are rate-limited, and child safety features are automatically enabled 
                        for school events to ensure compliance with privacy regulations.
                      </AlertDescription>
                    </Alert>
                  </CardContent>
                </Card>
              </CardContent>
            </Card>
          </div>
        )}

        {currentView === 'protection' && (
          <div>
            <Button 
              onClick={() => setCurrentView('menu')}
              variant="outline"
              className="mb-6"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Menu
            </Button>
            <EventPasswordProtection 
              eventId={parseInt(testEventId)} 
              isSchoolEvent={isSchoolEvent}
              onProtectionUpdate={(settings) => {
                console.log("Protection settings updated:", settings);
              }}
            />
          </div>
        )}

        {currentView === 'verification' && (
          <div>
            <Button 
              onClick={() => setCurrentView('menu')}
              variant="outline"
              className="mb-6"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Menu
            </Button>
            
            <Card>
              <CardHeader>
                <CardTitle className="text-2xl text-[#2C3E50]">Access Verification Testing</CardTitle>
                <p className="text-[#6C757D]">Test the complete event access and verification workflow</p>
              </CardHeader>
              <CardContent className="space-y-6">
                <Alert className="border-blue-200 bg-blue-50">
                  <AlertTriangle className="h-4 w-4 text-blue-600" />
                  <AlertDescription className="text-blue-800">
                    <strong>Testing Instructions:</strong> First configure protection settings, then test password access using the verification tools below.
                  </AlertDescription>
                </Alert>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-medium text-[#2C3E50] mb-2">Password Strength Levels</h4>
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2">
                        <Badge className="bg-red-100 text-red-800">Weak</Badge>
                        <span className="text-sm">6+ characters, basic security</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge className="bg-yellow-100 text-yellow-800">Medium</Badge>
                        <span className="text-sm">8+ characters with letters and numbers</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge className="bg-green-100 text-green-800">Strong</Badge>
                        <span className="text-sm">12+ characters with symbols and mixed case</span>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="font-medium text-[#2C3E50] mb-2">Security Features</h4>
                    <ul className="text-sm text-[#6C757D] space-y-1">
                      <li>• Rate limiting (3-10 attempts before lockout)</li>
                      <li>• Session expiration (1 hour to 1 week)</li>
                      <li>• Domain restrictions for organizations</li>
                      <li>• Child safety compliance for schools</li>
                    </ul>
                  </div>
                </div>
                
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-medium text-[#2C3E50] mb-2">Verification Workflow</h4>
                  <ol className="text-sm text-[#6C757D] space-y-1 list-decimal list-inside">
                    <li>User accesses protected event page</li>
                    <li>System checks protection settings and access status</li>
                    <li>If password required, user enters password</li>
                    <li>System validates password and checks domain restrictions</li>
                    <li>If valid, access is granted with session tracking</li>
                    <li>Additional child safety checks if applicable</li>
                  </ol>
                </div>
                
                <Button 
                  onClick={() => setCurrentView('protection')}
                  className="w-full bg-[#F39C12] hover:bg-[#E67E22] text-white"
                >
                  <Shield className="h-4 w-4 mr-2" />
                  Configure Protection Settings
                </Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}