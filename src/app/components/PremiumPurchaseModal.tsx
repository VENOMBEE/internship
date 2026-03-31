'use client';

import { useState, useEffect } from 'react';
import { signOut, useSession } from 'next-auth/react';
import { motion, AnimatePresence } from 'framer-motion';

interface PremiumPurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface PremiumConfig {
  subscriptionDurationDays: number;
  originalPrice: number;
  discountPercentage: number;
  couponCode: string;
  isActive: boolean;
}

interface UserSubscriptionStatus {
  isPremium: boolean;
  hasUsedFreeTrial: boolean;
}

export default function PremiumPurchaseModal({ isOpen, onClose }: PremiumPurchaseModalProps) {
  const { data: session } = useSession();
  const [couponCode, setCouponCode] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [config, setConfig] = useState<PremiumConfig | null>(null);
  const [userStatus, setUserStatus] = useState<UserSubscriptionStatus>({ isPremium: false, hasUsedFreeTrial: false });
  const [couponDetails, setCouponDetails] = useState<{ type: string; value: number } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  // Default launch coupon - hardcoded fallback if API fails
  const LAUNCH_COUPON = 'LAUNCH2026';

  useEffect(() => {
    if (isOpen) {
      fetchData();
    }
  }, [isOpen]);

  const fetchData = async () => {
    try {
      // Fetch Config
      const configRes = await fetch('/api/admin/premium-config');
      if (configRes.ok) {
        const data = await configRes.json();
        setConfig(data.config);
      }

      // Fetch User Status
      const statusRes = await fetch('/api/user/subscription');
      if (statusRes.ok) {
        const data = await statusRes.json();
        setUserStatus(data.user);

        // Auto-apply launch coupon if eligible and not used
        if (!data.user.hasUsedFreeTrial && !data.user.isPremium) {
          // We don't auto-validate here to avoid spamming API on load
        }
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const applyCoupon = async (codeOverride?: string) => {
    // If called via event handler, codeOverride might be the event object, so check type
    const actualCode = (typeof codeOverride === 'string') ? codeOverride : couponCode;

    if (typeof codeOverride === 'string') {
      setCouponCode(codeOverride);
    }

    setErrorMessage('');

    if (!actualCode || actualCode.trim().length < 3) {
      setErrorMessage('Invalid coupon code');
      return;
    }

    setIsValidating(true);
    try {
      const res = await fetch('/api/validate-coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: actualCode })
      });

      const data = await res.json();

      if (res.ok && data.valid) {
        setCouponDetails({
          type: data.coupon.discountType,
          value: data.coupon.discountValue
        });
        setCouponApplied(true);
      } else {
        setErrorMessage(data.error || 'Invalid coupon');
        setCouponApplied(false);
        setCouponDetails(null);
      }
    } catch (error) {
      setErrorMessage('Validation failed. Try again.');
      setCouponApplied(false);
    } finally {
      setIsValidating(false);
    }
  };

  const removeCoupon = () => {
    setCouponApplied(false);
    setCouponCode('');
    setErrorMessage('');
    setCouponDetails(null);
  };

  const getFinalPrice = () => {
    if (!config) return 499;

    // Use validated coupon details if available
    if (couponApplied && couponDetails) {
      if (couponDetails.type === 'FREE') return 0;
      if (couponDetails.type === 'PERCENTAGE') {
        return Math.max(0, config.originalPrice * (1 - couponDetails.value / 100));
      }
      if (couponDetails.type === 'FIXED') {
        return Math.max(0, config.originalPrice - couponDetails.value);
      }
    }

    // Legacy fallback
    if (couponApplied && couponCode === LAUNCH_COUPON) return 0;
    if (couponApplied && config.couponCode && couponCode === config.couponCode) {
      return config.originalPrice * (1 - config.discountPercentage / 100);
    }

    return config.originalPrice;
  };

  const handlePayment = async () => {
    if (!config) return;
    setErrorMessage('');

    // Only allow payment if coupon is applied for free offer
    // or if we integrate razorpay later
    if (getFinalPrice() > 0) {
      alert('Payment integration pending. Please use a valid free coupon for now.');
      return;
    }

    setIsProcessing(true);

    try {
      const response = await fetch('/api/user/subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          couponCode: couponApplied ? couponCode : null,
          paymentDetails: {
            amount: getFinalPrice(),
            currency: 'INR'
          }
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setIsSuccess(true);
        setShowConfetti(true);

        setTimeout(() => {
          setCountdown(5);
          const countdownInterval = setInterval(() => {
            setCountdown((prev) => {
              if (prev <= 1) {
                clearInterval(countdownInterval);
                signOut({
                  callbackUrl: '/auth/signin?message=Premium activated! Please log in again.'
                });
                return 0;
              }
              return prev - 1;
            });
          }, 1000);
        }, 2000);
      } else {
        setErrorMessage(data.error || 'Subscription failed');
        setIsProcessing(false);
      }
    } catch (error) {
      console.error('Payment error:', error);
      setErrorMessage('Network error. Please try again.');
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        {/* Confetti */}
        {showConfetti && (
          <div className="fixed inset-0 pointer-events-none z-60 overflow-hidden">
            {/* Simplified confetti for performance */}
            {[...Array(20)].map((_, i) => (
              <div key={i} className="absolute bg-yellow-400 w-2 h-2 rounded-full animate-ping" style={{
                top: `${Math.random() * 100}%`, left: `${Math.random() * 100}%`,
                animationDuration: `${1 + Math.random()}s`
              }} />
            ))}
          </div>
        )}

        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden relative"
          onClick={e => e.stopPropagation()}
        >
          {/* Close Button */}
          <button onClick={onClose} className="absolute top-4 right-4 z-10 p-2 bg-gray-100 rounded-full hover:bg-gray-200">
            <svg className="w-4 h-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {isSuccess ? (
            <div className="p-8 text-center bg-gradient-to-br from-green-50 to-emerald-100">
              <div className="w-20 h-20 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-green-200">
                <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-3xl font-bold text-gray-800 mb-2">Success! 🎉</h2>
              <p className="text-gray-600 mb-6">
                Your premium subscription is now active.<br />
                Refreshing your session in {countdown}...
              </p>
            </div>
          ) : (
            <div className="p-6">
              {/* Header */}
              <div className="text-center mb-8">
                <div className="inline-block p-3 bg-blue-50 rounded-2xl mb-4">
                  <span className="text-4xl">👑</span>
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Upgrade to Premium</h2>
                <p className="text-gray-500 mt-2">Get unlimited access to everything</p>
              </div>

              {/* Offer Card */}
              {!userStatus.hasUsedFreeTrial ? (
                <div className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-xl p-5 text-white mb-6 transform hover:scale-[1.02] transition-transform relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -mr-8 -mt-8 blur-xl"></div>
                  <div className="relative z-10">
                    <div className="text-xs font-bold uppercase tracking-wider bg-white/20 inline-block px-2 py-1 rounded mb-2">
                      New User Offer
                    </div>
                    <h3 className="text-2xl font-bold mb-1">3 Months FREE</h3>
                    <p className="text-white/90 text-sm mb-3">Experience premium features on us!</p>

                    {!couponApplied ? (
                      <button
                        onClick={() => applyCoupon(LAUNCH_COUPON)}
                        className="w-full bg-white text-indigo-600 py-2 rounded-lg font-bold hover:bg-gray-50 transition-colors shadow-sm"
                      >
                        {isValidating && couponCode === LAUNCH_COUPON ? 'Validating...' : 'Claim Free Offer'}
                      </button>
                    ) : couponCode === LAUNCH_COUPON ? (
                      <div className="bg-white/20 rounded-lg p-2 text-center text-sm font-medium flex items-center justify-center gap-2">
                        <span>✓ Offer Applied</span>
                      </div>
                    ) : (
                      <button
                        onClick={() => applyCoupon(LAUNCH_COUPON)}
                        className="w-full bg-white/20 text-white py-2 rounded-lg font-bold hover:bg-white/30 transition-colors shadow-sm text-sm"
                      >
                        Switch to Free Offer
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-6 text-center">
                  <p className="text-gray-600">You've already used your free trial.</p>
                  <p className="text-sm text-gray-500 mt-1">Please upgrade to continue using premium features.</p>
                </div>
              )}

              {/* Coupon Input */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-1">Have a coupon code?</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={e => {
                      setCouponCode(e.target.value.toUpperCase());
                      setErrorMessage('');
                    }}
                    disabled={couponApplied}
                    placeholder="Enter code"
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none uppercase disabled:bg-gray-100"
                  />
                  {!couponApplied ? (
                    <button
                      onClick={() => applyCoupon()}
                      disabled={!couponCode.trim() || isValidating}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors min-w-[80px]"
                    >
                      {isValidating ? '...' : 'Apply'}
                    </button>
                  ) : (
                    <button
                      onClick={removeCoupon}
                      className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-xl font-medium"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {errorMessage && (
                  <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {errorMessage}
                  </p>
                )}
              </div>

              {/* Summary */}
              {couponApplied && (
                <div className="mb-6 py-3 border-t border-b border-gray-100 flex justify-between items-center bg-green-50 px-4 rounded-lg">
                  <span className="text-gray-600">Total to pay:</span>
                  <span className="text-xl font-bold text-green-600">
                    {getFinalPrice() === 0 ? 'FREE' : `₹${getFinalPrice()}`}
                  </span>
                </div>
              )}

              {/* Submit Button */}
              <button
                onClick={handlePayment}
                disabled={isProcessing || (!couponApplied && getFinalPrice() > 0)}
                className={`w-full py-4 rounded-xl font-bold text-lg shadow-lg relative overflow-hidden transition-all ${isProcessing ? 'bg-gray-400 cursor-not-allowed' :
                  (couponApplied || getFinalPrice() === 0)
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:shadow-xl hover:scale-[1.01]'
                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  }`}
              >
                {isProcessing ? 'Processing...' : (
                  getFinalPrice() === 0 ? 'Activate Premium Now 🚀' : 'Proceed to Payment'
                )}
              </button>

              <div className="mt-4 text-center text-xs text-gray-400">
                Secure SSL Encrypted Payment
              </div>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
} 