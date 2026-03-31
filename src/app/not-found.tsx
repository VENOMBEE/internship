'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Header from './components/Header';
import { useState } from 'react';

export default function NotFound() {
  const router = useRouter();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50/30 to-indigo-50/20">
      <Header isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />

      <div className="flex items-center justify-center min-h-[calc(100vh-80px)] px-4">
        <div className="text-center max-w-2xl mx-auto">
          {/* 404 Illustration */}
          <div className="mb-8">
            <div className="relative inline-block">
              {/* Large 404 text */}
              <div className="text-[150px] sm:text-[200px] font-black bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent leading-none select-none">
                404
              </div>
              {/* Decorative elements */}
              <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-full blur-3xl -z-10"></div>
            </div>
          </div>

          {/* Error Message */}
          <div className="mb-8">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">
              Oops! Page Not Found
            </h1>
            <p className="text-gray-600 text-base sm:text-lg max-w-md mx-auto leading-relaxed">
              The page you&apos;re looking for doesn&apos;t exist or has been moved.
              Let&apos;s get you back on track!
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <button
              onClick={() => router.back()}
              className="w-full sm:w-auto px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 hover:border-gray-400 transition-all font-semibold flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Go Back
            </button>
            <Link
              href="/"
              className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all font-semibold flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              Go to Home
            </Link>
          </div>

          {/* Quick Links */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200/50 p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-6">Popular Pages</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <Link
                href="/"
                className="p-4 rounded-xl border border-gray-200 hover:border-blue-300 hover:bg-blue-50/50 transition-all group"
              >
                <div className="text-2xl mb-2">🏠</div>
                <div className="text-sm font-medium text-gray-700 group-hover:text-blue-700">Home</div>
              </Link>
              <Link
                href="/exam-categories"
                className="p-4 rounded-xl border border-gray-200 hover:border-blue-300 hover:bg-blue-50/50 transition-all group"
              >
                <div className="text-2xl mb-2">📚</div>
                <div className="text-sm font-medium text-gray-700 group-hover:text-blue-700">Explore Exams</div>
              </Link>
              <Link
                href="/pyq"
                className="p-4 rounded-xl border border-gray-200 hover:border-blue-300 hover:bg-blue-50/50 transition-all group"
              >
                <div className="text-2xl mb-2">📝</div>
                <div className="text-sm font-medium text-gray-700 group-hover:text-blue-700">Free PYQs</div>
              </Link>
              <Link
                href="/my-progress"
                className="p-4 rounded-xl border border-gray-200 hover:border-blue-300 hover:bg-blue-50/50 transition-all group"
              >
                <div className="text-2xl mb-2">📊</div>
                <div className="text-sm font-medium text-gray-700 group-hover:text-blue-700">My Progress</div>
              </Link>
              <Link
                href="/profile"
                className="p-4 rounded-xl border border-gray-200 hover:border-blue-300 hover:bg-blue-50/50 transition-all group"
              >
                <div className="text-2xl mb-2">👤</div>
                <div className="text-sm font-medium text-gray-700 group-hover:text-blue-700">My Profile</div>
              </Link>
              <Link
                href="/contact"
                className="p-4 rounded-xl border border-gray-200 hover:border-blue-300 hover:bg-blue-50/50 transition-all group"
              >
                <div className="text-2xl mb-2">💬</div>
                <div className="text-sm font-medium text-gray-700 group-hover:text-blue-700">Help & Support</div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
