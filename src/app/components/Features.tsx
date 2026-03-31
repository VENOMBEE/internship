'use client';

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { features } from "../constants";

interface FeatureStats {
  mockTests: number;
  liveTests: number;
  pyqs: number;
}

export default function Features() {
  const [stats, setStats] = useState<FeatureStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/features/stats')
      .then(res => {
        if (!res.ok) {
          throw new Error('Failed to fetch stats');
        }
        return res.json();
      })
      .then(data => {
        // Ensure we have valid data
        if (data && typeof data.mockTests === 'number' && typeof data.liveTests === 'number' && typeof data.pyqs === 'number') {
          setStats({
            mockTests: data.mockTests || 0,
            liveTests: data.liveTests || 0,
            pyqs: data.pyqs || 0
          });
        } else {
          // Set default values if data is invalid
          setStats({
            mockTests: 0,
            liveTests: 0,
            pyqs: 0
          });
        }
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching feature stats:', err);
        // Set default values on error
        setStats({
          mockTests: 0,
          liveTests: 0,
          pyqs: 0
        });
        setLoading(false);
      });
  }, []);

  const getCountForFeature = (title: string): { count: string; label: string } => {
    if (title === 'Exam Calendar' || title === 'Performance Analytics') {
      return { count: 'Coming Soon', label: '' };
    }
    if (!stats || loading) return { count: '0', label: 'Available' };
    if (title === 'Mock Tests') {
      const count = stats.mockTests ?? 0;
      return { count: formatCount(count), label: 'Tests' };
    }
    if (title === 'All India Live') {
      const count = stats.liveTests ?? 0;
      return { count: formatCount(count), label: 'Tests' };
    }
    if (title === 'PYQs & Practice') {
      const count = stats.pyqs ?? 0;
      return { count: formatCount(count), label: 'PYQs' };
    }
    if (title === 'Saved Questions') {
      return { count: 'Free', label: 'Feature' };
    }
    return { count: '0', label: 'Available' };
  };

  const formatCount = (count: number): string => {
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M+`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K+`;
    return `${count}+`;
  };

  return (
    <section className="py-20 px-4 w-full bg-gradient-to-b from-white to-gray-50">
      <div className="max-w-6xl mx-auto">
        {/* Popular Features Quick Access */}
        <div className="mt-16 relative overflow-hidden">
          {/* Background Elements */}
          <div className="absolute inset-0 bg-white rounded-3xl"></div>
          <div className="absolute top-10 left-10 w-32 h-32 bg-blue-100/30 rounded-full blur-2xl"></div>
          <div className="absolute bottom-10 right-10 w-40 h-40 bg-blue-200/30 rounded-full blur-2xl"></div>

          <div className="relative z-10 p-6 md:p-12 rounded-3xl border border-gray-200/50 bg-white">
            <div className="text-center mb-8 md:mb-12">
              <h3 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-3 md:mb-4">
                <span className="text-gray-800">Everything You Need to </span>
                <span className="text-blue-600">Succeed</span>
              </h3>
              <p className="text-base md:text-lg text-gray-600 max-w-2xl mx-auto px-2">
                Our comprehensive suite of tools and resources is designed to give you the competitive edge you need to excel in government exams.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
              {features.map((feature, index) => {
                const countData = getCountForFeature(feature.title);

                // Define colorful gradient backgrounds for each feature
                const featureColors = [
                  'from-blue-50 via-blue-100/50 to-indigo-50', // Mock Tests
                  'from-emerald-50 via-teal-100/50 to-cyan-50', // All India Live
                  'from-amber-50 via-yellow-100/50 to-orange-50', // PYQs & Practice
                  'from-purple-50 via-violet-100/50 to-fuchsia-50', // Exam Calendar
                  'from-rose-50 via-pink-100/50 to-red-50', // My Library
                  'from-sky-50 via-cyan-100/50 to-blue-50', // Performance Analytics
                ];

                const iconColors = [
                  'from-blue-500 to-indigo-600', // Mock Tests
                  'from-emerald-500 to-teal-600', // All India Live
                  'from-amber-500 to-orange-600', // PYQs & Practice
                  'from-purple-500 to-violet-600', // Exam Calendar
                  'from-rose-500 to-pink-600', // My Library
                  'from-sky-500 to-cyan-600', // Performance Analytics
                ];

                const accentColors = [
                  'text-blue-600', // Mock Tests
                  'text-emerald-600', // All India Live
                  'text-amber-600', // PYQs & Practice
                  'text-purple-600', // Exam Calendar
                  'text-rose-600', // My Library
                  'text-sky-600', // Performance Analytics
                ];

                return (
                  <div
                    key={index}
                    className="group relative overflow-hidden h-full"
                  >
                    <Link
                      href={feature.link}
                      className={`w-full h-full p-5 md:p-6 bg-gradient-to-br ${featureColors[index % featureColors.length]} rounded-2xl border border-gray-200/50 hover:border-blue-300/50 transition-all duration-500 hover:shadow-strong transform hover:scale-[1.02] hover:-translate-y-1 text-left relative overflow-hidden group block flex flex-col min-h-[180px] md:min-h-[200px]`}
                    >
                      {/* Decorative Elements */}
                      <div className="absolute top-0 right-0 w-24 h-24 bg-white/30 rounded-full blur-2xl transform translate-x-8 -translate-y-8"></div>
                      <div className="absolute bottom-0 left-0 w-20 h-20 bg-white/40 rounded-full blur-xl transform -translate-x-6 translate-y-6"></div>

                      {/* Background Pattern */}
                      <div className="absolute inset-0 opacity-5 group-hover:opacity-10 transition-opacity duration-500">
                        <div className="absolute inset-0" style={{
                          backgroundImage: `url("data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23000000' fill-opacity='0.1'%3E%3Ccircle cx='20' cy='20' r='1'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
                        }}></div>
                      </div>

                      {/* Content */}
                      <div className="relative z-10 flex flex-col h-full">
                        {/* Header */}
                        <div className="flex items-center justify-between mb-4 md:mb-4">
                          <div className={`w-12 h-12 md:w-12 md:h-12 bg-gradient-to-br ${iconColors[index % iconColors.length]} rounded-xl flex items-center justify-center shadow-medium group-hover:shadow-strong transition-all duration-500 group-hover:scale-110 group-hover:rotate-3`}>
                            <Image
                              src={feature.icon}
                              alt={feature.title}
                              width={28}
                              height={28}
                              className="filter brightness-0 invert"
                            />
                          </div>
                          <div className="text-right transform group-hover:scale-105 transition-transform duration-300">
                            {countData.label && (
                              <div className="text-xs md:text-xs text-gray-500 font-medium group-hover:text-gray-600 transition-colors duration-300">{countData.label}</div>
                            )}
                            {countData.count === 'Coming Soon' ? (
                              <div className="inline-flex items-center px-2 py-1 rounded-md bg-white/70 border border-gray-200 text-xs md:text-sm font-semibold text-gray-600">
                                {countData.count}
                              </div>
                            ) : (
                              <div className={`text-sm md:text-sm font-bold ${accentColors[index % accentColors.length]}`}>
                                {countData.count}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Feature Name */}
                        <h4 className="text-lg md:text-xl font-bold text-gray-800 group-hover:text-gray-900 transition-colors duration-300 mb-2 md:mb-2 group-hover:translate-x-1 transform">
                          {feature.title}
                        </h4>

                        {/* Description */}
                        <p className="text-sm md:text-sm text-gray-600 group-hover:text-gray-700 transition-colors duration-300 mb-4 md:mb-4 group-hover:translate-x-1 transform flex-1 leading-relaxed">
                          {feature.desc}
                        </p>

                        {/* Explore Feature */}
                        <div className="flex items-center justify-end mt-auto pt-2">
                          <span className={`inline-flex items-center gap-1 text-xs md:text-sm font-medium ${accentColors[index % accentColors.length]} transition-colors duration-300`}>
                            Explore Feature
                            <svg
                              className="w-4 h-4 md:w-5 md:h-5 transform group-hover:translate-x-1 transition-transform duration-300"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                            </svg>
                          </span>
                        </div>
                      </div>

                      {/* Hover Effect */}
                      <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/30 to-white/0 transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out"></div>
                    </Link>
                  </div>
                );
              })}
            </div>

            {/* Bottom CTA */}
            <div className="text-center mt-8 md:mt-12 px-4">
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 md:gap-6 px-4 sm:px-6 md:px-8 py-4 sm:py-3 md:py-4 bg-white/80 backdrop-blur-sm rounded-2xl border border-gray-200/50 shadow-soft max-w-full mx-auto">
                <div className="flex items-center gap-2 text-[11px] sm:text-xs md:text-sm text-gray-600">
                  <svg className="w-4 h-4 md:w-5 md:h-5 text-green-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span className="text-center">Free Mock Tests Available</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] sm:text-xs md:text-sm text-gray-600">
                  <svg className="w-4 h-4 md:w-5 md:h-5 text-blue-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="text-center">Updated Syllabus</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] sm:text-xs md:text-sm text-gray-600">
                  <svg className="w-4 h-4 md:w-5 md:h-5 text-orange-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z" />
                  </svg>
                  <span className="text-center">Expert Guidance</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
} 