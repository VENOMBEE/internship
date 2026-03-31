'use client';

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Header from "./Header";
import Footer from "./Footer";
import { useState } from "react";

const logo = "/images/Sarkari Parcha.png";

export default function PageUnderConstruction() {
    const router = useRouter();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const popularLinks = [
        { name: "Home", href: "/", icon: "🏠" },
        { name: "Explore Exams", href: "/exam-categories", icon: "📚" },
        { name: "Mock Tests", href: "/mock-tests", icon: "📝" },
        { name: "Live Tests", href: "/live-tests", icon: "⚡" },
        { name: "Previous Year Questions", href: "/pyq", icon: "📖" },
        { name: "Test Series", href: "/test-series", icon: "🎯" },
    ];

    return (
        <div className="min-h-screen flex flex-col bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-50">
            <Header
                isMobileMenuOpen={isMobileMenuOpen}
                setIsMobileMenuOpen={setIsMobileMenuOpen}
            />

            <main className="flex-1 flex items-center justify-center px-4 py-16">
                <div className="max-w-4xl w-full">
                    <div className="text-center mb-12 animate-fadeInScale">
                        {/* Logo and Progress Illustration */}
                        <div className="relative mb-12">
                            <div className="absolute inset-0 flex items-center justify-center">
                                <div className="w-64 h-64 bg-gradient-to-br from-blue-200/50 to-purple-200/50 rounded-full blur-3xl"></div>
                            </div>
                            <div className="relative flex flex-col items-center justify-center gap-6">
                                <div className="relative">
                                    <Image
                                        src={logo}
                                        alt="Sarkari Parcha Logo"
                                        width={120}
                                        height={120}
                                        className="md:w-40 md:h-40 rounded-3xl shadow-strong"
                                    />
                                    <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-blue-500/20 to-purple-500/20"></div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
                                    <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                                    <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                                </div>
                            </div>
                        </div>

                        {/* Message */}
                        <h1 className="text-3xl md:text-5xl font-bold text-gray-800 mb-4">
                            Page Under Progress
                        </h1>
                        <p className="text-lg md:text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
                            We're working hard to bring you this feature. In the meantime,
                            explore our other amazing resources to continue your exam preparation!
                        </p>

                        {/* Action Buttons */}
                        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
                            <button
                                onClick={() => router.back()}
                                className="px-8 py-4 bg-white text-blue-600 border-2 border-blue-600 rounded-xl font-semibold shadow-soft hover:bg-blue-50 hover:shadow-medium transform hover:scale-105 transition-all duration-200 flex items-center justify-center gap-2"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                                </svg>
                                Go Back
                            </button>
                            <Link
                                href="/"
                                className="px-8 py-4 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl font-semibold shadow-medium hover:shadow-strong hover:from-blue-700 hover:to-blue-800 transform hover:scale-105 transition-all duration-200 flex items-center justify-center gap-2"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                                </svg>
                                Go to Home
                            </Link>
                        </div>
                    </div>

                    {/* Popular Links */}
                    <div className="bg-white rounded-3xl p-8 shadow-strong border border-gray-200/50 animate-fadeInUp">
                        <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">
                            Popular Pages
                        </h2>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                            {popularLinks.map((link, index) => (
                                <Link
                                    key={index}
                                    href={link.href}
                                    className="group p-4 rounded-xl border-2 border-gray-200 hover:border-blue-500 hover:bg-blue-50 transition-all duration-200 text-center"
                                >
                                    <div className="text-3xl mb-2 group-hover:scale-110 transition-transform duration-200">
                                        {link.icon}
                                    </div>
                                    <div className="text-sm font-semibold text-gray-700 group-hover:text-blue-700">
                                        {link.name}
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* Help Section */}
                    <div className="mt-8 text-center">
                        <p className="text-gray-600 mb-4">
                            Still can't find what you're looking for?
                        </p>
                        <Link
                            href="/contact"
                            className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 font-semibold hover:underline"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
                            </svg>
                            Contact Support
                        </Link>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}
