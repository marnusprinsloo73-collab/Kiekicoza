import { Link } from "wouter";
import { Facebook, Instagram } from "lucide-react";
import logoImageWhite from "@assets/kieki-logo-white.png";

export function Footer() {
  return (
    <footer className="bg-[#2C3E50] text-white py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-1 gap-8">
          {/* Brand */}
          <div>
            <img 
              src={logoImageWhite}
              alt="Kieki Logo"
              className="h-20 w-auto mb-4"
            />
            <p className="text-gray-300 mb-4">
              The ultimate platform for event photographers to showcase and sell their work.
            </p>
            <div className="flex space-x-4">
              <a
                href="https://www.facebook.com/people/Kieki/61578308913017/?mibextid=wwXIfr&rdid=zTcVEdYxXefJPEpM&share_url=https%3A%2F%2Fwww.facebook.com%2Fshare%2F19s2EhD66t%2F%3Fmibextid%3DwwXIfr"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-300 hover:text-[#F39C12] transition-colors"
                aria-label="Facebook"
              >
                <Facebook className="w-5 h-5" />
              </a>
              <a
                href="https://www.instagram.com/kieki_official/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-300 hover:text-[#F39C12] transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="w-5 h-5" />
              </a>
            </div>
          </div>

          {/* For Photographers */}
          <div className="hidden">
            <h4 className="font-semibold mb-4">For Photographers</h4>
            <ul className="space-y-2 text-gray-300">
              <li>
                <Link href="/auth" className="hover:text-[#F39C12] transition-colors">
                  Start Selling
                </Link>
              </li>
              <li>
                <a href="#" className="hover:text-[#F39C12] transition-colors">
                  Pricing Guide
                </a>
              </li>
              <li>
                <a href="#" className="hover:text-[#F39C12] transition-colors">
                  Success Stories
                </a>
              </li>
              <li>
                <Link href="/events" className="hover:text-[#F39C12] transition-colors">
                  Resources
                </Link>
              </li>
            </ul>
          </div>

          {/* For Buyers */}
          <div className="hidden">
            <h4 className="font-semibold mb-4">For Buyers</h4>
            <ul className="space-y-2 text-gray-300">
              <li>
                <Link href="/events" className="hover:text-[#F39C12] transition-colors">
                  Browse Events
                </Link>
              </li>
              <li>
                <Link href="/events" className="hover:text-[#F39C12] transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/events" className="hover:text-[#F39C12] transition-colors">
                  Print Services
                </Link>
              </li>
              <li>
                <Link href="/events" className="hover:text-[#F39C12] transition-colors">
                  Gift Cards
                </Link>
              </li>
            </ul>
          </div>

          {/* Support */}
          <div className="hidden">
            <h4 className="font-semibold mb-4">Support</h4>
            <ul className="space-y-2 text-gray-300">
              <li>
                <Link href="/events" className="hover:text-[#F39C12] transition-colors">
                  Help Center
                </Link>
              </li>
              <li>
                <Link href="/events" className="hover:text-[#F39C12] transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/events" className="hover:text-[#F39C12] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/events" className="hover:text-[#F39C12] transition-colors">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-700 mt-8 pt-8 text-center text-gray-300">
          <p>&copy; 2024 Kieki. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
