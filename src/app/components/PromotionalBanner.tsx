'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { usePremiumModal } from './PremiumModalContext';

interface AdminSettings {
  promotionalMessage: string;
  isPromotionActive: boolean;
}

export default function PromotionalBanner() {
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [isVisible, setIsVisible] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const { data: session } = useSession();
  const { showModal } = usePremiumModal();
  const router = useRouter();

  // Fetch settings from API
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await fetch('/api/admin/settings');
        if (response.ok) {
          const data = await response.json();
          setSettings({
            promotionalMessage: data.settings?.promotionalMessage || 'Limited Time Offer: All Exams Test Series for 1 Year @ ₹0',
            isPromotionActive: data.settings?.isPromotionActive ?? false
          });
        } else {
          // Fallback to default if API fails
          setSettings({
            promotionalMessage: 'Limited Time Offer: All Exams Test Series for 1 Year @ ₹0',
            isPromotionActive: false
          });
        }
      } catch (error) {
        console.error('Error fetching promotional settings:', error);
        // Fallback to default if API fails
        setSettings({
          promotionalMessage: 'Limited Time Offer: All Exams Test Series for 1 Year @ ₹0',
          isPromotionActive: false
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchSettings();
  }, []);

  const handleClose = () => {
    setIsVisible(false);
  };

  const handleClaimClick = () => {
    if (!session) {
      // Redirect to signup if not logged in
      router.push('/auth/signup');
    } else {
      // Show premium modal if logged in
      showModal();
    }
  };

  // @ts-expect-error - NextAuth session type
  const isPremium = session?.user?.isPremium;

  // Don't show banner if loading, settings not loaded, promotion not active, user closed it, or user is premium
  if (isLoading || !settings || !settings.isPromotionActive || !isVisible || isPremium) {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white py-3 px-4 relative">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
          {/* Main content - stacks vertically on mobile, horizontal on desktop */}
          <div className="flex-1 w-full sm:w-auto">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4">
              {/* Badge and message group */}
              <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3 text-center sm:text-left w-full sm:w-auto">
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-white bg-opacity-20 text-white whitespace-nowrap">
                  🎉 LIMITED OFFER
                </span>
                <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2">
                  <p className="text-xs sm:text-sm md:text-base font-medium">
                    {settings.promotionalMessage}
                  </p>
                  <span className="line-through text-blue-200 text-sm sm:text-base">₹499</span>
                </div>
              </div>

              {/* Claim button */}
              <button
                onClick={handleClaimClick}
                className="w-full sm:w-auto px-4 py-1.5 bg-white text-blue-600 rounded-lg font-bold shadow-medium hover:shadow-strong hover:scale-105 transition-all duration-200 text-sm tracking-wide border-2 border-white whitespace-nowrap"
              >
                Claim Now →
              </button>
            </div>
          </div>

          {/* Close button - positioned absolutely on mobile for better UX */}
          <button
            onClick={handleClose}
            className="absolute top-2 right-2 sm:relative sm:top-auto sm:right-auto flex-shrink-0 text-white hover:text-gray-200 transition-colors"
            aria-label="Close banner"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}