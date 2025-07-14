import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { useEffect } from "react";

export default function Dashboard() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isAuthenticated) {
      setLocation("/login");
    }
  }, [isAuthenticated, setLocation]);

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-[#2C3E50] mb-2">
              Photographer Dashboard
            </h1>
            <p className="text-[#6C757D]">
              Welcome back, {user?.firstName || user?.email}!
            </p>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">Total Events</h3>
            <p className="text-3xl font-bold text-[#F39C12]">0</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">Total Photos</h3>
            <p className="text-3xl font-bold text-[#F39C12]">0</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">Photos Sold</h3>
            <p className="text-3xl font-bold text-[#F39C12]">0</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">Revenue</h3>
            <p className="text-3xl font-bold text-[#F39C12]">R0</p>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow">
          <div className="p-6">
            <h2 className="text-xl font-semibold text-[#2C3E50] mb-4">Recent Activity</h2>
            <div className="text-center py-8">
              <p className="text-[#6C757D]">No recent activity</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}