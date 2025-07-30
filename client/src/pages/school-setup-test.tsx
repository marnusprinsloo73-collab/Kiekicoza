import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SchoolOnboarding } from "@/components/school-onboarding";
import { SchoolDashboard } from "@/components/school-dashboard-enhanced";
import { School, User, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

export default function SchoolSetupTest() {
  const [, setLocation] = useLocation();
  const [currentView, setCurrentView] = useState<'menu' | 'onboarding' | 'dashboard'>('menu');

  // Mock school user for testing
  const mockUser = {
    id: 1,
    email: "test@testschool.edu",
    role: "school",
    firstName: "School",
    lastName: "Admin"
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
                School Account Setup - Testing Area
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
                  School Account System - Phase 1 & 2 Complete
                </CardTitle>
                <p className="text-[#6C757D] text-lg mt-2">
                  Test the comprehensive school management system with enhanced onboarding, admin dashboard, and multi-admin support
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Onboarding Test */}
                  <Card className="border-2 border-[#F39C12]">
                    <CardHeader>
                      <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                        <School className="h-6 w-6 mr-2 text-[#F39C12]" />
                        School Onboarding
                      </CardTitle>
                      <p className="text-[#6C757D]">
                        Test the complete 3-step setup process
                      </p>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3 mb-4">
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Step 1: Profile setup with email verification
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Step 2: Hero image uploads (up to 10)
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Step 3: Page customization with colors
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Required vs optional field indicators
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Real-time completion percentage
                        </div>
                      </div>
                      
                      <Button 
                        onClick={() => setCurrentView('onboarding')}
                        className="w-full bg-[#F39C12] hover:bg-[#E67E22] text-white"
                      >
                        Test Onboarding Process
                      </Button>
                    </CardContent>
                  </Card>

                  {/* Dashboard Test */}
                  <Card className="border-2 border-[#1e3a8a]">
                    <CardHeader>
                      <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                        <User className="h-6 w-6 mr-2 text-[#1e3a8a]" />
                        School Dashboard
                      </CardTitle>
                      <p className="text-[#6C757D]">
                        Test the complete school management interface
                      </p>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3 mb-4">
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Profile completion tracking
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Analytics dashboard with event tracking
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Photo approval workflow management
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Multi-admin support with role permissions
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Admin invitation system with email notifications
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Activity logging for all admin actions
                        </div>
                      </div>
                      
                      <Button 
                        onClick={() => setCurrentView('dashboard')}
                        className="w-full bg-[#1e3a8a] hover:bg-[#1e40af] text-white"
                      >
                        Test School Dashboard
                      </Button>
                    </CardContent>
                  </Card>
                </div>

                {/* Phase 1 & 2 Feature Summary */}
                <Card className="mt-8 bg-green-50 border-green-200">
                  <CardHeader>
                    <CardTitle className="text-xl text-green-800">
                      🎉 Phase 1 & 2 Implementation Complete
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div>
                        <h4 className="font-semibold text-green-800 mb-2">Phase 1: Complete Account Setup</h4>
                        <ul className="text-sm text-green-700 space-y-1">
                          <li>• Step-by-step profile completion wizard</li>
                          <li>• Progress tracking with completion percentage</li>
                          <li>• Email verification for school accounts</li>
                          <li>• Hero image upload (up to 10 rotating images)</li>
                          <li>• Custom school colors and branding</li>
                          <li>• About section and contact management</li>
                        </ul>
                      </div>
                      
                      <div>
                        <h4 className="font-semibold text-green-800 mb-2">Phase 2: Enhanced Management</h4>
                        <ul className="text-sm text-green-700 space-y-1">
                          <li>• Administrative dashboard with analytics</li>
                          <li>• Multi-admin support with role permissions</li>
                          <li>• Admin invitation system via email</li>
                          <li>• Photo approval workflow management</li>
                          <li>• Activity logging for admin actions</li>
                          <li>• Event management tools</li>
                        </ul>
                      </div>
                      
                      <div>
                        <h4 className="font-semibold text-green-800 mb-2">Role-Based Permissions</h4>
                        <ul className="text-sm text-green-700 space-y-1">
                          <li>• <strong>Admin:</strong> Full access to events and photos</li>
                          <li>• <strong>Editor:</strong> Content editing and photo approval</li>
                          <li>• <strong>Viewer:</strong> Read-only analytics access</li>
                          <li>• Secure invitation and removal system</li>
                          <li>• Comprehensive activity tracking</li>
                        </ul>
                      </div>
                    </div>
                    
                    <div className="mt-4 p-3 bg-white rounded-lg border border-green-200">
                      <p className="text-sm text-green-700">
                        <strong>Ready for Phase 3:</strong> Parent/Student Features with download codes, 
                        family galleries, and enhanced communication tools.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </CardContent>
            </Card>
          </div>
        )}

        {currentView === 'onboarding' && (
          <div>
            <Button 
              onClick={() => setCurrentView('menu')}
              variant="outline"
              className="mb-6"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Menu
            </Button>
            <SchoolOnboarding onComplete={() => setCurrentView('dashboard')} />
          </div>
        )}

        {currentView === 'dashboard' && (
          <div>
            <Button 
              onClick={() => setCurrentView('menu')}
              variant="outline"
              className="mb-6"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Menu
            </Button>
            <SchoolDashboard user={mockUser} />
          </div>
        )}
      </div>
    </div>
  );
}