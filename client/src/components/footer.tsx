import { Link } from "wouter";
import { Facebook, Instagram } from "lucide-react";
import logoImageWhite from "@assets/kieki-logo-white.png";

export function Footer() {
  return (
    <footer className="bg-[#2C3E50] text-white py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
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

          {/* Legal Links */}
          <div className="flex flex-col sm:flex-row gap-4 sm:gap-8 text-center sm:text-left">
            <Link href="/legal" className="text-gray-300 hover:text-[#F39C12] transition-colors">
              Terms & Conditions
            </Link>
            <Link href="/legal" className="text-gray-300 hover:text-[#F39C12] transition-colors">
              Privacy Policy
            </Link>
            <a href="mailto:support@kieki.co.za" className="text-gray-300 hover:text-[#F39C12] transition-colors">
              Contact Support
            </a>
          </div>
        </div>

        <div className="border-t border-gray-700 mt-8 pt-8 text-center text-gray-300">
          <p>&copy; 2024 Kieki. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
